import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/calendar/sync/route";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";
import { createPlanoraAdminClient } from "@/services/supabase/supabase-admin-client";
import { googleCalendarService } from "@/services/calendar/google-calendar-service";
import { syncQueueService } from "@/services/calendar/sync-queue-service";

vi.mock("@/services/supabase/supabase-server-client", () => ({ createPlanoraServerClient: vi.fn() }));
vi.mock("@/services/supabase/supabase-admin-client", () => ({ createPlanoraAdminClient: vi.fn() }));
vi.mock("@/services/calendar/google-calendar-service", () => ({ googleCalendarService: { getConnection: vi.fn(), syncTaskToGoogle: vi.fn(), reconcileInboundFromGoogle: vi.fn() } }));
vi.mock("@/services/calendar/sync-queue-service", () => ({ syncQueueService: { processQueue: vi.fn() } }));

const healthy = { processed: 1, succeeded: 1, failed: 0, skipped: 0, usersFailed: 0, inboundUpdatedCount: 0, inboundDeletedCount: 0 };
const request = (origin = "https://planora.test") => new NextRequest("https://planora.test/api/calendar/sync", { method: "POST", headers: { origin }, body: JSON.stringify({ userId: "forged-other-owner" }) });

describe("Manual Calendar sync delegates to durable queue", () => {
  const getUser = vi.fn();
  let admin: { from: ReturnType<typeof vi.fn>; select: ReturnType<typeof vi.fn>; eq: ReturnType<typeof vi.fn>; order: ReturnType<typeof vi.fn>; range: ReturnType<typeof vi.fn>; insert: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    vi.clearAllMocks();
    getUser.mockResolvedValue({ data: { user: { id: "verified-owner" } }, error: null });
    vi.mocked(createPlanoraServerClient).mockResolvedValue({ auth: { getUser } } as unknown as Awaited<ReturnType<typeof createPlanoraServerClient>>);
    vi.mocked(googleCalendarService.getConnection).mockResolvedValue({ id: "connection", userId: "verified-owner", calendarId: "primary", calendarName: "Primary", status: "connected", twoWayEnabled: true });
    vi.mocked(syncQueueService.processQueue).mockResolvedValue(healthy);
    admin = { from: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), range: vi.fn().mockResolvedValue({ data: [{ id: "task-1" }], error: null }), insert: vi.fn().mockResolvedValue({ error: null }) };
    vi.mocked(createPlanoraAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createPlanoraAdminClient>);
  });

  it("rejects cross-origin execution before authentication/database access", async () => {
    const response = await POST(request("https://attacker.test"));
    expect(response.status).toBe(403);
    expect(getUser).not.toHaveBeenCalled();
    expect(createPlanoraAdminClient).not.toHaveBeenCalled();
  });

  it("requires a verified authenticated user", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: { message: "unauthorized" } });
    expect((await POST(request())).status).toBe(401);
    expect(syncQueueService.processQueue).not.toHaveBeenCalled();
  });

  it("requires an active Calendar connection before queueing work", async () => {
    vi.mocked(googleCalendarService.getConnection).mockResolvedValue(null);
    expect((await POST(request())).status).toBe(409);
    expect(admin.insert).not.toHaveBeenCalled();
  });

  it("persists owner-scoped intent before invoking the same leased worker used by cron", async () => {
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ success: true, queuedCount: 1, syncedCount: 1 });
    expect(admin.eq).toHaveBeenCalledWith("user_id", "verified-owner");
    expect(admin.insert).toHaveBeenCalledWith([{ user_id: "verified-owner", task_id: "task-1", action: "update", payload: { taskId: "task-1" }, status: "pending" }]);
    expect(syncQueueService.processQueue).toHaveBeenCalledWith("verified-owner");
    expect(admin.insert.mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(syncQueueService.processQueue).mock.invocationCallOrder[0]);
    expect(googleCalendarService.syncTaskToGoogle).not.toHaveBeenCalled();
    expect(googleCalendarService.reconcileInboundFromGoogle).not.toHaveBeenCalled();
  });

  it("paginates large task collections rather than silently stopping at API row limits", async () => {
    admin.range.mockResolvedValueOnce({ data: Array.from({ length: 500 }, (_, index) => ({ id: `task-${index}` })), error: null })
      .mockResolvedValueOnce({ data: [{ id: "task-501" }], error: null });
    const response = await POST(request());
    expect((await response.json()).queuedCount).toBe(501);
    expect(admin.range).toHaveBeenNthCalledWith(1, 0, 499);
    expect(admin.range).toHaveBeenNthCalledWith(2, 500, 999);
    expect(admin.insert).toHaveBeenCalledTimes(2);
  });

  it("does not begin remote work after an enqueue failure", async () => {
    admin.insert.mockResolvedValue({ error: { message: "database unavailable" } });
    expect((await POST(request())).status).toBe(503);
    expect(syncQueueService.processQueue).not.toHaveBeenCalled();
  });

  it("reports partial worker failure honestly", async () => {
    vi.mocked(syncQueueService.processQueue).mockResolvedValue({ ...healthy, succeeded: 0, failed: 1 });
    const response = await POST(request());
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ success: false, failed: 1 });
  });
});
