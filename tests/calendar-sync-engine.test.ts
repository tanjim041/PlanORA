import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoogleCalendarService, type GoogleCalendarEventPayload } from "@/services/calendar/google-calendar-service";
import { calendarPayloadHash } from "@/services/calendar/calendar-sync-engine";
import { createPlanoraAdminClient } from "@/services/supabase/server";
import { encryptCredential } from "@/lib/server-encryption";
import { taskToRow } from "@/services/supabase/mappers";
import type { Task } from "@/domain/types";

vi.mock("@/services/supabase/server", () => ({ createPlanoraAdminClient: vi.fn() }));
type DbRow = Record<string, unknown>;
type Event = GoogleCalendarEventPayload & { etag?: string };
type Query = { table: string; operation: string; values?: DbRow; filters: Array<[string, unknown]>; columns?: string; singular: boolean };

/** Only the I/O boundary is fake. GoogleCalendarService, encryption, payload
 * construction, hashing, CalendarSyncEngine and all decision paths stay real. */
function fixture() {
  const service = new GoogleCalendarService();
  const task: Task = { id: "11111111-1111-4111-a111-111111111111", ownerId: "user-1", title: "Initial task",
    description: "Initial description", completed: false, priority: "high", listId: "list-1", isImportant: true,
    inMyDay: false, subtasks: [], dueDate: "2026-10-16", dueTime: "10:00", endDate: "2026-10-16", endTime: "11:00",
    durationMinutes: 60, timezone: "UTC", reminder: "none", createdAt: "2026-10-14T00:00:00Z", updatedAt: "2026-10-14T00:00:00Z" };
  const row = { ...taskToRow(task, "user-1"), timezone: "UTC", updated_at: task.updatedAt, subtasks: [] } as DbRow;
  const original = { ...service.buildGoogleEventPayload(task, "UTC"), etag: '"version-1"' };
  const link: DbRow = { id: "link-1", user_id: "user-1", task_id: task.id, source_task_id: task.id,
    calendar_id: "primary", google_event_id: original.id, etag: original.etag, sync_hash: calendarPayloadHash(original),
    base_payload: structuredClone(original), conflict_remote: null, deleted_remotely: false, status: "synced", updated_at: task.updatedAt };
  const state = {
    links: [] as DbRow[], task: row,
    connection: { id: "connection-1", user_id: "user-1", calendar_id: "primary", calendar_name: "Primary", status: "connected",
      calendar_selected: true, two_way_enabled: true, next_sync_token: "cursor-before", sync_page_token: null, sync_page_base_token: null } as DbRow,
    casResult: true, rpcError: false, readError: "", writeError: "",
  };
  const calls: Query[] = [];
  const rpc = vi.fn(async (name: string, _params: Record<string, unknown>) => {
    if (name !== "apply_calendar_remote") throw new Error(`Unexpected RPC ${name}`);
    return { data: state.casResult, error: state.rpcError ? { message: "database failure" } : null };
  });
  const from = vi.fn((table: string) => {
    const q: Query = { table, operation: "select", filters: [], singular: false };
    const matches = (row: DbRow) => q.filters.every(([key, value]) => row[key] === value || (value === null && row[key] == null));
    const resolve = () => {
      calls.push(structuredClone(q));
      if ((q.operation === "select" && state.readError === table) || (q.operation !== "select" && state.writeError === table)) {
        return { data: null, error: { message: "injected database failure" } };
      }
      let rows: DbRow[] = [];
      if (table === "google_calendar_connections") rows = [state.connection];
      if (table === "google_calendar_credentials") rows = [{ user_id: "user-1", encrypted_refresh_token: encryptCredential("fake-refresh"), access_token: "fake-access", token_expires_at: new Date(Date.now() + 3600000).toISOString() }];
      if (table === "google_calendar_event_links") rows = state.links;
      if (table === "tasks") rows = [state.task];
      if (table === "profiles") rows = [{ id: "user-1", timezone: "UTC" }];
      let selected = rows.filter(matches);
      if (q.operation === "upsert" && q.values) {
        const existing = rows.find(item => item.user_id === q.values!.user_id && item.task_id === q.values!.task_id);
        if (existing) { Object.assign(existing, structuredClone(q.values)); selected = [existing]; }
        else { const inserted = { id: `link-${rows.length + 1}`, ...structuredClone(q.values) }; rows.push(inserted); selected = [inserted]; }
      } else if (q.operation === "update") selected.forEach(item => Object.assign(item, structuredClone(q.values)));
      else if (q.operation === "delete") selected.forEach(item => rows.splice(rows.indexOf(item), 1));
      return { data: q.singular ? structuredClone(selected[0] ?? null) : structuredClone(selected), error: null };
    };
    const builder: Record<string, unknown> = {};
    builder.select = vi.fn((columns: string) => { q.columns = columns; return builder; });
    for (const method of ["eq", "is"]) builder[method] = vi.fn((key: string, value: unknown) => { q.filters.push([key, value]); return builder; });
    for (const method of ["order", "limit", "range"]) builder[method] = vi.fn(() => builder);
    for (const method of ["upsert", "update", "insert"]) builder[method] = vi.fn((values: DbRow) => { q.operation = method; q.values = structuredClone(values); return builder; });
    builder.delete = vi.fn(() => { q.operation = "delete"; return builder; });
    for (const method of ["single", "maybeSingle"]) builder[method] = vi.fn(async () => { q.singular = true; return resolve(); });
    builder.then = (yes: (result: unknown) => unknown, no?: (error: unknown) => unknown) => Promise.resolve(resolve()).then(yes, no);
    return builder;
  });
  vi.mocked(createPlanoraAdminClient).mockReturnValue({ from, rpc } as unknown as ReturnType<typeof createPlanoraAdminClient>);
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchMock);
  const respond = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
  const writes = (table: string) => calls.filter(q => q.table === table && q.operation !== "select");
  return { service, task, original, link, state, calls, rpc, fetchMock, respond, writes };
}

