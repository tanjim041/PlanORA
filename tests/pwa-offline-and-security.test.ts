import { describe, it, expect, beforeEach, vi } from "vitest";
import { OfflineSyncService } from "@/services/offline/offline-sync-service";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limiter";
import { Task } from "@/domain/types";
import { ITaskRepository } from "@/services/contracts/task-repository";
import fs from "node:fs";
import path from "node:path";

describe("PWA, Offline Operations & Security Hardening Test Suite", () => {
  let mockStorage: Record<string, string> = {};

  beforeEach(() => {
    mockStorage = {};
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => mockStorage[key] ?? null,
      setItem: (key: string, val: string) => {
        mockStorage[key] = val;
      },
      removeItem: (key: string) => {
        delete mockStorage[key];
      },
      clear: () => {
        mockStorage = {};
      },
    });

    resetRateLimit("test-user-1");
    resetRateLimit("test-user-2");
    resetRateLimit("notif-test:test-user-1");
    resetRateLimit("account-delete:test-user-1");
  });

  describe("1. Web App Manifest & Service Worker Specification", () => {
    it("manifest.json defines valid PWA properties, standalone display, maskable icons, and shortcuts", () => {
      const manifestPath = path.resolve(process.cwd(), "public", "manifest.json");
      expect(fs.existsSync(manifestPath)).toBe(true);

      const raw = fs.readFileSync(manifestPath, "utf-8");
      const manifest = JSON.parse(raw);

      expect(manifest.name).toContain("Planora");
      expect(manifest.short_name).toBe("Planora");
      expect(manifest.display).toBe("standalone");
      expect(manifest.start_url).toBe("/");
      expect(manifest.background_color).toBe("#FBFBF9");
      expect(manifest.theme_color).toBe("#2D4739");

      // Verify icons
      const icons = manifest.icons;
      expect(Array.isArray(icons)).toBe(true);
      expect(icons.some((i: { sizes: string; purpose?: string }) => i.sizes === "192x192" && i.purpose === "maskable")).toBe(true);
      expect(icons.some((i: { sizes: string; purpose?: string }) => i.sizes === "512x512" && i.purpose === "maskable")).toBe(true);
      expect(icons.some((i: { src: string }) => i.src === "/apple-touch-icon.png")).toBe(true);

      // Verify shortcuts
      expect(Array.isArray(manifest.shortcuts)).toBe(true);
      expect(manifest.shortcuts.length).toBeGreaterThanOrEqual(2);
      expect(manifest.shortcuts.some((s: { url: string }) => s.url === "/my-day")).toBe(true);
    });

    it("sw.js exists, includes cache versioning, handles skipWaiting, and strictly bypasses API/auth routes", () => {
      const swPath = path.resolve(process.cwd(), "public", "sw.js");
      expect(fs.existsSync(swPath)).toBe(true);

      const swContent = fs.readFileSync(swPath, "utf-8");
      expect(swContent).toContain("planora-shell-v2");
      expect(swContent).toContain("SKIP_WAITING");
      expect(swContent).toContain("url.pathname.startsWith('/api/')");
      expect(swContent).toContain("url.pathname.startsWith('/auth/')");
      expect(swContent).toContain("self.addEventListener('push'");
      expect(swContent).toContain("self.addEventListener('notificationclick'");
    });
  });

  describe("2. Account-Scoped Offline Mutation Outbox & Isolation", () => {
    it("enqueues mutations into user-isolated local outbox", () => {
      const mut1 = OfflineSyncService.enqueueMutation("user-A", {
        type: "create_task",
        entityId: "task-1",
        payload: { title: "Offline Task A" },
        baseUpdatedAt: "2026-10-13T10:00:00Z",
      });

      expect(mut1.id).toBeDefined();
      expect(mut1.userId).toBe("user-A");
      expect(mut1.type).toBe("create_task");

      const queueA = OfflineSyncService.getPendingMutations("user-A");
      expect(queueA.length).toBe(1);
      expect(queueA[0].entityId).toBe("task-1");

      // User B must have an empty outbox
      const queueB = OfflineSyncService.getPendingMutations("user-B");
      expect(queueB.length).toBe(0);
    });

    it("strictly isolates cached tasks between accounts", () => {
      const tasksA: Task[] = [
        {
          id: "task-a-1",
          title: "User A Confidential Plan",
          completed: false,
          priority: "high",
          listId: "inbox",
          inMyDay: true,
          isImportant: true,
          subtasks: [],
          createdAt: new Date().toISOString(),
        },
      ];

      OfflineSyncService.cacheTasks("user-A", tasksA);

      const cachedA = OfflineSyncService.getCachedTasks("user-A");
      expect(cachedA).toHaveLength(1);
      expect(cachedA?.[0].title).toBe("User A Confidential Plan");

      // User B must NOT see User A's cached tasks
      const cachedB = OfflineSyncService.getCachedTasks("user-B");
      expect(cachedB).toBeNull();
    });

    it("clears account data on logout without affecting other accounts", () => {
      OfflineSyncService.enqueueMutation("user-A", {
        type: "create_task",
        entityId: "task-a-1",
        payload: { title: "A" },
      });
      OfflineSyncService.cacheTasks("user-A", [
        { id: "task-a-1", title: "A", completed: false, priority: "low", listId: "inbox", inMyDay: false, isImportant: false, subtasks: [], createdAt: "" },
      ]);

      OfflineSyncService.enqueueMutation("user-B", {
        type: "create_task",
        entityId: "task-b-1",
        payload: { title: "B" },
      });

      // User A logs out
      OfflineSyncService.clearAccountData("user-A");

      expect(OfflineSyncService.getPendingMutations("user-A")).toEqual([]);
      expect(OfflineSyncService.getCachedTasks("user-A")).toBeNull();

      // User B data remains intact
      expect(OfflineSyncService.getPendingMutations("user-B")).toHaveLength(1);
    });
  });

  describe("3. Offline Reconnection Reconciliation & Conflict Handling", () => {
    it("replays queued mutations sequentially to repository and empties outbox", async () => {
      const mockRepo: ITaskRepository = {
        getTasks: vi.fn().mockResolvedValue([]),
        saveTasks: vi.fn().mockResolvedValue(undefined),
        createTask: vi.fn().mockResolvedValue({ id: "task-1", title: "Task 1" } as Task),
        updateTask: vi.fn().mockResolvedValue({ id: "task-1", title: "Task 1 Updated" } as Task),
        deleteTask: vi.fn().mockResolvedValue(undefined),
        getCustomLists: vi.fn().mockResolvedValue([]),
        saveCustomLists: vi.fn().mockResolvedValue(undefined),
        resetToFixtures: vi.fn().mockResolvedValue({ tasks: [], lists: [] }),
      };

      OfflineSyncService.enqueueMutation("user-A", {
        type: "create_task",
        entityId: "task-1",
        payload: { id: "task-1", title: "Task 1" },
      });

      OfflineSyncService.enqueueMutation("user-A", {
        type: "update_task",
        entityId: "task-1",
        payload: { title: "Task 1 Updated" },
      });

      const res = await OfflineSyncService.reconcileOutbox("user-A", mockRepo);

      expect(res.total).toBe(2);
      expect(res.successful).toBe(2);
      expect(res.failed).toBe(0);
      expect(mockRepo.createTask).toHaveBeenCalledTimes(1);
      expect(mockRepo.updateTask).toHaveBeenCalledTimes(1);
      expect(OfflineSyncService.getPendingMutations("user-A")).toHaveLength(0);
    });

    it("detects remote conflicts when server record has newer updatedAt timestamp", async () => {
      const serverTasks: Task[] = [
        {
          id: "task-conflict-1",
          title: "Server Edited Task",
          completed: false,
          priority: "urgent",
          listId: "inbox",
          inMyDay: true,
          isImportant: false,
          subtasks: [],
          createdAt: "2026-10-13T10:00:00Z",
          updatedAt: "2026-10-13T12:00:00Z", // Server updated at 12:00
        },
      ];

      const mockRepo: ITaskRepository = {
        getTasks: vi.fn().mockResolvedValue(serverTasks),
        saveTasks: vi.fn().mockResolvedValue(undefined),
        updateTask: vi.fn().mockResolvedValue(serverTasks[0]),
        getCustomLists: vi.fn().mockResolvedValue([]),
        saveCustomLists: vi.fn().mockResolvedValue(undefined),
        resetToFixtures: vi.fn().mockResolvedValue({ tasks: [], lists: [] }),
      };

      // Local client edited with an older base state of 11:00
      OfflineSyncService.enqueueMutation("user-A", {
        type: "update_task",
        entityId: "task-conflict-1",
        payload: { title: "Client Edited Task" },
        baseUpdatedAt: "2026-10-13T11:00:00Z",
      });

      const res = await OfflineSyncService.reconcileOutbox("user-A", mockRepo);

      expect(res.conflicts).toBe(1);
      expect(res.successful).toBe(1);
      expect(mockRepo.updateTask).toHaveBeenCalled();
    });

    it("stops replay early and preserves pending outbox order if network throws error", async () => {
      const mockRepo: ITaskRepository = {
        getTasks: vi.fn().mockResolvedValue([]),
        saveTasks: vi.fn().mockResolvedValue(undefined),
        createTask: vi.fn().mockRejectedValue(new Error("Network connection dropped")),
        updateTask: vi.fn(),
        getCustomLists: vi.fn().mockResolvedValue([]),
        saveCustomLists: vi.fn().mockResolvedValue(undefined),
        resetToFixtures: vi.fn().mockResolvedValue({ tasks: [], lists: [] }),
      };

      OfflineSyncService.enqueueMutation("user-A", {
        type: "create_task",
        entityId: "task-1",
        payload: { title: "Task 1" },
      });

      OfflineSyncService.enqueueMutation("user-A", {
        type: "update_task",
        entityId: "task-1",
        payload: { title: "Task 1 Updated" },
      });

      const res = await OfflineSyncService.reconcileOutbox("user-A", mockRepo);

      expect(res.failed).toBe(1);
      expect(res.successful).toBe(0);
      expect(mockRepo.updateTask).not.toHaveBeenCalled();

      // Mutations remain in outbox with incremented retryCount
      const pending = OfflineSyncService.getPendingMutations("user-A");
      expect(pending).toHaveLength(2);
      expect(pending[0].retryCount).toBe(1);
      expect(pending[0].lastError).toContain("Network connection dropped");
    });
  });

  describe("4. API Rate Limiting & Security Defenses", () => {
    it("permits requests within configured rate limits", () => {
      for (let i = 0; i < 5; i++) {
        const res = checkRateLimit("test-user-1", { limit: 5, windowMs: 60000 });
        expect(res.success).toBe(true);
        expect(res.remaining).toBe(4 - i);
      }
    });

    it("rejects requests exceeding rate limits with 429 semantics and reset window", () => {
      for (let i = 0; i < 5; i++) {
        checkRateLimit("test-user-1", { limit: 5, windowMs: 60000 });
      }

      // 6th request must be rejected
      const blocked = checkRateLimit("test-user-1", { limit: 5, windowMs: 60000 });
      expect(blocked.success).toBe(false);
      expect(blocked.remaining).toBe(0);
      expect(blocked.resetMs).toBeGreaterThan(0);
    });

    it("isolates rate limits by user/IP identifier", () => {
      for (let i = 0; i < 5; i++) {
        checkRateLimit("test-user-1", { limit: 5, windowMs: 60000 });
      }

      // User 1 is blocked
      expect(checkRateLimit("test-user-1", { limit: 5, windowMs: 60000 }).success).toBe(false);

      // User 2 is not affected
      expect(checkRateLimit("test-user-2", { limit: 5, windowMs: 60000 }).success).toBe(true);
    });
  });

  describe("5. Next.js Production Security Headers", () => {
    it("next.config.mjs exports CSP, X-Frame-Options, and Strict-Transport-Security", async () => {
      const configPath = path.resolve(process.cwd(), "next.config.mjs");
      expect(fs.existsSync(configPath)).toBe(true);

      const content = fs.readFileSync(configPath, "utf-8");
      expect(content).toContain("Content-Security-Policy");
      expect(content).toContain("X-Frame-Options");
      expect(content).toContain("DENY");
      expect(content).toContain("X-Content-Type-Options");
      expect(content).toContain("nosniff");
      expect(content).toContain("Referrer-Policy");
      expect(content).toContain("Strict-Transport-Security");
      expect(content).toContain("Permissions-Policy");
    });
  });
});
