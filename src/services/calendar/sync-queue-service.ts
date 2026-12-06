import { createPlanoraAdminClient } from "@/services/supabase/server";
import { googleCalendarService } from "./google-calendar-service";
import { rowToTask } from "@/services/supabase/mappers";

type SyncAction = "create" | "update" | "delete" | "reconcile_inbound";

export interface DbSyncJobRow {
  id: string;
  user_id: string;
  task_id: string | null;
  action: SyncAction;
  payload: Record<string, unknown> | null;
  status: "pending" | "processing" | "completed" | "failed";
  attempts: number;
  last_error: string | null;
  next_attempt_at: string;
  created_at: string;
  updated_at: string;
  lease_token: string;
  lease_expires_at: string;
}

export interface SyncQueueResult {
  processed: number;
  succeeded: number;
  failed: number;
  skipped: number;
  usersFailed: number;
  inboundUpdatedCount: number;
  inboundDeletedCount: number;
}

const MAX_USERS_PER_SWEEP = 10;
const MAX_JOBS_PER_USER = 10;
const LEASE_SECONDS = 120;
const WORK_BUDGET_MS = 45_000;

function emptyResult(): SyncQueueResult {
  return { processed: 0, succeeded: 0, failed: 0, skipped: 0, usersFailed: 0, inboundUpdatedCount: 0, inboundDeletedCount: 0 };
}

/** Durable mutations are enqueued by database triggers in the same transaction. */
export class SyncQueueService {
  async enqueueJob(userId: string, action: SyncAction, taskId?: string | null, payload?: Record<string, unknown>): Promise<string> {
    const { data, error } = await createPlanoraAdminClient()
      .from("google_calendar_sync_jobs")
      .insert({ user_id: userId, task_id: taskId ?? null, action, payload: taskId ? { ...payload, taskId } : payload ?? null, status: "pending", attempts: 0 })
      .select("id")
      .single();
    if (error || !data) throw new Error("Could not persist Calendar synchronization job.");
    return data.id;
  }

  calculateBackoffMs(attempts: number): number {
    return Math.min(2 ** Math.max(0, attempts) * 1500, 60 * 60 * 1000);
  }

  /**
   * Scheduled calls rotate through connections, including users without queued
   * changes, so remote edits are pulled without an open tab. A user lease covers
   * inbound and outbound work; row leases recover jobs after process termination.
   */
  async processQueue(userId?: string): Promise<SyncQueueResult> {
    const deadline = Date.now() + WORK_BUDGET_MS;
    if (userId) return this.processUser(userId, deadline);

    const { data: connections, error } = await createPlanoraAdminClient()
      .from("google_calendar_connections")
      .select("user_id")
      .eq("calendar_selected", true)
      .in("status", ["connected", "needs_attention", "syncing"])
      .order("last_sync_attempt_at", { ascending: true, nullsFirst: true })
      .limit(MAX_USERS_PER_SWEEP);
    if (error) throw new Error("Could not load Calendar connections for scheduled processing.");

    const total = emptyResult();
    for (const connection of connections ?? []) {
      if (Date.now() >= deadline) break;
      try {
        const result = await this.processUser(connection.user_id, deadline);
        for (const key of Object.keys(total) as Array<keyof SyncQueueResult>) total[key] += result[key];
      } catch {
        // Keep other users progressing; the per-user error status is persisted.
        total.usersFailed++;
      }
    }
    return total;
  }

