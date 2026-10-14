import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { 
  SupabaseAuthService, 
  DEFAULT_DEMO_SESSION, 
  DEMO_STORAGE_KEY 
} from "@/services/supabase/supabase-auth-service";
import { sanitizeRedirectPath } from "@/lib/auth-utils";

// Mock next/server and server services
vi.mock("@/services/supabase/server", () => {
  return {
    createPlanoraServerClient: vi.fn(),
    createPlanoraAdminClient: vi.fn(),
  };
});

import { createPlanoraServerClient, createPlanoraAdminClient } from "@/services/supabase/server";
import { POST as deleteAccountHandler } from "@/app/api/account/delete/route";

describe("Google Authentication & Account Management", () => {
  let mockSupabase: any;
  let mockStorage: Record<string, string> = {};

  beforeEach(() => {
    mockStorage = {};
    vi.clearAllMocks();

    vi.stubGlobal("window", {
      location: { origin: "http://localhost:3000" },
    });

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

    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: {
            user: {
              id: "google-user-uuid-1234",
              email: "dr.turner@planora.app",
              user_metadata: {
                full_name: "Dr. Alex Turner",
                avatar_url: "https://example.com/avatar.jpg",
              },
            },
          },
          error: null,
        }),
        signInWithOAuth: vi.fn().mockResolvedValue({
          data: { url: "https://accounts.google.com/o/oauth2/v2/auth?mock=true" },
          error: null,
        }),
        signOut: vi.fn().mockResolvedValue({ error: null }),
        onAuthStateChange: vi.fn().mockReturnValue({
          data: { subscription: { unsubscribe: vi.fn() } },
        }),
      },
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({
              data: {
                full_name: "Dr. Alex Turner",
                avatar_url: "https://example.com/avatar.jpg",
              },
            }),
          }),
        }),
      }),
    };
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("Google OAuth Scope & Security Controls", () => {
    it("requests identity scopes strictly and excludes Google Calendar API scopes", async () => {
      const authService = new SupabaseAuthService(mockSupabase);
      const res = await authService.signInWithGoogle("http://localhost:3000/auth/callback");

      expect(res.error).toBeUndefined();
      expect(mockSupabase.auth.signInWithOAuth).toHaveBeenCalledTimes(1);

      const callArgs = mockSupabase.auth.signInWithOAuth.mock.calls[0][0];
      expect(callArgs.provider).toBe("google");
      expect(callArgs.options.scopes).toBe("openid email profile");
      // Strict restriction: No Calendar scopes in primary login
      expect(callArgs.options.scopes).not.toContain("calendar");
      expect(callArgs.options.queryParams.access_type).toBe("offline");
      expect(callArgs.options.queryParams.prompt).toBe("consent");
    });

    it("clears demo session flag when initiating real Google OAuth", async () => {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(DEFAULT_DEMO_SESSION));
      const authService = new SupabaseAuthService(mockSupabase);

      await authService.signInWithGoogle();

      expect(localStorage.getItem(DEMO_STORAGE_KEY)).toBeNull();
    });

    it("returns an error object gracefully when Supabase OAuth fails", async () => {
      mockSupabase.auth.signInWithOAuth.mockResolvedValueOnce({
        data: null,
        error: { message: "OAuth provider disabled in Supabase dashboard" },
      });

      const authService = new SupabaseAuthService(mockSupabase);
      const res = await authService.signInWithGoogle();

      expect(res.error).toBe("OAuth provider disabled in Supabase dashboard");
    });
  });

  describe("Session Restoration & Multi-Identity Management", () => {
    it("resolves authenticated live Supabase session with isDemo = false", async () => {
      const authService = new SupabaseAuthService(mockSupabase);
      const session = await authService.getSession();

      expect(session.isAuthenticated).toBe(true);
      expect(session.isDemo).toBe(false);
      expect(session.userId).toBe("google-user-uuid-1234");
      expect(session.userEmail).toBe("dr.turner@planora.app");
      expect(session.userName).toBe("Dr. Alex Turner");
      expect(session.userAvatar).toBe("https://example.com/avatar.jpg");
    });

    it("falls back to isolated demo session when unauthenticated in Supabase", async () => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({
        data: { user: null },
        error: { message: "Auth session missing" },
      });

      const authService = new SupabaseAuthService(mockSupabase);
      await authService.signInWithDemo();

      const session = await authService.getSession();
      expect(session.isAuthenticated).toBe(true);
      expect(session.isDemo).toBe(true);
      expect(session.userName).toBe("Elena Vance");
    });

    it("signs out cleanly from both Supabase Auth and demo storage", async () => {
      const authService = new SupabaseAuthService(mockSupabase);
      await authService.signInWithDemo();
      expect(localStorage.getItem(DEMO_STORAGE_KEY)).not.toBeNull();

      await authService.signOut();

      expect(mockSupabase.auth.signOut).toHaveBeenCalled();
      expect(localStorage.getItem(DEMO_STORAGE_KEY)).toBeNull();
    });
  });

  describe("Auth Callback: Open Redirect Sanitization & Cancellation", () => {
    it("sanitizes malicious open redirect attempts", () => {
      expect(sanitizeRedirectPath("//evil.com")).toBe("/my-day");
      expect(sanitizeRedirectPath("https://attacker.com/steal")).toBe("/my-day");
      expect(sanitizeRedirectPath("javascript:alert(1)")).toBe("/my-day");
      expect(sanitizeRedirectPath("\\\\windows-share\\path")).toBe("/my-day");
      expect(sanitizeRedirectPath(null)).toBe("/my-day");
      expect(sanitizeRedirectPath("")).toBe("/my-day");
    });

    it("permits safe internal relative paths", () => {
      expect(sanitizeRedirectPath("/my-day")).toBe("/my-day");
      expect(sanitizeRedirectPath("/calendar")).toBe("/calendar");
      expect(sanitizeRedirectPath("/tasks/inbox")).toBe("/tasks/inbox");
      expect(sanitizeRedirectPath("/settings")).toBe("/settings");
    });
  });

  describe("Planora Account Deletion Endpoint Security & Scope", () => {
    it("rejects unauthenticated requests with 401 Unauthorized", async () => {
      vi.mocked(createPlanoraServerClient).mockResolvedValueOnce({
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: null },
            error: { message: "No session cookies found" },
          }),
        },
      } as any);

      const req = new Request("http://localhost:3000/api/account/delete", {
        method: "POST",
      });

      const response = await deleteAccountHandler(req);
      const json = await response.json();

      expect(response.status).toBe(401);
      expect(json.error).toMatch(/Unauthorized/i);
    });

    it("executes cascading data purge and auth identity removal for authenticated caller", async () => {
      const mockServerClient = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: {
              user: { id: "user-to-delete-456", email: "delete.me@planora.app" },
            },
            error: null,
          }),
          signOut: vi.fn().mockResolvedValue({ error: null }),
        },
      };

      const mockDeleteUser = vi.fn().mockResolvedValue({ data: {}, error: null });
      const mockEq = vi.fn().mockResolvedValue({ data: null, error: null });
      const mockDelete = vi.fn().mockReturnValue({ eq: mockEq });
      const mockFrom = vi.fn().mockReturnValue({ delete: mockDelete });

      const mockAdminClient = {
        from: mockFrom,
        auth: {
          admin: {
            deleteUser: mockDeleteUser,
          },
        },
      };

      vi.mocked(createPlanoraServerClient).mockResolvedValueOnce(mockServerClient as any);
      vi.mocked(createPlanoraAdminClient).mockReturnValueOnce(mockAdminClient as any);

      const req = new Request("http://localhost:3000/api/account/delete", {
        method: "POST",
      });

      const response = await deleteAccountHandler(req);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.success).toBe(true);

      // Verify explicit deletion from user tables
      expect(mockFrom).toHaveBeenCalledWith("user_preferences");
      expect(mockFrom).toHaveBeenCalledWith("tasks");
      expect(mockFrom).toHaveBeenCalledWith("task_lists");
      expect(mockFrom).toHaveBeenCalledWith("profiles");

      // Verify auth identity removal via admin
      expect(mockDeleteUser).toHaveBeenCalledWith("user-to-delete-456");
      expect(mockServerClient.auth.signOut).toHaveBeenCalled();
    });
  });
});
