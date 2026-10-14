import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bindCalendarOAuthSession } from "@/lib/calendar-oauth-session";
import { decryptCredential, encryptCredential } from "@/lib/server-encryption";
import { GoogleCalendarService } from "@/services/calendar/google-calendar-service";
import { createPlanoraAdminClient } from "@/services/supabase/server";

vi.mock("@/services/supabase/server", () => ({ createPlanoraAdminClient: vi.fn() }));

const state = "a".repeat(64);
const binding = "b".repeat(64);
const strongSecret = "967b4a8fa7601b4bf8c3428ab7ef5d52df21a95328690d25f3c29c2ef082590a";

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("Calendar credential encryption fails closed", () => {
  it.each([undefined, "", " ".repeat(64), "short", "a".repeat(64), "not-hex-".repeat(8)])("rejects invalid configured secret %s", (secret) => {
    vi.stubEnv("CALENDAR_ENCRYPTION_SECRET", secret);
    vi.stubEnv("SUPABASE_SECRET_KEY", strongSecret);
    expect(() => encryptCredential("refresh-token")).toThrow();
    expect(() => decryptCredential("YWJj")).toThrow();
    expect(() => encryptCredential("")).toThrow();
  });

  it("encrypts independently with authenticated random IVs and rejects corruption", () => {
    vi.stubEnv("CALENDAR_ENCRYPTION_SECRET", strongSecret);
    const first = encryptCredential("sensitive-refresh-token");
    const second = encryptCredential("sensitive-refresh-token");
    expect(first).not.toBe(second);
    expect(decryptCredential(first)).toBe("sensitive-refresh-token");
    const damaged = Buffer.from(first, "base64");
    damaged[15] ^= 1;
    expect(() => decryptCredential(damaged.toString("base64"))).toThrow();
    expect(() => decryptCredential("bad base64")).toThrow();
    expect(() => decryptCredential("")).toThrow();
  });
});

describe("OAuth browser and authenticated session binding", () => {
  it("changes for another browser or another login session", () => {
    const claims = { sub: "user-one", session_id: "session-one" };
    const first = bindCalendarOAuthSession(state, "user-one", claims);
    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(first).toBe(bindCalendarOAuthSession(state, "user-one", claims));
    expect(first).not.toBe(bindCalendarOAuthSession(binding, "user-one", claims));
    expect(first).not.toBe(bindCalendarOAuthSession(state, "user-one", { ...claims, session_id: "session-two" }));
  });
  it("rejects missing cookies, unverified claims, absent session IDs and different users", () => {
    expect(() => bindCalendarOAuthSession(undefined, "user", { sub: "user", session_id: "one" })).toThrow();
    expect(() => bindCalendarOAuthSession(state, "user", undefined)).toThrow();
    expect(() => bindCalendarOAuthSession(state, "user", { sub: "user" })).toThrow();
    expect(() => bindCalendarOAuthSession(state, "user", { sub: "other", session_id: "one" })).toThrow();
  });
});

describe("Real OAuth service RPC contract (database concurrency tested separately)", () => {
  const rpc = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createPlanoraAdminClient).mockReturnValue({ rpc } as never);
    vi.stubEnv("GOOGLE_CLIENT_ID", "test-client");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "test-secret");
    vi.stubEnv("GOOGLE_CALENDAR_REDIRECT_URI", "https://planora.example/api/calendar/callback");
  });

  it("creates state with a hashed session binding through the database-clock RPC", async () => {
    rpc.mockResolvedValue({ error: null });
    const url = new URL(await new GoogleCalendarService().getAuthorizationUrl("user", "/settings", binding));
    expect(url.origin).toBe("https://accounts.google.com");
    expect(url.searchParams.get("state")).toMatch(/^[a-f0-9]{64}$/);
    expect(rpc).toHaveBeenCalledWith("create_calendar_oauth_state", {
      p_user_id: "user", p_state: url.searchParams.get("state"), p_redirect_path: "/settings",
      p_binding_hash: crypto.createHash("sha256").update(binding).digest("hex"),
    });
  });

  it("consumes using one RPC and pins callback navigation to safe settings", async () => {
    rpc.mockResolvedValue({ data: [{ redirect_path: "https://attacker.example/redirect" }], error: null });
    await expect(new GoogleCalendarService().verifyAndConsumeOAuthState(state, "user", binding)).resolves.toEqual({ redirectPath: "/settings" });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("consume_calendar_oauth_state", {
      p_user_id: "user", p_state: state,
      p_binding_hash: crypto.createHash("sha256").update(binding).digest("hex"),
    });
  });

  it.each([
    { data: [], error: null },
    { data: null, error: null },
    { data: [{ redirect_path: "/settings" }], error: { message: "write failed" } },
    { data: [{ redirect_path: "/one" }, { redirect_path: "/two" }], error: null },
  ])("rejects missing/replayed state and failed or ambiguous consumption", async (result) => {
    rpc.mockResolvedValue(result);
    await expect(new GoogleCalendarService().verifyAndConsumeOAuthState(state, "user", binding)).rejects.toThrow();
  });

  it("fails authorization when state persistence fails", async () => {
    rpc.mockResolvedValue({ error: { message: "database unavailable" } });
    await expect(new GoogleCalendarService().getAuthorizationUrl("user", "/settings", binding)).rejects.toThrow();
  });
  it("does not attempt RPC consumption without valid state and binding", async () => {
    const service = new GoogleCalendarService();
    await expect(service.verifyAndConsumeOAuthState("", "user", binding)).rejects.toThrow();
    await expect(service.verifyAndConsumeOAuthState(state, "user", "")).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
  });
});
