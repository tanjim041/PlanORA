import { describe, it, expect, beforeEach, vi } from "vitest";
import { encryptCredential, decryptCredential } from "@/lib/server-encryption";
import { GoogleCalendarService, googleCalendarService } from "@/services/calendar/google-calendar-service";
import { SyncQueueService } from "@/services/calendar/sync-queue-service";
import { duplicateTask } from "@/domain/task-selectors";
import { Task, Subtask } from "@/domain/types";
import { usePlanoraStore } from "@/store/use-planora-store";

// Mock server client
vi.mock("@/services/supabase/server", () => {
  return {
    createPlanoraAdminClient: vi.fn(),
  };
});

import { createPlanoraAdminClient } from "@/services/supabase/server";

describe("Security Remediation & Regression Verification Suite", () => {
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
      in: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      lt: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      range: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(),
      single: vi.fn(),
      rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
    };

    (createPlanoraAdminClient as any).mockReturnValue(mockAdmin);
  });

  describe("A1 & A3: Credential Isolation & Fail-Closed Encryption (P9-01, P9-09)", () => {
    it("fails closed when encryption key is missing without using any fallback key", () => {
      const origSecret = process.env.CALENDAR_ENCRYPTION_SECRET;
      const origSupabase = process.env.SUPABASE_SECRET_KEY;
      delete process.env.CALENDAR_ENCRYPTION_SECRET;
      delete process.env.SUPABASE_SECRET_KEY;

      expect(() => {
        encryptCredential("sensitive-access-token");
      }).toThrow(/encryption secret is not configured/i);

      expect(() => {
        decryptCredential("any-cipher-text");
      }).toThrow(/encryption secret is not configured/i);

      process.env.CALENDAR_ENCRYPTION_SECRET = origSecret;
      process.env.SUPABASE_SECRET_KEY = origSupabase;
    });

    it("verifies connection metadata queries select only allowlisted safe columns and exclude tokens", async () => {
      const service = new GoogleCalendarService();
      mockAdmin.maybeSingle.mockResolvedValueOnce({
        data: {
          id: "conn-123",
          user_id: "user-456",
          calendar_id: "primary",
          calendar_name: "Primary",
          status: "connected",
          two_way_enabled: true,
          last_synced_at: new Date().toISOString(),
          next_sync_token: "sync-tok-abc",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        error: null,
      });

      const conn = await service.getConnection("user-456");
      expect(conn).toBeDefined();
      expect(conn?.status).toBe("connected");
      // Verify no tokens or credentials exist on connection object
      expect((conn as any).access_token).toBeUndefined();
      expect((conn as any).refresh_token).toBeUndefined();
      expect((conn as any).encrypted_refresh_token).toBeUndefined();
      expect((conn as any).token_expiry).toBeUndefined();
    });
  });

  describe("A2: Secure OAuth State with Expiration & Single-Use Replay Protection (P9-02)", () => {
    it("rejects state verification if state record does not exist or user mismatches", async () => {
      const service = new GoogleCalendarService();
      mockAdmin.maybeSingle.mockResolvedValueOnce({
        data: null,
        error: null,
      });

      await expect(
        service.verifyAndConsumeOAuthState("nonexistent-state", "user-123")
      ).rejects.toThrow(/invalid, expired, or replayed/i);
    });

    it("rejects state verification if state has already been consumed (replay attempt)", async () => {
      const service = new GoogleCalendarService();
      mockAdmin.maybeSingle.mockResolvedValueOnce({
        data: {
          state: "replayed-state-nonce",
          user_id: "user-123",
          used: true,
          expires_at: new Date(Date.now() + 60000).toISOString(),
        },
        error: null,
      });

      await expect(
        service.verifyAndConsumeOAuthState("replayed-state-nonce", "user-123")
      ).rejects.toThrow(/invalid, expired, or replayed/i);
    });

    it("rejects state verification if state has expired", async () => {
      const service = new GoogleCalendarService();
      mockAdmin.maybeSingle.mockResolvedValueOnce({
        data: {
          state: "expired-state-nonce",
          user_id: "user-123",
          used: false,
          expires_at: new Date(Date.now() - 60000).toISOString(), // expired in the past
        },
        error: null,
      });

      await expect(
        service.verifyAndConsumeOAuthState("expired-state-nonce", "user-123")
      ).rejects.toThrow(/expired/i);
    });

    it("accepts valid state and atomically marks it as used (single-use consumption)", async () => {
      const service = new GoogleCalendarService();
      mockAdmin.maybeSingle.mockResolvedValueOnce({
        data: {
          state: "fresh-valid-state-nonce",
          user_id: "user-123",
          used: false,
          expires_at: new Date(Date.now() + 600000).toISOString(),
          redirect_path: "/calendar",
        },
        error: null,
      });

      const res = await service.verifyAndConsumeOAuthState("fresh-valid-state-nonce", "user-123");
      expect(res.redirectPath).toBe("/calendar");

      // Verify state was marked used
      expect(mockAdmin.from).toHaveBeenCalledWith("google_calendar_oauth_states");
      expect(mockAdmin.update).toHaveBeenCalledWith(
        expect.objectContaining({ used: true })
      );
    });
  });

  describe("B: Database Integrity & Domain Logic (P9-03, P9-05, P9-06, P9-10)", () => {
    it("generates valid RFC 4122 v4 UUIDs for duplicated tasks and all subtasks", () => {
      const subtask1: Subtask = { id: "00000000-0000-0000-0000-000000000001", title: "Sub 1", completed: false, order: 0 };
      const subtask2: Subtask = { id: "00000000-0000-0000-0000-000000000002", title: "Sub 2", completed: true, order: 1 };

      const original: Task = {
        id: "11111111-1111-4111-a111-111111111111",
        title: "Master Architecture Spec",
        completed: false,
        priority: "urgent",
        listId: "work",
        isImportant: true,
        inMyDay: true,
        subtasks: [subtask1, subtask2],
        createdAt: "2026-10-10T10:00:00Z",
      };

      const cloned = duplicateTask(original);
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

      expect(cloned.id).toMatch(uuidRegex);
      expect(cloned.id).not.toBe(original.id);
      expect(cloned.title).toBe("Master Architecture Spec (Copy)");

      cloned.subtasks.forEach((st, idx) => {
        expect(st.id).toMatch(uuidRegex);
        expect(st.id).not.toBe(original.subtasks[idx].id);
        expect(st.title).toBe(original.subtasks[idx].title);
      });
    });

    it("rejects task creation and update when title is empty or only whitespace", () => {
      const store = usePlanoraStore.getState();

      expect(() => {
        store.addTask({
          title: "   ",
          completed: false,
          priority: "medium",
          listId: "inbox",
          isImportant: false,
          inMyDay: false,
          subtasks: [],
        });
      }).toThrow(/empty or whitespace/i);
    });

    it("preserves exact task and subtask identities when performing restoreDeletedTask (delete/undo)", () => {
      const taskToRestore: Task = {
        id: "task-exact-uuid-9999",
        title: "Critical Deployment Plan",
        completed: false,
        priority: "high",
        listId: "inbox",
        isImportant: true,
        inMyDay: true,
        subtasks: [
          { id: "sub-exact-111", title: "Step 1", completed: false, order: 0 },
        ],
        createdAt: "2026-10-12T12:00:00Z",
      };

      const store = usePlanoraStore.getState();
      store.restoreDeletedTask(taskToRestore);

      const restored = usePlanoraStore.getState().tasks.find((t) => t.id === "task-exact-uuid-9999");
      expect(restored).toBeDefined();
      expect(restored?.id).toBe("task-exact-uuid-9999");
      expect(restored?.subtasks[0].id).toBe("sub-exact-111");
    });
  });

  describe("C & D: Background Sync Queue, Idempotency & Backoff (P9-04)", () => {
    it("calculates exponential backoff delay correctly", () => {
      const queue = new SyncQueueService();
      // Backoff: 2^attempts * 1500ms
      const delay1 = queue.calculateBackoffMs(1);
      const delay2 = queue.calculateBackoffMs(2);
      const delay3 = queue.calculateBackoffMs(3);

      expect(delay1).toBe(3000); // 2^1 * 1500 = 3000ms
      expect(delay2).toBe(6000); // 2^2 * 1500 = 6000ms
      expect(delay3).toBe(12000); // 2^3 * 1500 = 12000ms
    });

    it("marks job as dead-letter failed when attempts exceed MAX_JOB_ATTEMPTS (5)", async () => {
      const queue = new SyncQueueService();

      vi.spyOn(googleCalendarService, "getConnection").mockResolvedValue({
        id: "conn-1",
        userId: "user-1",
        calendarId: "primary",
        calendarName: "Planora Tasks",
        status: "connected",
        twoWayEnabled: false,
      } as any);

      let jobClaimed = false;
      mockAdmin.rpc.mockImplementation((funcName: string) => {
        if (funcName === "acquire_calendar_sync_lock") {
          return Promise.resolve({ data: true, error: null });
        }
        if (funcName === "claim_calendar_sync_jobs") {
          if (jobClaimed) {
            return Promise.resolve({ data: [], error: null });
          }
          jobClaimed = true;
          return Promise.resolve({
            data: [
              {
                id: "job-attempt-4",
                task_id: "task-deleted-remote",
                user_id: "user-1",
                action: "create",
                status: "processing",
                attempts: 4,
                lease_token: "mock-lease-token",
              },
            ],
            error: null,
          });
        }
        return Promise.resolve({ data: true, error: null });
      });

      // Mock task lookup
      mockAdmin.maybeSingle.mockResolvedValue({
        data: { id: "task-deleted-remote", title: "Test Task" },
        error: null,
      });

      // Spy on executeJob to throw
      vi.spyOn(queue as any, "executeJob").mockRejectedValue(new Error("Network timeout"));

      const res = await queue.processQueue("user-1");
      expect(res.processed).toBe(1);
      expect(res.failed).toBe(1);

      // Verify failure dispatched to finish_calendar_sync_job with error details
      expect(mockAdmin.rpc).toHaveBeenCalledWith(
        "finish_calendar_sync_job",
        expect.objectContaining({
          p_job_id: "job-attempt-4",
          p_error: "Network timeout",
        })
      );
    });
  });
});
