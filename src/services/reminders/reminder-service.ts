import { Task, ScheduledReminderJob, ReminderChannel } from "@/domain/types";
import { createPlanoraAdminClient } from "@/services/supabase/server";
import { WebPushService } from "@/services/notifications/web-push-service";
import { generateUUID } from "@/lib/uuid";
import { parseISO, subMinutes, format } from "date-fns";

export interface ReminderCalculationResult {
  remindAt: Date;
  offsetMinutes: number;
}

export class ReminderService {
  /**
   * Calculates the exact Date and offset in minutes for when a reminder should fire.
   * - Timed tasks: defaults to 24 hours (1440 mins) before scheduled start if unspecified.
   * - Date-only tasks: defaults to 09:00 AM on the previous day (or due date if offset is 0).
   */
  static calculateRemindAt(
    task: Task,
    explicitOffsetMinutes?: number | null
  ): ReminderCalculationResult {
    const isTimed = Boolean(task.dueTime || task.startTime);
    const dateStr = task.dueDate || task.startDate || format(new Date(), "yyyy-MM-dd");

    if (isTimed) {
      const timeStr = task.dueTime || task.startTime || "09:00";
      
      // Parse base scheduled event time
      const baseDate = parseISO(`${dateStr}T${timeStr.padStart(5, "0")}:00`);
      
      // If explicit offset is given, use it. Otherwise, default is 24 hours (1440 minutes) before start.
      const offsetMinutes = explicitOffsetMinutes !== undefined && explicitOffsetMinutes !== null
        ? explicitOffsetMinutes
        : (task.reminderOffset !== undefined && task.reminderOffset !== null ? task.reminderOffset : 1440);

      const remindAt = subMinutes(baseDate, offsetMinutes);
      return { remindAt, offsetMinutes };
    } else {
      // Date-only task (all-day)
      // Base reference: 09:00 AM on due date
      const targetDate = parseISO(`${dateStr}T09:00:00`);

      const offsetMinutes = explicitOffsetMinutes !== undefined && explicitOffsetMinutes !== null
        ? explicitOffsetMinutes
        : (task.reminderOffset !== undefined && task.reminderOffset !== null ? task.reminderOffset : 1440);

      // If offset is 1440 (1 day before), fire at 09:00 AM on the previous day
      // If offset is 0 (at-time), fire at 09:00 AM on the due date
      // If offset is 2880 (2 days before), fire at 09:00 AM 2 days prior
      const remindAt = subMinutes(targetDate, offsetMinutes);
      return { remindAt, offsetMinutes };
    }
  }

