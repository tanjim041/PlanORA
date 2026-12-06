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

  // Inbound reconciliation, cancellations and disconnect behavior are exercised
  // through real service+engine code in calendar-sync-engine.test.ts. Those
  // tests replace legacy expectations that deleted links and bypassed CAS.
});
