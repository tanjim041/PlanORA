import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { SyncQueueService, type DbSyncJobRow } from "@/services/calendar/sync-queue-service";
import { googleCalendarService } from "@/services/calendar/google-calendar-service";
import { createPlanoraAdminClient } from "@/services/supabase/server";

vi.mock("@/services/supabase/server", () => ({ createPlanoraAdminClient: vi.fn() }));

const job = (changes: Partial<DbSyncJobRow> = {}): DbSyncJobRow => ({
  id: "job-1", user_id: "user-1", task_id: "task-1", action: "update", payload: { taskId: "task-1" },
  status: "processing", attempts: 1, last_error: null, next_attempt_at: "2026-10-14T00:00:00Z",
  created_at: "2026-10-14T00:00:00Z", updated_at: "2026-10-14T00:00:00Z",
  lease_token: "job-lease", lease_expires_at: "2026-10-14T00:02:00Z", ...changes,
});

/** Database/network boundaries are fake; processQueue and executeJob remain real. */
function databaseFixture(initialJobs: DbSyncJobRow[] = []) {
  const jobs = [...initialJobs];
  const state = { readError: false, acknowledge: true, userLease: "user-lease" as string | null, failedCount: 0, conflictCount: 0 };
  const events: string[] = [];
  const updates: Array<Record<string, unknown>> = [];
  const rpc = vi.fn(async (name: string, params: Record<string, unknown>) => {
    events.push(name);
    if (name === "acquire_calendar_sync_lock") return { data: state.userLease, error: null };
    if (name === "release_calendar_sync_lock") return { data: true, error: null };
    if (name === "claim_calendar_sync_jobs") return { data: jobs.length ? [jobs.shift()] : [], error: null };
    if (name === "finish_calendar_sync_job") {
      if (params.p_error) state.failedCount++;
      return { data: state.acknowledge, error: null };
    }
    throw new Error(`Unexpected RPC ${name}`);
  });
  const from = vi.fn((table: string) => {
    let update: Record<string, unknown> | undefined;
    let isCount = false;
    const resolve = () => {
      if (table === "profiles") return { data: { timezone: "Asia/Dhaka" }, error: null };
      if (table === "tasks") return state.readError ? { data: null, error: { message: "connection unavailable" } } : {
        data: { id: "task-1", user_id: "user-1", title: "Preserved task", priority: "high", due_date: "2026-10-15", recurrence: "none", subtasks: [] }, error: null,
      };
      if (table === "google_calendar_sync_jobs" && isCount) return { count: state.failedCount, data: null, error: null };
      if (table === "google_calendar_event_links" && isCount) return { count: state.conflictCount, data: null, error: null };
      if (table === "google_calendar_connections") {
        if (update) updates.push(update);
        return { data: update ? null : [{ user_id: "user-1" }], error: null };
      }
      return { data: null, error: null };
    };
    const query: Record<string, unknown> = {};
    for (const method of ["eq", "neq", "in", "order", "limit", "not"]) query[method] = vi.fn(() => query);
    query.select = vi.fn((_columns: string, options?: { count?: string }) => { isCount = !!options?.count; return query; });
    query.update = vi.fn((value: Record<string, unknown>) => { update = value; return query; });
    query.maybeSingle = vi.fn(async () => resolve());
    query.then = (yes: (result: unknown) => unknown, no?: (error: unknown) => unknown) => Promise.resolve(resolve()).then(yes, no);
    return query;
  });
  vi.mocked(createPlanoraAdminClient).mockReturnValue({ from, rpc } as unknown as ReturnType<typeof createPlanoraAdminClient>);
  vi.spyOn(googleCalendarService, "getConnection").mockResolvedValue({
    id: "connection-1", userId: "user-1", calendarId: "primary", calendarName: "Primary", status: "connected", twoWayEnabled: true,
  });
  vi.spyOn(googleCalendarService, "reconcileInboundFromGoogle").mockImplementation(async () => {
    events.push("inbound"); return { updatedCount: 1, deletedCount: 0 };
  });
  vi.spyOn(googleCalendarService, "syncTaskToGoogle").mockImplementation(async () => {
    events.push("outbound"); return { success: true };
  });
  vi.spyOn(googleCalendarService, "deleteRemoteEventDirectly").mockResolvedValue(undefined);
  vi.spyOn(googleCalendarService, "deleteTaskFromGoogle").mockResolvedValue({ success: true });
  return { state, events, updates, rpc, from };
}

