import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as initiate } from "@/app/api/calendar/auth/route";
import { GET as callback } from "@/app/api/calendar/callback/route";
import { GET as status } from "@/app/api/calendar/status/route";
import { POST as select } from "@/app/api/calendar/select/route";
import { POST as toggle } from "@/app/api/calendar/toggle-two-way/route";
import { POST as disconnect } from "@/app/api/calendar/disconnect/route";
import { googleCalendarService } from "@/services/calendar/google-calendar-service";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";
import { createPlanoraAdminClient } from "@/services/supabase/supabase-admin-client";
import { createPlanoraAdminClient as createLeaseAdminClient } from "@/services/supabase/server";
import { bindCalendarOAuthSession, CALENDAR_OAUTH_COOKIE } from "@/lib/calendar-oauth-session";

vi.mock("@/services/calendar/google-calendar-service", () => ({ googleCalendarService: {
  getAuthorizationUrl: vi.fn(), verifyAndConsumeOAuthState: vi.fn(), exchangeCodeAndSaveConnection: vi.fn(),
  getConnection: vi.fn(), listCalendars: vi.fn(), createDedicatedPlanoraCalendar: vi.fn(), disconnect: vi.fn(),
} }));
vi.mock("@/services/supabase/supabase-server-client", () => ({ createPlanoraServerClient: vi.fn() }));
vi.mock("@/services/supabase/supabase-admin-client", () => ({ createPlanoraAdminClient: vi.fn() }));
vi.mock("@/services/supabase/server", () => ({ createPlanoraAdminClient: vi.fn() }));

const user = "user-one";
const nonce = "a".repeat(64);
const claims = { sub: user, session_id: "session-one" };
const auth = { getUser: vi.fn(), getClaims: vi.fn() };
const rpc = vi.fn();
const dbChain = { from: vi.fn().mockReturnThis(), update: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), single: vi.fn() };
const callbackRequest = (query: string, cookie = true) => new NextRequest(`https://planora.example/api/calendar/callback?${query}`, {
  headers: cookie ? { cookie: `${CALENDAR_OAUTH_COOKIE}=${nonce}` } : {},
});
const post = (path: string, body: unknown, origin = "https://planora.example") => new NextRequest(`https://planora.example/api/calendar/${path}`, {
  method: "POST", headers: { "Content-Type": "application/json", origin }, body: JSON.stringify(body),
});

beforeEach(() => {
  vi.resetAllMocks();
  auth.getUser.mockResolvedValue({ data: { user: { id: user } }, error: null });
  auth.getClaims.mockResolvedValue({ data: { claims }, error: null });
  vi.mocked(createPlanoraServerClient).mockResolvedValue({ auth } as never);
  for (const method of [dbChain.from, dbChain.update, dbChain.eq, dbChain.select]) method.mockReturnValue(dbChain);
  dbChain.single.mockResolvedValue({ data: { two_way_enabled: true }, error: null });
  vi.mocked(createPlanoraAdminClient).mockReturnValue({ rpc, from: dbChain.from } as never);
  vi.mocked(createLeaseAdminClient).mockReturnValue({ rpc } as never);
  rpc.mockImplementation(async (name: string) => ({ data: name === "acquire_calendar_sync_lock" ? "lease-token" : true, error: null }));
  vi.mocked(googleCalendarService.getAuthorizationUrl).mockResolvedValue("https://accounts.google.com/o/oauth2/v2/auth?state=state");
  vi.mocked(googleCalendarService.verifyAndConsumeOAuthState).mockResolvedValue({ redirectPath: "/settings" });
});

describe("Actual OAuth HTTP handlers", () => {
  it("sets a short-lived HttpOnly same-site nonce and binds verified session claims", async () => {
    const response = await initiate(new NextRequest("https://planora.example/api/calendar/auth"));
    const cookie = response.cookies.get(CALENDAR_OAUTH_COOKIE);
    expect(cookie?.value).toMatch(/^[a-f0-9]{64}$/);
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
    expect(response.headers.get("set-cookie")).toContain("SameSite=lax");
    expect(response.headers.get("set-cookie")).toContain("Max-Age=600");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(googleCalendarService.getAuthorizationUrl).toHaveBeenCalledWith(user, "/settings", bindCalendarOAuthSession(cookie?.value, user, claims));
  });
  it("rejects absent browser nonce before state consumption or token exchange", async () => {
    const response = await callback(callbackRequest("code=code&state=state", false));
    expect(response.headers.get("location")).toContain("calendar_error=");
    expect(googleCalendarService.verifyAndConsumeOAuthState).not.toHaveBeenCalled();
    expect(googleCalendarService.exchangeCodeAndSaveConnection).not.toHaveBeenCalled();
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });
  it("consumes state before exchange, clears nonce and sanitizes redirect", async () => {
    vi.mocked(googleCalendarService.verifyAndConsumeOAuthState).mockResolvedValue({ redirectPath: "https://attacker.example/steal" });
    const response = await callback(callbackRequest("code=code&state=state"));
    expect(googleCalendarService.verifyAndConsumeOAuthState).toHaveBeenCalledWith("state", user, bindCalendarOAuthSession(nonce, user, claims));
    expect(googleCalendarService.exchangeCodeAndSaveConnection).toHaveBeenCalledWith("code", user);
    expect(vi.mocked(googleCalendarService.verifyAndConsumeOAuthState).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(googleCalendarService.exchangeCodeAndSaveConnection).mock.invocationCallOrder[0]);
    expect(new URL(response.headers.get("location")!).origin).toBe("https://planora.example");
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });
  it("never exchanges on failed atomic consumption or exposes provider/database error secrets", async () => {
    vi.mocked(googleCalendarService.verifyAndConsumeOAuthState).mockRejectedValue(new Error("credential-secret-must-not-leak"));
    const response = await callback(callbackRequest("code=code&state=state"));
    expect(googleCalendarService.exchangeCodeAndSaveConnection).not.toHaveBeenCalled();
    expect(response.headers.get("location")).not.toContain("credential-secret");
  });
  it("consumes valid denial callbacks without echoing attacker error descriptions", async () => {
    const response = await callback(callbackRequest("error=access_denied&error_description=secret-value&state=state"));
    expect(googleCalendarService.verifyAndConsumeOAuthState).toHaveBeenCalled();
    expect(googleCalendarService.exchangeCodeAndSaveConnection).not.toHaveBeenCalled();
    expect(response.headers.get("location")).not.toContain("secret-value");
  });
});

