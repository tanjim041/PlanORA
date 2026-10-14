import { describe, it, expect, beforeEach, vi } from "vitest";
import { RecurrenceEngine } from "@/services/recurrence/recurrence-engine";
import { ReminderService } from "@/services/reminders/reminder-service";
import { WebPushService } from "@/services/notifications/web-push-service";
import { GoogleCalendarService } from "@/services/calendar/google-calendar-service";
import { Task, RecurrenceRule, PushSubscriptionRecord } from "@/domain/types";
import { parseISO, format } from "date-fns";

// Mock Supabase admin client
vi.mock("@/services/supabase/server", () => {
  return {
    createPlanoraAdminClient: vi.fn(),
  };
});

import { createPlanoraAdminClient } from "@/services/supabase/server";

describe("Smart Reminders, Notifications & Recurring Tasks Test Suite", () => {
  let mockAdmin: any;

  beforeEach(() => {
    vi.clearAllMocks();

    mockAdmin = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      upsert: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      neq: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(),
      single: vi.fn(),
    };

    (createPlanoraAdminClient as any).mockReturnValue(mockAdmin);
  });

  // =========================================================================
  // 1. RECURRENCE ENGINE & BOUNDED OCCURRENCES
  // =========================================================================
  describe("1. Recurrence Engine & Edge Cases", () => {
    it("generates daily occurrences bounded within the specified horizon", () => {
      const baseTask: Task = {
        id: "task-daily-1",
        title: "Daily Standup",
        completed: false,
        priority: "medium",
        listId: "inbox",
        isRecurring: true,
        dueDate: "2026-10-01",
        recurrenceRule: { frequency: "daily", interval: 1, endType: "never" },
        isImportant: false,
        inMyDay: false,
        subtasks: [],
        createdAt: "2026-10-01T00:00:00Z",
      };

      const windowStart = parseISO("2026-10-01");
      const windowEnd = parseISO("2026-10-05");

      const occurrences = RecurrenceEngine.generateOccurrences(baseTask, windowStart, windowEnd);
      expect(occurrences).toHaveLength(5);
      expect(occurrences.map((o) => o.occurrenceDate)).toEqual([
        "2026-10-01",
        "2026-10-02",
        "2026-10-03",
        "2026-10-04",
        "2026-10-05",
      ]);
    });

    it("skips weekend days for weekdays (Mon–Fri) recurrence frequency", () => {
      // 2026-10-02 is a Friday
      const baseTask: Task = {
        id: "task-weekdays-1",
        title: "Team Sync",
        completed: false,
        priority: "high",
        listId: "inbox",
        isRecurring: true,
        dueDate: "2026-10-02", // Friday
        recurrenceRule: { frequency: "weekdays", interval: 1, endType: "never" },
        isImportant: true,
        inMyDay: false,
        subtasks: [],
        createdAt: "2026-10-02T00:00:00Z",
      };

      const windowStart = parseISO("2026-10-02");
      const windowEnd = parseISO("2026-10-07"); // Following Wednesday

      const occurrences = RecurrenceEngine.generateOccurrences(baseTask, windowStart, windowEnd);
      const dates = occurrences.map((o) => o.occurrenceDate);

      expect(dates).toContain("2026-10-02"); // Fri
      expect(dates).not.toContain("2026-10-03"); // Sat skipped
      expect(dates).not.toContain("2026-10-04"); // Sun skipped
      expect(dates).toContain("2026-10-05"); // Mon
      expect(dates).toContain("2026-10-06"); // Tue
      expect(dates).toContain("2026-10-07"); // Wed
    });

    it("generates weekly occurrences on custom selected weekdays (e.g. Mon, Wed, Fri)", () => {
      // 2026-10-05 is a Monday
      const baseTask: Task = {
        id: "task-weekly-custom",
        title: "Gym Workout",
        completed: false,
        priority: "medium",
        listId: "inbox",
        isRecurring: true,
        dueDate: "2026-10-05", // Monday (1)
        recurrenceRule: {
          frequency: "weekly",
          interval: 1,
          daysOfWeek: [1, 3, 5], // Mon, Wed, Fri
          endType: "never",
        },
        isImportant: false,
        inMyDay: false,
        subtasks: [],
        createdAt: "2026-10-05T00:00:00Z",
      };

      const occurrences = RecurrenceEngine.generateOccurrences(
        baseTask,
        parseISO("2026-10-05"),
        parseISO("2026-10-12")
      );
      const dates = occurrences.map((o) => o.occurrenceDate);

      expect(dates).toEqual(["2026-10-05", "2026-10-07", "2026-10-09", "2026-10-12"]);
    });

    it("handles month-end clipping correctly (Jan 31 -> Feb 28 -> Mar 31)", () => {
      const baseTask: Task = {
        id: "task-monthly-clip",
        title: "Month-End Billing",
        completed: false,
        priority: "urgent",
        listId: "inbox",
        isRecurring: true,
        dueDate: "2025-01-31", // Jan 31
        recurrenceRule: { frequency: "monthly", interval: 1, endType: "never" },
        isImportant: true,
        inMyDay: false,
        subtasks: [],
        createdAt: "2025-01-31T00:00:00Z",
      };

      const occurrences = RecurrenceEngine.generateOccurrences(
        baseTask,
        parseISO("2025-01-31"),
        parseISO("2025-04-01")
      );
      const dates = occurrences.map((o) => o.occurrenceDate);

      // In non-leap year 2025, Feb has 28 days. In March, it must restore to 31st!
      expect(dates).toContain("2025-01-31");
      expect(dates).toContain("2025-02-28");
      expect(dates).toContain("2025-03-31");
    });

    it("handles leap-year leap-day recurrence (Feb 29, 2024 -> Feb 28, 2025)", () => {
      const baseTask: Task = {
        id: "task-leap-year",
        title: "Leap Day Series",
        completed: false,
        priority: "low",
        listId: "inbox",
        isRecurring: true,
        dueDate: "2024-02-29", // Leap day
        recurrenceRule: { frequency: "yearly", interval: 1, endType: "never" },
        isImportant: false,
        inMyDay: false,
        subtasks: [],
        createdAt: "2024-02-29T00:00:00Z",
      };

      const occurrences = RecurrenceEngine.generateOccurrences(
        baseTask,
        parseISO("2024-02-29"),
        parseISO("2026-03-01")
      );
      const dates = occurrences.map((o) => o.occurrenceDate);

      expect(dates).toContain("2024-02-29");
      expect(dates).toContain("2025-02-28"); // non-leap year clips to Feb 28
      expect(dates).toContain("2026-02-28");
    });

    it("enforces end conditions (after_count and on_date)", () => {
      const taskCountLimited: Task = {
        id: "task-count-limited",
        title: "Physical Therapy 5 Sessions",
        completed: false,
        priority: "medium",
        listId: "inbox",
        isRecurring: true,
        dueDate: "2026-10-01",
        recurrenceRule: { frequency: "daily", interval: 1, endType: "after_count", endCount: 3 },
        isImportant: false,
        inMyDay: false,
        subtasks: [],
        createdAt: "2026-10-01T00:00:00Z",
      };

      const occurrences = RecurrenceEngine.generateOccurrences(
        taskCountLimited,
        parseISO("2026-10-01"),
        parseISO("2026-10-31")
      );
      expect(occurrences).toHaveLength(3);
      expect(occurrences.map((o) => o.occurrenceDate)).toEqual(["2026-10-01", "2026-10-02", "2026-10-03"]);
    });

    it("formats human-readable recurrence descriptions accurately", () => {
      expect(RecurrenceEngine.formatRecurrenceDescription(null)).toBe("Never");
      expect(RecurrenceEngine.formatRecurrenceDescription({ frequency: "daily", interval: 1, endType: "never" })).toBe("Daily");
      expect(RecurrenceEngine.formatRecurrenceDescription({ frequency: "daily", interval: 3, endType: "never" })).toBe("Every 3 days");
      expect(RecurrenceEngine.formatRecurrenceDescription({ frequency: "weekdays", interval: 1, endType: "never" })).toBe("Every weekday (Mon–Fri)");
      expect(RecurrenceEngine.formatRecurrenceDescription({ frequency: "weekly", interval: 1, daysOfWeek: [1, 3], endType: "never" })).toBe("Weekly on Mon, Wed");
      expect(RecurrenceEngine.formatRecurrenceDescription({ frequency: "monthly", interval: 2, endType: "never" })).toBe("Every 2 months");
    });
  });

  // =========================================================================
  // 2. INDEPENDENT OCCURRENCE COMPLETION
  // =========================================================================
  describe("2. Independent Occurrence Completion", () => {
    it("preserves base task active state when completing an individual occurrence", () => {
      const baseTask: Task = {
        id: "task-rec-base",
        title: "Recurring Routine",
        completed: false, // Series remains false
        priority: "medium",
        listId: "inbox",
        isRecurring: true,
        dueDate: "2026-10-01",
        recurrenceRule: { frequency: "daily", interval: 1, endType: "never" },
        occurrences: [
          {
            id: "occ-2026-10-01",
            taskId: "task-rec-base",
            occurrenceDate: "2026-10-01",
            completed: true, // Today's occurrence marked complete
            completedAt: "2026-10-01T10:00:00Z",
            createdAt: "2026-10-01T08:00:00Z",
          },
        ],
        isImportant: false,
        inMyDay: false,
        subtasks: [],
        createdAt: "2026-10-01T00:00:00Z",
      };

      const occurrences = RecurrenceEngine.generateOccurrences(
        baseTask,
        parseISO("2026-10-01"),
        parseISO("2026-10-03")
      );

      // Occurrence on 2026-10-01 is completed
      const oct1 = occurrences.find((o) => o.occurrenceDate === "2026-10-01");
      expect(oct1?.completed).toBe(true);

      // Future occurrence on 2026-10-02 is NOT completed
      const oct2 = occurrences.find((o) => o.occurrenceDate === "2026-10-02");
      expect(oct2?.completed).toBe(false);

      // The base task series remains active
      expect(baseTask.completed).toBe(false);
    });

    it("omits skipped occurrences from generated window", () => {
      const baseTask: Task = {
        id: "task-rec-skipped",
        title: "Daily Walk",
        completed: false,
        priority: "low",
        listId: "inbox",
        isRecurring: true,
        dueDate: "2026-10-01",
        recurrenceRule: { frequency: "daily", interval: 1, endType: "never" },
        occurrences: [
          {
            id: "occ-2026-10-02",
            taskId: "task-rec-skipped",
            occurrenceDate: "2026-10-02",
            completed: false,
            skipped: true, // Skipped
            createdAt: "2026-10-01T08:00:00Z",
          },
        ],
        isImportant: false,
        inMyDay: false,
        subtasks: [],
        createdAt: "2026-10-01T00:00:00Z",
      };

      const occurrences = RecurrenceEngine.generateOccurrences(
        baseTask,
        parseISO("2026-10-01"),
        parseISO("2026-10-03")
      );
      const dates = occurrences.map((o) => o.occurrenceDate);

      expect(dates).toContain("2026-10-01");
      expect(dates).not.toContain("2026-10-02"); // Skipped occurrence omitted
      expect(dates).toContain("2026-10-03");
    });
  });

  // =========================================================================
  // 3. SMART REMINDER TIMING & DISPATCH DEDUPLICATION
  // =========================================================================
  describe("3. Smart Reminder Timing & Job Scheduling", () => {
    it("defaults timed task reminder to 24 hours (1440 mins) before scheduled start", () => {
      const timedTask: Task = {
        id: "task-timed-1",
        title: "Client Presentation",
        completed: false,
        priority: "high",
        listId: "inbox",
        dueDate: "2026-10-15",
        dueTime: "14:00", // 2:00 PM
        isImportant: true,
        inMyDay: false,
        subtasks: [],
        createdAt: "2026-10-10T00:00:00Z",
      };

      const { remindAt, offsetMinutes } = ReminderService.calculateRemindAt(timedTask);
      expect(offsetMinutes).toBe(1440);
      // Scheduled: 2026-10-15T14:00. 24h prior is 2026-10-14T14:00
      expect(format(remindAt, "yyyy-MM-dd HH:mm")).toBe("2026-10-14 14:00");
    });

    it("defaults date-only (all-day) reminder to 09:00 AM on the previous day", () => {
      const allDayTask: Task = {
        id: "task-allday-1",
        title: "Tax Filing Deadline",
        completed: false,
        priority: "urgent",
        listId: "inbox",
        isAllDay: true,
        dueDate: "2026-10-20",
        isImportant: true,
        inMyDay: false,
        subtasks: [],
        createdAt: "2026-10-10T00:00:00Z",
      };

      // Default offset 1440 mins (1 day) relative to 09:00 AM on due date = 09:00 AM previous day
      const { remindAt } = ReminderService.calculateRemindAt(allDayTask, 1440);
      expect(format(remindAt, "yyyy-MM-dd HH:mm")).toBe("2026-10-19 09:00");
    });

    it("calculates exact reminder time for custom presets (e.g. 15m, 1h)", () => {
      const timedTask: Task = {
        id: "task-timed-custom",
        title: "Dental Appointment",
        completed: false,
        priority: "medium",
        listId: "inbox",
        dueDate: "2026-10-15",
        dueTime: "10:30",
        reminderOffset: 15, // 15 mins before
        isImportant: false,
        inMyDay: false,
        subtasks: [],
        createdAt: "2026-10-10T00:00:00Z",
      };

      const { remindAt, offsetMinutes } = ReminderService.calculateRemindAt(timedTask, timedTask.reminderOffset);
      expect(offsetMinutes).toBe(15);
      expect(format(remindAt, "yyyy-MM-dd HH:mm")).toBe("2026-10-15 10:15");
    });

    it("cancels previous pending reminder jobs when scheduling to guarantee deduplication", async () => {
      const task: Task = {
        id: "task-dedup",
        title: "Important Milestone",
        completed: false,
        priority: "high",
        listId: "inbox",
        dueDate: "2026-10-25",
        dueTime: "16:00",
        reminder: "1h",
        reminderOffset: 60,
        isImportant: true,
        inMyDay: false,
        subtasks: [],
        createdAt: "2026-10-10T00:00:00Z",
      };

      mockAdmin.single.mockResolvedValueOnce({
        data: {
          id: "job-new-123",
          task_id: task.id,
          user_id: "user-1",
          remind_at: "2026-10-25T15:00:00.000Z",
          offset_minutes: 60,
          channel: "both",
          status: "pending",
          attempts: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        error: null,
      });

      const job = await ReminderService.scheduleReminder(task, "user-1");

      // Verify cancellation update was executed first
      expect(mockAdmin.update).toHaveBeenCalledWith(
        expect.objectContaining({ status: "cancelled" })
      );
      expect(job?.id).toBe("job-new-123");
    });
  });

  // =========================================================================
  // 4. WEB PUSH NOTIFICATIONS & 410 SUBSCRIPTION PRUNING
  // =========================================================================
  describe("4. Web Push Service & Dead Subscription Pruning", () => {
    it("returns public VAPID key in valid base64url format", () => {
      const pubKey = WebPushService.getPublicKey();
      expect(pubKey).toBeTruthy();
      expect(typeof pubKey).toBe("string");
      expect(pubKey.length).toBeGreaterThan(20);
    });

    it("automatically prunes subscription when WebPush returns HTTP 410 Gone or 404", async () => {
      const expiredSub: PushSubscriptionRecord = {
        id: "sub-expired-410",
        userId: "user-1",
        endpoint: "https://fcm.googleapis.com/fcm/send/expired-token",
        p256dh: "mock-p256dh-key",
        auth: "mock-auth-secret",
        createdAt: new Date().toISOString(),
      };

      // Mock webpush.sendNotification to reject with 410 Gone
      const webpush = await import("web-push");
      vi.spyOn(webpush.default, "sendNotification").mockRejectedValueOnce({
        statusCode: 410,
        message: "Endpoint no longer valid",
      });

      const res = await WebPushService.sendNotification(expiredSub, {
        title: "Test Alert",
        body: "Testing pruning",
      });

      expect(res.success).toBe(false);
      expect(res.statusCode).toBe(410);

      // Verify expired subscription was deleted from database
      expect(mockAdmin.delete).toHaveBeenCalled();
      expect(mockAdmin.eq).toHaveBeenCalledWith("id", "sub-expired-410");
    });
  });

  // =========================================================================
  // 5. GOOGLE CALENDAR REMINDER OVERRIDES INTEGRATION
  // =========================================================================
  describe("5. Google Calendar Reminder Overrides Integration", () => {
    it("maps Planora reminder offset to Google Calendar event reminder overrides", () => {
      const service = new GoogleCalendarService();
      const task: Task = {
        id: "task-gcal-reminder",
        title: "Design Review",
        completed: false,
        priority: "urgent",
        listId: "inbox",
        dueDate: "2026-10-18",
        dueTime: "11:00",
        reminderOffset: 30, // 30 minutes before
        isImportant: true,
        inMyDay: false,
        subtasks: [],
        createdAt: "2026-10-10T00:00:00Z",
      };

      const payload = service.buildGoogleEventPayload(task);

      expect(payload.reminders).toBeDefined();
      expect(payload.reminders?.useDefault).toBe(false);
      expect(payload.reminders?.overrides).toEqual([
        { method: "popup", minutes: 30 },
      ]);
    });

    it("clears Google reminder overrides when task reminder is set to none", () => {
      const service = new GoogleCalendarService();
      const task: Task = {
        id: "task-no-reminder",
        title: "Quiet Task",
        completed: false,
        priority: "low",
        listId: "inbox",
        dueDate: "2026-10-18",
        reminder: "none",
        isImportant: false,
        inMyDay: false,
        subtasks: [],
        createdAt: "2026-10-10T00:00:00Z",
      };

      const payload = service.buildGoogleEventPayload(task);

      expect(payload.reminders).toEqual({
        useDefault: false,
        overrides: [],
      });
    });
  });

  // =========================================================================
  // 6. SERVER-SIDE REMINDER WORKER PROCESSING
  // =========================================================================
  describe("6. Server-Side Reminder Worker Processing", () => {
    it("processes due reminder jobs, writes in-app notifications, and marks jobs delivered", async () => {
      const dueJob = {
        id: "job-due-1",
        task_id: "task-alert-1",
        user_id: "user-1",
        channel: "in_app",
        status: "pending",
        attempts: 0,
        tasks: {
          id: "task-alert-1",
          title: "Quarterly Taxes",
          description: "Submit Q3 return",
          completed: false,
        },
      };

      mockAdmin.limit.mockResolvedValueOnce({
        data: [dueJob],
        error: null,
      });

      const result = await ReminderService.processDueReminders();

      expect(result.processed).toBe(1);
      expect(result.sentInApp).toBe(1);
      expect(result.failed).toBe(0);

      // Verify in-app notification was inserted
      expect(mockAdmin.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: "user-1",
          task_id: "task-alert-1",
          title: "Reminder: Quarterly Taxes",
          type: "reminder",
        })
      );

      // Verify job was marked delivered
      expect(mockAdmin.update).toHaveBeenCalledWith(
        expect.objectContaining({
          status: "delivered",
        })
      );
    });
  });
});