describe("Calendar worker executes actual queue implementation", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.restoreAllMocks());

  it("reconciles inbound before atomic claim, forwards timezone and fences completion", async () => {
    const db = databaseFixture([job()]);
    const result = await new SyncQueueService().processQueue("user-1");
    expect(result).toMatchObject({ processed: 1, succeeded: 1, failed: 0, inboundUpdatedCount: 1 });
    expect(db.events.indexOf("inbound")).toBeLessThan(db.events.indexOf("claim_calendar_sync_jobs"));
    expect(db.events.indexOf("claim_calendar_sync_jobs")).toBeLessThan(db.events.indexOf("outbound"));
    expect(googleCalendarService.syncTaskToGoogle).toHaveBeenCalledWith(expect.objectContaining({ title: "Preserved task" }), "user-1", "Asia/Dhaka");
    expect(db.rpc).toHaveBeenCalledWith("finish_calendar_sync_job", expect.objectContaining({ p_job_id: "job-1", p_lease_token: "job-lease", p_error: null }));
    expect(db.rpc).toHaveBeenCalledWith("release_calendar_sync_lock", { p_user_id: "user-1", p_lease_token: "user-lease" });
  });

  it("does not claim or push outbound work when inbound reconciliation fails", async () => {
    const db = databaseFixture([job()]);
    vi.mocked(googleCalendarService.reconcileInboundFromGoogle).mockResolvedValue({ updatedCount: 0, deletedCount: 0, error: "provider unavailable" });
    await expect(new SyncQueueService().processQueue("user-1")).rejects.toThrow(/outbound changes were deferred/);
    expect(db.events).not.toContain("claim_calendar_sync_jobs");
    expect(googleCalendarService.syncTaskToGoogle).not.toHaveBeenCalled();
    expect(db.updates[0]).toMatchObject({ status: "needs_attention" });
    expect(db.updates[0]).not.toHaveProperty("last_synced_at");
  });

  it("retries task database read failures instead of acknowledging them as success", async () => {
    const db = databaseFixture([job({ attempts: 5 })]);
    db.state.readError = true;
    const result = await new SyncQueueService().processQueue("user-1");
    expect(result).toMatchObject({ processed: 1, succeeded: 0, failed: 1 });
    expect(googleCalendarService.syncTaskToGoogle).not.toHaveBeenCalled();
    expect(db.rpc).toHaveBeenCalledWith("finish_calendar_sync_job", expect.objectContaining({ p_error: "Could not read task for Calendar synchronization.", p_next_attempt_at: expect.any(String) }));
  });

  it("prioritizes immutable deletion payload over a surviving/restored task ID", async () => {
    databaseFixture([job({ action: "delete", task_id: "restored-task", payload: { taskId: "old-task", googleEventId: "old-event", calendarId: "old-calendar" } })]);
    const result = await new SyncQueueService().processQueue("user-1");
    expect(result.succeeded).toBe(1);
    expect(googleCalendarService.deleteRemoteEventDirectly).toHaveBeenCalledWith("old-calendar", "old-event", "user-1");
    expect(googleCalendarService.deleteTaskFromGoogle).not.toHaveBeenCalled();
  });

  it("records unsuccessful remote deletion as a failed attempt", async () => {
    const db = databaseFixture([job({ action: "delete", task_id: null, payload: { googleEventId: "event-1", calendarId: "primary" } })]);
    vi.mocked(googleCalendarService.deleteRemoteEventDirectly).mockRejectedValue(new Error("Remote delete failed (HTTP 500)"));
    const result = await new SyncQueueService().processQueue("user-1");
    expect(result.succeeded).toBe(0);
    expect(result.failed).toBe(1);
    expect(db.rpc).toHaveBeenCalledWith("finish_calendar_sync_job", expect.objectContaining({ p_error: "Remote delete failed (HTTP 500)" }));
  });

  it("cannot report success when the database rejects a stale acknowledgement lease", async () => {
    const db = databaseFixture([job()]);
    db.state.acknowledge = false;
    await expect(new SyncQueueService().processQueue("user-1")).rejects.toThrow(/acknowledgement failed/);
    expect(db.events.at(-1)).toBe("release_calendar_sync_lock");
  });

  it("does not execute when a different invocation owns the user lease", async () => {
    const db = databaseFixture([job()]);
    db.state.userLease = null;
    const result = await new SyncQueueService().processQueue("user-1");
    expect(result).toMatchObject({ processed: 0, skipped: 1 });
    expect(googleCalendarService.getConnection).not.toHaveBeenCalled();
  });

  it("polls remote changes for connected users even when there are no outbound jobs", async () => {
    const db = databaseFixture();
    const result = await new SyncQueueService().processQueue();
    expect(result).toMatchObject({ processed: 0, inboundUpdatedCount: 1, usersFailed: 0 });
    expect(db.from).toHaveBeenCalledWith("google_calendar_connections");
    expect(googleCalendarService.reconcileInboundFromGoogle).toHaveBeenCalledWith("user-1");
    expect(db.updates[0]).toHaveProperty("last_sync_attempt_at");
  });

  it("keeps exhausted dead-letter jobs visible as needs attention after an empty sweep", async () => {
    const db = databaseFixture();
    db.state.failedCount = 1;
    await new SyncQueueService().processQueue("user-1");
    expect(db.updates[0]).toMatchObject({ status: "needs_attention" });
    expect(db.updates[0]).not.toHaveProperty("last_synced_at");
  });

  it("does not sync an account before the user selects a destination calendar", async () => {
    const db = databaseFixture([job()]);
    vi.mocked(googleCalendarService.getConnection).mockResolvedValue({ id: "c", userId: "user-1", calendarId: "primary", calendarName: "Primary", status: "connected", twoWayEnabled: true, calendarSelected: false });
    expect(await new SyncQueueService().processQueue("user-1")).toMatchObject({ skipped: 1, processed: 0 });
    expect(db.events).not.toContain("claim_calendar_sync_jobs");
    expect(googleCalendarService.reconcileInboundFromGoogle).not.toHaveBeenCalled();
  });

  it("keeps unresolved conflicts visible even if no outbound job remains", async () => {
    const db = databaseFixture();
    db.state.conflictCount = 1;
    await new SyncQueueService().processQueue("user-1");
    expect(db.updates[0]).toMatchObject({ status: "needs_attention" });
    expect(db.updates[0]).not.toHaveProperty("last_synced_at");
  });
});