describe("Calendar sync engine behavior with real implementation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("GOOGLE_CLIENT_ID", "fixture-client");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "fixture-secret");
    vi.stubEnv("GOOGLE_CALENDAR_REDIRECT_URI", "https://planora.test/api/calendar/callback");
    vi.stubEnv("CALENDAR_ENCRYPTION_SECRET", "967b4a8fa7601b4bf8c3428ab7ef5d52df21a95328690d25f3c29c2ef082590a");
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("recovers an ambiguous create via deterministic POST 409 + GET without issuing PATCH", async () => {
    const f = fixture();
    f.fetchMock.mockResolvedValueOnce(f.respond({}, 409)).mockResolvedValueOnce(f.respond(f.original));
    const result = await f.service.syncTaskToGoogle(f.task, "user-1", "UTC");
    expect(result).toMatchObject({ success: true, googleEventId: f.original.id });
    expect(f.fetchMock.mock.calls.map(call => call[1]?.method || "GET")).toEqual(["POST", "GET"]);
    expect(JSON.parse(f.fetchMock.mock.calls[0][1]?.body as string).id).toBe(f.original.id);
    expect(f.state.links[0]).toMatchObject({ status: "synced", etag: f.original.etag });
  });

  it("preserves a remote edit discovered after POST 409 rather than overwriting it", async () => {
    const f = fixture();
    const remote = { ...f.original, summary: "Remote edit during lost response", etag: '"version-2"' };
    f.fetchMock.mockResolvedValueOnce(f.respond({}, 409)).mockResolvedValueOnce(f.respond(remote));
    expect(await f.service.syncTaskToGoogle(f.task, "user-1", "UTC")).toMatchObject({ success: false });
    expect(f.fetchMock.mock.calls.some(call => call[1]?.method === "PATCH")).toBe(false);
    expect(f.state.links[0].conflict_remote).toEqual(remote);
    expect(f.writes("tasks")).toHaveLength(0);
  });

  it("uses If-Match and retries HTTP 412 without replacing the saved baseline", async () => {
    const f = fixture();
    f.state.links = [f.link];
    f.fetchMock.mockResolvedValueOnce(f.respond(f.original)).mockResolvedValueOnce(f.respond({}, 412));
    const result = await f.service.syncTaskToGoogle({ ...f.task, title: "New local title" }, "user-1", "UTC");
    expect(result).toMatchObject({ success: false });
    expect(f.fetchMock.mock.calls[1][1]).toMatchObject({ method: "PATCH", headers: expect.objectContaining({ "If-Match": '"version-1"' }) });
    expect(f.state.links[0].base_payload).toEqual(f.original);
  });

  it("preserves both independently edited versions during inbound reconciliation", async () => {
    const f = fixture();
    f.state.links = [f.link];
    f.state.task.title = "Independent local title";
    const remote = { ...f.original, summary: "Independent remote title", etag: '"version-2"' };
    f.fetchMock.mockResolvedValue(f.respond({ items: [remote], nextSyncToken: "cursor-after" }));
    const result = await f.service.reconcileInboundFromGoogle("user-1");
    expect(result.updatedCount).toBe(0);
    expect(f.state.links[0].conflict_remote).toEqual(remote);
    expect(f.state.task.title).toBe("Independent local title");
    expect(f.rpc).not.toHaveBeenCalled();
    expect(f.writes("tasks")).toHaveLength(0);
  });

  it("imports remote end/duration/description via the atomic compare-and-set RPC only", async () => {
    const f = fixture();
    f.state.links = [f.link];
    const remote = { ...f.original, description: "Changed remotely", end: { dateTime: "2026-10-16T12:30:00Z", timeZone: "UTC" }, etag: '"version-2"' };
    f.fetchMock.mockResolvedValue(f.respond({ items: [remote], nextSyncToken: "cursor-after" }));
    const result = await f.service.reconcileInboundFromGoogle("user-1");
    expect(result).toMatchObject({ updatedCount: 1 });
    expect(result.error).toBeUndefined();
    expect(f.rpc).toHaveBeenCalledWith("apply_calendar_remote", expect.objectContaining({
      p_expected_updated_at: f.task.updatedAt, p_updates: expect.objectContaining({ description: "Changed remotely", end_time: "12:30", duration_minutes: 150 }), p_deleted: false,
    }));
    expect(f.writes("tasks")).toHaveLength(0);
  });

  it("does not advance the cursor when a concurrent edit rejects compare-and-set", async () => {
    const f = fixture();
    f.state.links = [f.link]; f.state.casResult = false;
    f.fetchMock.mockResolvedValue(f.respond({ items: [{ ...f.original, summary: "Remote title", etag: '"version-2"' }], nextSyncToken: "cursor-after" }));
    const result = await f.service.reconcileInboundFromGoogle("user-1");
    expect(result.error).toMatch(/conflict/i);
    expect(f.state.connection.next_sync_token).toBe("cursor-before");
    expect(f.writes("tasks")).toHaveLength(0);
  });

  it.each(["task read", "atomic RPC"])("does not acknowledge or advance on %s database failure", async (failure) => {
    const f = fixture();
    f.state.links = [f.link];
    if (failure === "task read") f.state.readError = "tasks";
    else f.state.rpcError = true;
    f.fetchMock.mockResolvedValue(f.respond({ items: [{ ...f.original, summary: "Remote title", etag: '"version-2"' }], nextSyncToken: "cursor-after" }));
    const result = await f.service.reconcileInboundFromGoogle("user-1");
    expect(result.error).toBeDefined();
    expect(result.updatedCount).toBe(0);
    expect(f.state.connection.next_sync_token).toBe("cursor-before");
    expect(f.writes("tasks")).toHaveLength(0);
  });

  it("retains the same syncToken on every incremental page and commits the final cursor", async () => {
    const f = fixture();
    f.fetchMock.mockResolvedValueOnce(f.respond({ items: [], nextPageToken: "page-two" }))
      .mockResolvedValueOnce(f.respond({ items: [], nextSyncToken: "cursor-after" }));
    const result = await f.service.reconcileInboundFromGoogle("user-1");
    expect(result.error).toBeUndefined();
    const requests = f.fetchMock.mock.calls.map(call => new URL(String(call[0])));
    expect(requests).toHaveLength(2);
    expect(requests.every(value => value.searchParams.get("syncToken") === "cursor-before")).toBe(true);
    expect(requests[1].searchParams.get("pageToken")).toBe("page-two");
    expect(f.state.connection.next_sync_token).toBe("cursor-after");
  });

  it("resumes a persisted page cursor with its original base sync token", async () => {
    const f = fixture();
    f.state.connection.sync_page_token = "saved-page";
    f.state.connection.sync_page_base_token = "saved-base";
    f.fetchMock.mockResolvedValueOnce(f.respond({ items: [], nextSyncToken: "cursor-after" }));
    const result = await f.service.reconcileInboundFromGoogle("user-1");
    expect(result.error).toBeUndefined();
    const requested = new URL(String(f.fetchMock.mock.calls[0][0]));
    expect(requested.searchParams.get("pageToken")).toBe("saved-page");
    expect(requested.searchParams.get("syncToken")).toBe("saved-base");
  });

  it("handles canceled events using stored links even when Google omits private properties", async () => {
    const f = fixture();
    f.state.links = [f.link];
    f.fetchMock.mockResolvedValue(f.respond({ items: [{ id: f.original.id, status: "cancelled" }], nextSyncToken: "cursor-after" }));
    const result = await f.service.reconcileInboundFromGoogle("user-1");
    expect(result).toMatchObject({ deletedCount: 1 });
    expect(f.rpc).toHaveBeenCalledWith("apply_calendar_remote", expect.objectContaining({ p_task_id: f.task.id, p_deleted: true }));
    expect(f.calls.some(q => q.table === "google_calendar_event_links" && q.operation === "delete")).toBe(false);
  });

  it("rejects remote DELETE HTTP 500 without clearing its durable link", async () => {
    const f = fixture(); f.state.links = [f.link];
    f.fetchMock.mockResolvedValue(f.respond({}, 500));
    await expect(f.service.deleteRemoteEventDirectly("primary", f.original.id!, "user-1")).rejects.toThrow(/500/);
    expect(f.writes("google_calendar_event_links")).toHaveLength(0);
    expect(f.state.links[0].deleted_remotely).toBe(false);
  });

  it("accepts already-deleted 404 and retains a tombstone for duplicate deletion retry", async () => {
    const f = fixture(); f.state.links = [f.link];
    f.fetchMock.mockResolvedValue(f.respond({}, 404));
    await f.service.deleteRemoteEventDirectly("primary", f.original.id!, "user-1");
    expect(f.state.links[0]).toMatchObject({ google_event_id: f.original.id, deleted_remotely: true });
    expect(f.calls.some(q => q.operation === "delete")).toBe(false);
  });

  it("gives an undone deleted task a distinct event generation and reuses it after retry", async () => {
    const f = fixture();
    f.state.links = [{ ...f.link, task_id: null, source_task_id: f.task.id, deleted_remotely: true }];
    const posted: Event[] = [];
    f.fetchMock.mockImplementation(async (_input, init) => {
      if (init?.method === "POST") {
        const payload = JSON.parse(init.body as string) as Event;
        posted.push(payload);
        return f.respond({ ...payload, etag: '"restored-version"' });
      }
      return f.respond({ ...posted[0], etag: '"restored-version"' });
    });
    const first = await f.service.syncTaskToGoogle(f.task, "user-1", "UTC");
    expect(first.success).toBe(true);
    expect(posted[0].id).not.toBe(f.original.id);
    const second = await f.service.syncTaskToGoogle(f.task, "user-1", "UTC");
    expect(second.success).toBe(true);
    expect(second.googleEventId).toBe(first.googleEventId);
    expect(posted).toHaveLength(1);
  });

  it("fails before remote creation if the event identity cannot be reserved durably", async () => {
    const f = fixture(); f.state.writeError = "google_calendar_event_links";
    const result = await f.service.syncTaskToGoogle(f.task, "user-1", "UTC");
    expect(result.success).toBe(false);
    expect(f.fetchMock).not.toHaveBeenCalled();
  });

  it("imports upcoming external Google Calendar events as Planora tasks and skips cancelled ones", async () => {
    const f = fixture();
    const futureDate = "2099-10-17";
    const futureEnd = "2099-10-18";
    f.fetchMock.mockResolvedValueOnce(f.respond({
      items: [
        { id: "foreign-event", summary: "Personal appointment", start: { date: futureDate }, end: { date: futureEnd } },
        { id: "cancelled-foreign", status: "cancelled", summary: "Old cancelled", start: { date: futureDate }, end: { date: futureEnd } },
      ],
      nextSyncToken: "cursor-after",
    }));
    expect(await f.service.reconcileInboundFromGoogle("user-1")).toMatchObject({ updatedCount: 1, deletedCount: 0 });
    expect(f.writes("tasks")).toHaveLength(1);
    expect(f.writes("google_calendar_event_links")).toHaveLength(1);
  });

  it("disconnects authorization while preserving event identities for safe reconnection", async () => {
    const f = fixture(); f.state.links = [f.link];
    expect(await f.service.disconnect("user-1", false)).toMatchObject({ success: true });
    expect(f.state.connection.status).toBe("disconnected");
    expect(f.state.links).toHaveLength(1);
    expect(f.writes("google_calendar_event_links")).toHaveLength(0);
    expect(f.calls).toContainEqual(expect.objectContaining({ table: "google_calendar_credentials", operation: "delete", filters: [["user_id", "user-1"]] }));
    expect(f.calls).toContainEqual(expect.objectContaining({ table: "google_calendar_oauth_states", operation: "delete" }));
    expect(f.fetchMock).not.toHaveBeenCalled();
  });

  it("does not claim a successful disconnect when private credential removal fails", async () => {
    const f = fixture(); f.state.writeError = "google_calendar_credentials";
    await expect(f.service.disconnect("user-1", false)).rejects.toThrow(/remove authorization/);
    expect(f.state.connection.status).toBe("disconnected");
  });
});