describe("Calendar API credential allowlists and mutation guards", () => {
  it("strips secrets and internal cursor fields even if the service returns extra properties", async () => {
    vi.mocked(googleCalendarService.getConnection).mockResolvedValue({ id: "conn", userId: user, status: "connected", calendarId: "primary", calendarName: "Primary", access_token: "secret", encrypted_refresh_token: "cipher", nextSyncToken: "cursor" } as never);
    const body = await (await status()).json();
    expect(body.connection.calendarId).toBe("primary");
    expect(JSON.stringify(body)).not.toMatch(/secret|cipher|cursor/);
  });
  it("selects only a verified writable calendar through the guarded transaction RPC", async () => {
    vi.mocked(googleCalendarService.listCalendars).mockResolvedValue([{ id: "primary-id", summary: "Actual Google Name", accessRole: "owner", primary: true }]);
    rpc.mockResolvedValue({ data: { id: "conn", calendar_id: "primary-id", calendar_name: "Actual Google Name", access_token: "secret" }, error: null });
    const response = await select(post("select", { calendarId: "primary", calendarName: "Spoofed name" }));
    expect(response.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("select_calendar_connection", { p_user_id: user, p_calendar_id: "primary-id", p_calendar_name: "Actual Google Name" });
    expect(JSON.stringify(await response.json())).not.toContain("secret");
  });
  it("does not report success if the transactional calendar selection fails", async () => {
    vi.mocked(googleCalendarService.listCalendars).mockResolvedValue([{ id: "new", summary: "New", accessRole: "writer" }]);
    rpc.mockResolvedValue({ error: { message: "existing links block selection" } });
    expect((await select(post("select", { calendarId: "new" }))).status).toBe(409);
  });
  it("rejects invalid toggles and cross-origin mutations", async () => {
    expect((await toggle(post("toggle-two-way", { enabled: "false" }))).status).toBe(400);
    expect((await select(post("select", {}, "https://attacker.example"))).status).toBe(403);
    expect((await disconnect(post("disconnect", {}, "https://attacker.example"))).status).toBe(403);
  });
  it("does not claim disconnect success when purge or cleanup failed", async () => {
    vi.mocked(googleCalendarService.disconnect).mockResolvedValue({ success: false });
    const response = await disconnect(post("disconnect", { purgeRemoteEvents: true }));
    expect(response.status).toBe(409);
    expect(JSON.stringify(await response.json())).not.toContain("credential secret");
    expect(rpc).toHaveBeenCalledWith("release_calendar_sync_lock", { p_user_id: user, p_lease_token: "lease-token" });
  });
  it("clears every incremental cursor under the worker lease when enabling two-way sync", async () => {
    const response = await toggle(post("toggle-two-way", { enabled: true }));
    expect(response.status).toBe(200);
    expect(dbChain.update).toHaveBeenCalledWith(expect.objectContaining({ two_way_enabled: true, next_sync_token: null, sync_page_token: null, sync_page_base_token: null }));
    expect(rpc).toHaveBeenCalledWith("acquire_calendar_sync_lock", { p_user_id: user, p_lease_seconds: 120 });
    expect(rpc).toHaveBeenCalledWith("release_calendar_sync_lock", { p_user_id: user, p_lease_token: "lease-token" });
  });
  it("does not disconnect or change settings while a worker owns the lease", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    expect((await disconnect(post("disconnect", {}))).status).toBe(500);
    expect(googleCalendarService.disconnect).not.toHaveBeenCalled();
    expect((await toggle(post("toggle-two-way", { enabled: true }))).status).toBe(500);
    expect(dbChain.update).not.toHaveBeenCalled();
  });
});