  /**
   * Schedules a reminder job in the database.
   * Automatically cancels any previous pending reminder jobs for this task
   * to guarantee delivery deduplication.
   */
  static async scheduleReminder(
    task: Task,
    userId: string,
    occurrenceId?: string | null
  ): Promise<ScheduledReminderJob | null> {
    // If task has no reminder set, or reminder is 'none', cancel existing and return
    if (task.reminder === "none" || task.completed) {
      await this.cancelReminder(task.id, userId);
      return null;
    }

    if (!task.dueDate && !task.startDate) {
      await this.cancelReminder(task.id, userId);
      return null;
    }

    const { remindAt, offsetMinutes } = this.calculateRemindAt(task, task.reminderOffset);
    const channel: ReminderChannel = task.reminderChannel || "both";

    const admin = createPlanoraAdminClient();

    // 1. Cancel previous pending jobs for this task/occurrence to prevent duplicate alerts
    await this.cancelReminder(task.id, userId, occurrenceId);

    // 2. Insert new reminder job
    const jobRecord = {
      id: generateUUID(),
      task_id: task.id,
      occurrence_id: occurrenceId || null,
      user_id: userId,
      remind_at: remindAt.toISOString(),
      offset_minutes: offsetMinutes,
      channel,
      status: "pending",
      attempts: 0,
    };

    const { data, error } = await admin
      .from("reminder_jobs")
      .insert(jobRecord)
      .select("*")
      .single();

    if (error) {
      console.error("[ReminderService] Failed to schedule reminder job:", error);
      return null;
    }

    return {
      id: data.id,
      taskId: data.task_id,
      occurrenceId: data.occurrence_id,
      userId: data.user_id,
      remindAt: data.remind_at,
      offsetMinutes: data.offset_minutes,
      channel: data.channel as ReminderChannel,
      status: data.status,
      attempts: data.attempts,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  /**
   * Cancels any pending reminder jobs for the task.
   */
  static async cancelReminder(
    taskId: string,
    userId: string,
    occurrenceId?: string | null
  ): Promise<void> {
    const admin = createPlanoraAdminClient();
    let query = admin
      .from("reminder_jobs")
      .update({ status: "cancelled", updated_at: new Date().toISOString() })
      .eq("task_id", taskId)
      .eq("user_id", userId)
      .eq("status", "pending");

    if (occurrenceId) {
      query = query.eq("occurrence_id", occurrenceId);
    }

    await query;
  }

  /**
   * Durable server-side worker that processes due reminder jobs.
   * Dispatches in-app notifications and/or Web Push alerts.
   * Can be invoked by a cron job, serverless trigger, or direct worker call.
   */
  static async processDueReminders(): Promise<{
    processed: number;
    sentInApp: number;
    sentPush: number;
    failed: number;
  }> {
    const admin = createPlanoraAdminClient();
    const nowIso = new Date().toISOString();

    // 1. Fetch pending reminder jobs where remind_at <= now
    const { data: dueJobs, error } = await admin
      .from("reminder_jobs")
      .select("*, tasks:task_id(*)")
      .eq("status", "pending")
      .lte("remind_at", nowIso)
      .order("remind_at", { ascending: true })
      .limit(50);

    if (error || !dueJobs || dueJobs.length === 0) {
      return { processed: 0, sentInApp: 0, sentPush: 0, failed: 0 };
    }

    let processed = 0;
    let sentInApp = 0;
    let sentPush = 0;
    let failed = 0;

    for (const job of dueJobs) {
      processed++;

      // Atomically mark status to processing to avoid double execution
      const { error: lockError } = await admin
        .from("reminder_jobs")
        .update({ status: "processing", updated_at: new Date().toISOString() })
        .eq("id", job.id)
        .eq("status", "pending");

      if (lockError) {
        continue; // Another worker instance claimed it
      }

      const task = job.tasks;
      if (!task || task.completed) {
        // Task was deleted or already completed; mark delivered/cancelled
        await admin
          .from("reminder_jobs")
          .update({
            status: "cancelled",
            delivered_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", job.id);
        continue;
      }

      let jobSuccess = true;
      let lastErrorMessage = "";

      // In-app notification delivery
      if (job.channel === "in_app" || job.channel === "both") {
        try {
          await admin.from("notifications").insert({
            id: generateUUID(),
            user_id: job.user_id,
            task_id: job.task_id,
            title: `Reminder: ${task.title}`,
            message: task.description || `Task "${task.title}" is due soon.`,
            type: "reminder",
            read: false,
          });
          sentInApp++;
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : "Failed to create in-app notification";
          console.error(`[ReminderService] In-app delivery failed for job ${job.id}:`, err);
          jobSuccess = false;
          lastErrorMessage = message;
        }
      }

      // Web Push notification delivery
      if (job.channel === "push" || job.channel === "both") {
        try {
          // Fetch user's registered push subscriptions
          const { data: subscriptions } = await admin
            .from("push_subscriptions")
            .select("*")
            .eq("user_id", job.user_id);

          if (subscriptions && subscriptions.length > 0) {
            for (const sub of subscriptions) {
              const pushRes = await WebPushService.sendNotification(
                {
                  id: sub.id,
                  userId: sub.user_id,
                  endpoint: sub.endpoint,
                  p256dh: sub.p256dh,
                  auth: sub.auth,
                  userAgent: sub.user_agent,
                  createdAt: sub.created_at,
                },
                {
                  title: `Planora: ${task.title}`,
                  body: task.description || `Scheduled for ${task.due_date || task.start_date || "today"}`,
                  url: "/my-day",
                  taskId: task.id,
                }
              );

              if (pushRes.success) {
                sentPush++;
              }
            }
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : "Failed to deliver push notification";
          console.error(`[ReminderService] Web Push delivery failed for job ${job.id}:`, err);
          jobSuccess = false;
          lastErrorMessage = message;
        }
      }

      // Finalize job record
      if (jobSuccess) {
        await admin
          .from("reminder_jobs")
          .update({
            status: "delivered",
            delivered_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", job.id);
      } else {
        failed++;
        const nextAttempts = (job.attempts || 0) + 1;
        await admin
          .from("reminder_jobs")
          .update({
            status: nextAttempts >= 3 ? "failed" : "pending",
            attempts: nextAttempts,
            last_error: lastErrorMessage,
            updated_at: new Date().toISOString(),
          })
          .eq("id", job.id);
      }
    }

    return { processed, sentInApp, sentPush, failed };
  }
}
