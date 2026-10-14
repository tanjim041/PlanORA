import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/calendar/worker/route";
import { syncQueueService } from "@/services/calendar/sync-queue-service";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";

vi.mock("@/services/calendar/sync-queue-service", () => ({ syncQueueService: { processQueue: vi.fn() } }));
vi.mock("@/services/supabase/supabase-server-client", () => ({ createPlanoraServerClient: vi.fn() }));
const healthy = { processed: 1, succeeded: 1, failed: 0, skipped: 0, usersFailed: 0, inboundUpdatedCount: 0, inboundDeletedCount: 0 };
const secret = "test-cron-secret-with-at-least-thirty-two-characters";

describe("Calendar worker HTTP authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("CRON_SECRET", secret);
    vi.mocked(syncQueueService.processQueue).mockResolvedValue(healthy);
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each(["", "weak", " ".repeat(40)])("fails closed for invalid configured secret %j", async (value) => {
    vi.stubEnv("CRON_SECRET", value);
    const response = await GET(new Request("https://planora.test/api/calendar/worker"));
    expect(response.status).toBe(503);
    expect(syncQueueService.processQueue).not.toHaveBeenCalled();
  });

  it.each([undefined, "Bearer attacker", `Bearer ${"x".repeat(secret.length)}`])("rejects missing/incorrect scheduler authorization", async (authorization) => {
    const response = await GET(new Request("https://planora.test/api/calendar/worker", { headers: authorization ? { authorization } : {} }));
    expect(response.status).toBe(401);
    expect(syncQueueService.processQueue).not.toHaveBeenCalled();
  });

  it("processes scheduled work without constructing a browser/session client", async () => {
    const response = await GET(new Request("https://planora.test/api/calendar/worker", { headers: { authorization: `Bearer ${secret}` } }));
    expect(response.status).toBe(200);
    expect(syncQueueService.processQueue).toHaveBeenCalledWith();
    expect(createPlanoraServerClient).not.toHaveBeenCalled();
  });

  it("returns a monitoring-visible failure for unsuccessful scheduled work", async () => {
    vi.mocked(syncQueueService.processQueue).mockResolvedValue({ ...healthy, usersFailed: 1 });
    const response = await GET(new Request("https://planora.test/api/calendar/worker", { headers: { authorization: `Bearer ${secret}` } }));
    expect(response.status).toBe(503);
    expect((await response.json()).success).toBe(false);
  });

  it("does not expose raw database/provider error strings", async () => {
    vi.mocked(syncQueueService.processQueue).mockRejectedValue(new Error("sensitive provider diagnostic"));
    const response = await GET(new Request("https://planora.test/api/calendar/worker", { headers: { authorization: `Bearer ${secret}` } }));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("sensitive");
  });

  it("rejects cross-origin manual requests before reading the session", async () => {
    const response = await POST(new Request("https://planora.test/api/calendar/worker", { method: "POST", headers: { origin: "https://attacker.test" } }));
    expect(response.status).toBe(403);
    expect(createPlanoraServerClient).not.toHaveBeenCalled();
  });

  it("restricts manual work to the verified session owner", async () => {
    vi.mocked(createPlanoraServerClient).mockResolvedValue({ auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "verified-owner" } }, error: null }) } } as unknown as Awaited<ReturnType<typeof createPlanoraServerClient>>);
    const response = await POST(new Request("https://planora.test/api/calendar/worker", { method: "POST", body: JSON.stringify({ userId: "other-owner" }) }));
    expect(response.status).toBe(200);
    expect(syncQueueService.processQueue).toHaveBeenCalledWith("verified-owner");
  });
});
