import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoogleCalendarService } from "@/services/calendar/google-calendar-service";
import { createPlanoraAdminClient } from "@/services/supabase/server";

vi.mock("@/services/supabase/server", () => ({ createPlanoraAdminClient: vi.fn() }));
const description = "Scheduled tasks and agenda items synchronized with Planora.";
const owned = { id: "dedicated-id", summary: "Planora Tasks", description, accessRole: "owner" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("Real dedicated-calendar selection method", () => {
  let service: GoogleCalendarService;
  let rows: Record<string, unknown[]>;
  const rpc = vi.fn();
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    rows = {};
    service = new GoogleCalendarService();
    vi.spyOn(service, "getValidAccessToken").mockResolvedValue("test-token");
    vi.stubGlobal("fetch", fetchMock);
    const from = vi.fn((table: string) => {
      const chain = {
        select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), neq: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(), gt: vi.fn().mockReturnThis(),
        limit: vi.fn(async () => ({ data: rows[table] || [], error: null })),
      };
      return chain;
    });
    rpc.mockResolvedValue({ data: { calendar_id: owned.id }, error: null });
    vi.mocked(createPlanoraAdminClient).mockReturnValue({ from, rpc } as never);
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it.each(["google_calendar_event_links", "google_calendar_sync_jobs", "google_calendar_sync_locks"])("blocks creation with retained state in %s", async (table) => {
    rows[table] = [{ id: "retained" }];
    await expect(service.createDedicatedPlanoraCalendar("user")).rejects.toThrow(/finish synchronization/i);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });
  it("recovers an owned, explicitly marked calendar without another create request", async () => {
    fetchMock.mockResolvedValueOnce(json({ items: [owned] }));
    await expect(service.createDedicatedPlanoraCalendar("user")).resolves.toEqual({ id: owned.id, name: "Planora Tasks" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("select_calendar_connection", { p_user_id: "user", p_calendar_id: owned.id, p_calendar_name: "Planora Tasks" });
  });
  it("recovers after Google created a calendar but the HTTP response was lost", async () => {
    fetchMock.mockResolvedValueOnce(json({ items: [] })).mockRejectedValueOnce(new Error("Connection reset")).mockResolvedValueOnce(json({ items: [owned] }));
    await expect(service.createDedicatedPlanoraCalendar("user")).resolves.toEqual({ id: owned.id, name: "Planora Tasks" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1);
  });
  it("does not silently select ambiguous dedicated calendars", async () => {
    fetchMock.mockResolvedValueOnce(json({ items: [owned, { ...owned, id: "second" }] }));
    await expect(service.createDedicatedPlanoraCalendar("user")).rejects.toThrow(/multiple/i);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("does not report success when the guarded selection transaction rejects a concurrent worker", async () => {
    fetchMock.mockResolvedValueOnce(json({ items: [owned] }));
    rpc.mockResolvedValue({ data: null, error: { message: "Worker is active" } });
    await expect(service.createDedicatedPlanoraCalendar("user")).rejects.toThrow();
  });
});