  private async processUser(userId: string, deadline: number): Promise<SyncQueueResult> {
    const admin = createPlanoraAdminClient();
    const { data: userLease, error: lockError } = await admin.rpc("acquire_calendar_sync_lock", {
      p_user_id: userId, p_lease_seconds: LEASE_SECONDS,
    });
    if (lockError) throw new Error("Could not acquire Calendar synchronization lease.");
    if (!userLease) return { ...emptyResult(), skipped: 1 };

    const result = emptyResult();
    let userFailed = false;
    let connected = false;
    try {
      const connection = await googleCalendarService.getConnection(userId);
      if (!connection || connection.status === "disconnected" || connection.calendarSelected === false) return { ...result, skipped: 1 };
      connected = true;

      // If inbound fails, do not push stale local values over unknown remote state.
      if (connection.twoWayEnabled) {
        const inbound = await googleCalendarService.reconcileInboundFromGoogle(userId);
        if (inbound.error) throw new Error("Calendar inbound reconciliation failed; outbound changes were deferred.");
        result.inboundUpdatedCount = inbound.updatedCount;
        result.inboundDeletedCount = inbound.deletedCount;
      }

      const { data: profile, error: profileError } = await admin.from("profiles")
        .select("timezone").eq("id", userId).maybeSingle();
      if (profileError) throw new Error("Could not load the Calendar timezone preference.");
      const timezone = typeof profile?.timezone === "string" ? profile.timezone : "UTC";

      for (let index = 0; index < MAX_JOBS_PER_USER && Date.now() < deadline; index++) {
        // Claim only work about to execute. A crash cannot strand an entire batch.
        const { data, error } = await admin.rpc("claim_calendar_sync_jobs", {
          p_user_id: userId, p_limit: 1, p_lease_seconds: LEASE_SECONDS,
        });
        if (error) throw new Error("Could not claim a Calendar synchronization job.");
        const job = (data as DbSyncJobRow[] | null)?.[0];
        if (!job) break;
        if (job.user_id !== userId || !job.lease_token) throw new Error("Invalid Calendar job lease response.");
        result.processed++;

        let executionError: string | null = null;
        try {
          await this.executeJob(job, timezone);
        } catch (error) {
          executionError = error instanceof Error ? error.message.slice(0, 500) : "Calendar synchronization failed.";
        }

        const { data: acknowledged, error: finishError } = await admin.rpc("finish_calendar_sync_job", {
          p_job_id: job.id,
          p_lease_token: job.lease_token,
          p_error: executionError,
          p_next_attempt_at: executionError ? new Date(Date.now() + this.calculateBackoffMs(job.attempts)).toISOString() : null,
        });
        // Never report success when durable acknowledgement failed or our lease expired.
        if (finishError || acknowledged !== true) throw new Error("Calendar job acknowledgement failed or its lease expired.");
        if (executionError) result.failed++;
        else result.succeeded++;
      }
      return result;
    } catch (error) {
      userFailed = true;
      throw error;
    } finally {
      try {
        if (connected) {
          const { count: failedCount, error: countError } = await admin.from("google_calendar_sync_jobs")
            .select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "failed");
          if (countError) throw new Error("Could not check failed Calendar synchronization jobs.");
          const { count: pendingCount, error: pendingError } = await admin.from("google_calendar_sync_jobs")
            .select("id", { count: "exact", head: true }).eq("user_id", userId).in("status", ["pending", "processing"]);
          if (pendingError) throw new Error("Could not check pending Calendar synchronization jobs.");
          const { count: conflictCount, error: conflictError } = await admin.from("google_calendar_event_links")
            .select("id", { count: "exact", head: true }).eq("user_id", userId).not("conflict_remote", "is", null);
          if (conflictError) throw new Error("Could not check unresolved Calendar conflicts.");
          const needsAttention = userFailed || result.failed > 0 || (failedCount ?? 0) > 0 || (conflictCount ?? 0) > 0;
          const { error: statusError } = await admin.from("google_calendar_connections")
            .update({
              last_sync_attempt_at: new Date().toISOString(),
              ...(!needsAttention && !pendingCount ? { last_synced_at: new Date().toISOString() } : {}),
              status: needsAttention ? "needs_attention" : pendingCount ? "syncing" : "connected",
              error_message: needsAttention ? "Calendar synchronization needs attention. Retry after checking your connection." : null,
            }).eq("user_id", userId).neq("status", "disconnected");
          if (statusError) throw new Error("Could not persist Calendar synchronization status.");
        }
      } finally {
        const { data: released, error: releaseError } = await admin.rpc("release_calendar_sync_lock", {
          p_user_id: userId, p_lease_token: userLease,
        });
        if (releaseError || released !== true) throw new Error("Could not release Calendar synchronization lease.");
      }
    }
  }

  private async executeJob(job: DbSyncJobRow, timezone: string): Promise<void> {
    const admin = createPlanoraAdminClient();
    switch (job.action) {
      case "create":
      case "update": {
        if (!job.task_id) {
          // A deletion trigger sets task_id NULL after saving its remote tombstone.
          // Missing IDs are safe to supersede only when that durable identity exists.
          if (typeof job.payload?.taskId === "string") return;
          throw new Error("Calendar mutation job is missing its task identity.");
        }
        const { data: taskRow, error } = await admin.from("tasks")
          .select("*, subtasks(*)").eq("id", job.task_id).eq("user_id", job.user_id).maybeSingle();
        if (error) throw new Error("Could not read task for Calendar synchronization.");
        // No row is a superseded mutation: deletion has its own transactional job.
        if (!taskRow) return;
        const result = await googleCalendarService.syncTaskToGoogle(rowToTask(taskRow, taskRow.subtasks ?? []), job.user_id, timezone);
        if (!result.success) throw new Error(result.error || "Calendar task synchronization failed.");
        break;
      }
      case "delete": {
        const eventId = typeof job.payload?.googleEventId === "string" ? job.payload.googleEventId : null;
        const calendarId = typeof job.payload?.calendarId === "string" ? job.payload.calendarId : null;
        // Use immutable deletion payload first: the row may have been deleted or
        // the same task restored before this job runs.
        if (eventId && calendarId) {
          await googleCalendarService.deleteRemoteEventDirectly(calendarId, eventId, job.user_id);
        } else {
          const taskId = job.task_id || (typeof job.payload?.taskId === "string" ? job.payload.taskId : null);
          if (!taskId) throw new Error("Calendar deletion job is missing its durable target.");
          const result = await googleCalendarService.deleteTaskFromGoogle(taskId, job.user_id);
          if (!result.success) throw new Error(result.error || "Calendar task deletion failed.");
        }
        break;
      }
      case "reconcile_inbound": {
        const result = await googleCalendarService.reconcileInboundFromGoogle(job.user_id);
        if (result.error) throw new Error("Calendar inbound reconciliation failed.");
        break;
      }
      default:
        throw new Error("Unrecognized Calendar synchronization action.");
    }
  }
}

export const syncQueueService = new SyncQueueService();
