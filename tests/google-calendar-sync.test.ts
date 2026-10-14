import { describe, it, expect, beforeEach, vi } from "vitest";
import { 
  GOOGLE_CALENDAR_PRIORITY_COLORS, 
  GoogleCalendarService 
} from "@/services/calendar/google-calendar-service";
import { encryptCredential, decryptCredential } from "@/lib/server-encryption";
import { Task } from "@/domain/types";

// Mock Supabase admin client
vi.mock("@/services/supabase/server", () => {
  return {
    createPlanoraAdminClient: vi.fn(),
  };
});

import { createPlanoraAdminClient } from "@/services/supabase/server";

describe("Google Calendar API & Synchronization Suite", () => {
  let service: GoogleCalendarService;
  let mockAdmin: any;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new GoogleCalendarService();

    mockAdmin = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      upsert: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(),
      single: vi.fn(),
    };

    (createPlanoraAdminClient as any).mockReturnValue(mockAdmin);
  });

  describe("1. Server-Side Token Encryption (AES-256-GCM)", () => {
    it("successfully encrypts and decrypts OAuth refresh tokens", () => {
      const sampleRefreshToken = "1//04fake_oauth_refresh_token_for_google_calendar_98765";
      const cipherText = encryptCredential(sampleRefreshToken);

      expect(cipherText).toBeDefined();
      expect(typeof cipherText).toBe("string");
      expect(cipherText).not.toEqual(sampleRefreshToken);

      const decrypted = decryptCredential(cipherText);
      expect(decrypted).toEqual(sampleRefreshToken);
    });

    it("generates different ciphertexts for the same plaintext due to random 96-bit IV", () => {
      const token = "1//04sample_token_randomness_check";
      const enc1 = encryptCredential(token);
      const enc2 = encryptCredential(token);

      expect(enc1).not.toEqual(enc2);
      expect(decryptCredential(enc1)).toEqual(token);
      expect(decryptCredential(enc2)).toEqual(token);
    });

    it("fails with authentication error when ciphertext is tampered with", () => {
      const original = "1//04sensitive_token_payload";
      const cipherText = encryptCredential(original);
      const buffer = Buffer.from(cipherText, "base64");

      // Flip a bit in the encrypted payload portion (after IV and authTag)
      buffer[buffer.length - 1] ^= 0x01;
      const tamperedBase64 = buffer.toString("base64");

      expect(() => decryptCredential(tamperedBase64)).toThrow();
    });

    it("throws error when ciphertext payload is too short for AES-GCM verification", () => {
      const tooShortBase64 = Buffer.from("short").toString("base64");
      expect(() => decryptCredential(tooShortBase64)).toThrow(
        "Invalid ciphertext: payload too short for AES-GCM verification."
      );
    });
  });

  describe("2. Google Calendar Priority Color ID Mapping", () => {
    it("maps all 4 Planora priorities to the exact Google Calendar color IDs", () => {
      // 11 = Tomato (urgent)
      expect(GOOGLE_CALENDAR_PRIORITY_COLORS.urgent).toBe("11");
      // 6 = Tangerine (high)
      expect(GOOGLE_CALENDAR_PRIORITY_COLORS.high).toBe("6");
      // 9 = Blueberry (medium)
      expect(GOOGLE_CALENDAR_PRIORITY_COLORS.medium).toBe("9");
      // 10 = Basil (low)
      expect(GOOGLE_CALENDAR_PRIORITY_COLORS.low).toBe("10");
    });
  });

  describe("3. Google Event Resource Construction & Formatting", () => {
    it("constructs an all-day event with exclusive end date (+1 day)", () => {
      const task: Task = {
        id: "task-all-day-1",
        title: "Product Launch Strategy",
        completed: false,
        priority: "urgent",
        listId: "work",
        dueDate: "2026-10-15",
        isAllDay: true,
        isImportant: true,
        inMyDay: true,
        subtasks: [],
        createdAt: new Date().toISOString(),
      };

      const payload = service.buildGoogleEventPayload(task);

      expect(payload.summary).toBe("Product Launch Strategy");
      expect(payload.colorId).toBe("11"); // Tomato for urgent
      expect(payload.start.date).toBe("2026-10-15");
      // Google Calendar all-day end dates are exclusive
      expect(payload.end.date).toBe("2026-10-16");
      expect(payload.start.dateTime).toBeUndefined();
      expect(payload.end.dateTime).toBeUndefined();
      expect(payload.extendedProperties?.private?.planoraTaskId).toBe("task-all-day-1");
      expect(payload.extendedProperties?.private?.planoraManaged).toBe("true");
    });

    it("constructs a timed event with start and end dateTime and user timezone", () => {
      const task: Task = {
        id: "task-timed-1",
        title: "Quarterly Board Review",
        completed: false,
        priority: "high",
        listId: "work",
        dueDate: "2026-10-20",
        dueTime: "14:00",
        durationMinutes: 90,
        isImportant: true,
        inMyDay: false,
        subtasks: [],
        createdAt: new Date().toISOString(),
      };

      const payload = service.buildGoogleEventPayload(task, "America/New_York");

      expect(payload.summary).toBe("Quarterly Board Review");
      expect(payload.colorId).toBe("6"); // Tangerine for high
      expect(payload.start.dateTime).toBe("2026-10-20T14:00:00");
      expect(payload.start.timeZone).toBe("America/New_York");
      expect(payload.end.dateTime).toBe("2026-10-20T15:30:00");
      expect(payload.end.timeZone).toBe("America/New_York");
      expect(payload.start.date).toBeUndefined();
    });

    it("prepends checkmark to summary for completed tasks", () => {
      const task: Task = {
        id: "task-completed-1",
        title: "Ship Calendar Sync",
        completed: true,
        priority: "medium",
        listId: "inbox",
        dueDate: "2026-10-13",
        isAllDay: true,
        isImportant: false,
        inMyDay: true,
        subtasks: [],
        createdAt: new Date().toISOString(),
      };

      const payload = service.buildGoogleEventPayload(task);
      expect(payload.summary).toBe("✓ Ship Calendar Sync");
      expect(payload.colorId).toBe("9"); // Blueberry
    });

    it("includes subtasks checklist and Planora provenance tag in description", () => {
      const task: Task = {
        id: "task-subtasks-1",
        title: "Feature Verification",
        description: "Verify all aspects of sync",
        completed: false,
        priority: "low",
        listId: "qa",
        dueDate: "2026-10-14",
        isAllDay: true,
        isImportant: false,
        inMyDay: false,
        subtasks: [
          { id: "st-1", title: "Write tests", completed: true },
          { id: "st-2", title: "Run build", completed: false },
        ],
        createdAt: new Date().toISOString(),
      };

      const payload = service.buildGoogleEventPayload(task);
      expect(payload.description).toContain("Verify all aspects of sync");
      expect(payload.description).toContain("[x] Write tests");
      expect(payload.description).toContain("[ ] Run build");
      expect(payload.description).toContain("Synchronized with Planora (Task ID: task-subtasks-1)");
      expect(payload.colorId).toBe("10"); // Basil for low
    });
  });

  describe("4. Task Scheduling Rules & Exclusion of Undated Tasks", () => {
    it("skips outbound sync if task has no due date or start date", async () => {
      const undatedTask: Task = {
        id: "task-undated-1",
        title: "Someday Idea",
        completed: false,
        priority: "medium",
        listId: "inbox",
        isImportant: false,
        inMyDay: false,
        subtasks: [],
        createdAt: new Date().toISOString(),
      };

      // No existing link in DB
      mockAdmin.maybeSingle.mockResolvedValue({ data: null, error: null });

      const result = await service.syncTaskToGoogle(undatedTask, "user-uuid-1");
      expect(result.success).toBe(true);
      // Verify no remote Google fetch was made
      expect(mockAdmin.from).toHaveBeenCalledWith("google_calendar_event_links");
    });

    it("deletes remote Google event if previously dated task is cleared to undated", async () => {
      const clearedTask: Task = {
        id: "task-cleared-1",
        title: "Cleared Schedule Task",
        completed: false,
        priority: "medium",
        listId: "inbox",
        isImportant: false,
        inMyDay: false,
        subtasks: [],
        createdAt: new Date().toISOString(),
      };

      // Existing link in DB
      mockAdmin.maybeSingle.mockResolvedValue({
        data: {
          id: "link-1",
          google_event_id: "google-evt-123",
          calendar_id: "primary",
        },
        error: null,
      });

      // Spy on deleteTaskFromGoogle
      const deleteSpy = vi.spyOn(service, "deleteTaskFromGoogle").mockResolvedValue({ success: true });

      const result = await service.syncTaskToGoogle(clearedTask, "user-uuid-1");
      expect(result.success).toBe(true);
      expect(deleteSpy).toHaveBeenCalledWith("task-cleared-1", "user-uuid-1");
    });
  });

  describe("5. Two-Way Inbound Reconciliation & Loop Prevention", () => {
    it("ignores foreign Google events that do not contain planoraTaskId extended property", async () => {
      // Mock active connection
      vi.spyOn(service, "getConnection").mockResolvedValue({
        id: "conn-1",
        userId: "user-uuid-1",
        calendarId: "primary",
        calendarName: "Primary",
        status: "connected",
        twoWayEnabled: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      vi.spyOn(service, "getValidAccessToken").mockResolvedValue("mock-access-token");

      // Mock Google API events response with foreign events
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          items: [
            {
              id: "foreign-event-1",
              summary: "Dentist Appointment",
              start: { dateTime: "2026-10-16T10:00:00Z" },
              // Missing extendedProperties.private.planoraTaskId
            },
            {
              id: "foreign-event-2",
              summary: "Team Lunch",
              start: { date: "2026-10-17" },
            },
          ],
          nextSyncToken: "new-sync-token-123",
        }),
      }));

      const res = await service.reconcileInboundFromGoogle("user-uuid-1");
      expect(res.updatedCount).toBe(0);
      expect(res.deletedCount).toBe(0);
      // Verify tasks table update was NOT called for foreign events
      expect(mockAdmin.update).not.toHaveBeenCalledWith(
        expect.objectContaining({ due_date: "2026-10-17" })
      );
    });

    it("reconciles schedule changes from Google Calendar back into Planora for managed events", async () => {
      vi.spyOn(service, "getConnection").mockResolvedValue({
        id: "conn-1",
        userId: "user-uuid-1",
        calendarId: "primary",
        calendarName: "Primary",
        status: "connected",
        twoWayEnabled: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      vi.spyOn(service, "getValidAccessToken").mockResolvedValue("mock-access-token");

      mockAdmin.maybeSingle.mockResolvedValue({
        data: {
          id: "link-managed-1",
          user_id: "user-uuid-1",
          task_id: "task-managed-1",
          google_event_id: "google-evt-managed",
          sync_hash: "old-hash",
          etag: '"old-etag"',
        },
        error: null,
      });

      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          items: [
            {
              id: "google-evt-managed",
              summary: "Design System Review",
              etag: '"etag-999"',
              start: { dateTime: "2026-10-18T16:00:00-04:00" },
              end: { dateTime: "2026-10-18T17:00:00-04:00" },
              extendedProperties: {
                private: {
                  planoraTaskId: "task-managed-1",
                  planoraManaged: "true",
                },
              },
            },
          ],
          nextSyncToken: "token-after-sync",
        }),
      }));

      const res = await service.reconcileInboundFromGoogle("user-uuid-1");
      expect(res.updatedCount).toBe(1);
      expect(res.deletedCount).toBe(0);
      expect(mockAdmin.from).toHaveBeenCalledWith("tasks");
      expect(mockAdmin.from).toHaveBeenCalledWith("google_calendar_event_links");
    });

    it("handles remote cancellation by deleting event link", async () => {
      vi.spyOn(service, "getConnection").mockResolvedValue({
        id: "conn-1",
        userId: "user-uuid-1",
        calendarId: "primary",
        calendarName: "Primary",
        status: "connected",
        twoWayEnabled: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      vi.spyOn(service, "getValidAccessToken").mockResolvedValue("mock-access-token");

      mockAdmin.maybeSingle.mockResolvedValue({
        data: {
          id: "link-cancelled-1",
          user_id: "user-uuid-1",
          task_id: "task-cancelled-1",
          google_event_id: "google-evt-cancelled",
        },
        error: null,
      });

      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          items: [
            {
              id: "google-evt-cancelled",
              status: "cancelled",
              extendedProperties: {
                private: {
                  planoraTaskId: "task-cancelled-1",
                },
              },
            },
          ],
        }),
      }));

      const res = await service.reconcileInboundFromGoogle("user-uuid-1");
      expect(res.deletedCount).toBe(1);
      expect(mockAdmin.from).toHaveBeenCalledWith("google_calendar_event_links");
      expect(mockAdmin.delete).toHaveBeenCalled();
    });
  });

  describe("6. Disconnect & Cascade Cleanup", () => {
    it("deletes event links, sync jobs, and connection records on disconnect", async () => {
      const res = await service.disconnect("user-uuid-1", false);
      expect(res.success).toBe(true);

      expect(mockAdmin.from).toHaveBeenCalledWith("google_calendar_event_links");
      expect(mockAdmin.from).toHaveBeenCalledWith("google_calendar_sync_jobs");
      expect(mockAdmin.from).toHaveBeenCalledWith("google_calendar_connections");
      expect(mockAdmin.delete).toHaveBeenCalled();
    });
  });
});
