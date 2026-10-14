import { createPlanoraBrowserClient } from "./client";
import { IAuthService } from "@/services/contracts/auth-service";
import { UserSession } from "@/domain/types";

export const DEMO_STORAGE_KEY = "planora_demo_session_active";

export const DEFAULT_DEMO_SESSION: UserSession = {
  isAuthenticated: true,
  userEmail: "elena.vance@planora.design",
  userName: "Elena Vance",
  userAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
  isDemo: true,
  userId: "demo-user-elena-vance",
};

export const UNAUTHENTICATED_SESSION: UserSession = {
  isAuthenticated: false,
  userEmail: "",
  userName: "",
  userAvatar: "",
  isDemo: false,
  userId: undefined,
};

export class SupabaseAuthService implements IAuthService {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private client: any;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(client?: any) {
    this.client = client || createPlanoraBrowserClient();
  }

  async getSession(): Promise<UserSession> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let user: any = null;

      if (this.client.auth?.getUser) {
        const { data: userData, error: userErr } = await this.client.auth.getUser();
        if (!userErr && userData?.user) {
          user = userData.user;
        }
      }

      if (!user && this.client.auth?.getSession) {
        const { data: sessionData, error: sessionErr } = await this.client.auth.getSession();
        if (!sessionErr && sessionData?.session?.user) {
          user = sessionData.session.user;
        }
      }

      if (user) {
        let fullName = user.user_metadata?.full_name || user.user_metadata?.name || "";
        let avatarUrl = user.user_metadata?.avatar_url || user.user_metadata?.picture || "";

        try {
          const { data: profile } = await this.client
            .from("profiles")
            .select("full_name, avatar_url")
            .eq("id", user.id)
            .maybeSingle();

          if (profile) {
            fullName = profile.full_name || fullName;
            avatarUrl = profile.avatar_url || avatarUrl;
          }
        } catch {
          // Fall back gracefully to user_metadata
        }

        return {
          isAuthenticated: true,
          userEmail: user.email || "",
          userName: fullName || (user.email ? user.email.split("@")[0] : "Planora User"),
          userAvatar: avatarUrl,
          isDemo: false,
          userId: user.id,
        };
      }
    } catch (err) {
      console.warn("[SupabaseAuthService] Failed retrieving session from Supabase:", err);
    }

    if (typeof window !== "undefined") {
      try {
        const storedDemo = localStorage.getItem(DEMO_STORAGE_KEY);
        if (storedDemo) {
          const parsed = JSON.parse(storedDemo);
          if (parsed && parsed.isDemo) {
            return parsed;
          }
        }
      } catch (err) {
        console.warn("[SupabaseAuthService] Failed reading demo session:", err);
      }
    }

    return UNAUTHENTICATED_SESSION;
  }

  async signInWithGoogle(customRedirect?: string): Promise<{ error?: string; url?: string }> {
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
      const targetRedirect = customRedirect || `${origin}/auth/callback?next=/my-day`;

      const { data, error } = await this.client.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: targetRedirect,
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
          // Prompt 8 strict requirement: Only request identity scopes. Calendar is separate.
          scopes: "openid email profile",
        },
      });

      if (error) {
        return { error: error.message };
      }

      // If user was in demo session, clear demo flag so real session takes precedence
      if (typeof window !== "undefined") {
        localStorage.removeItem(DEMO_STORAGE_KEY);
      }

      return { url: data?.url || undefined };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unexpected error during Google sign in";
      return { error: msg };
    }
  }

  async signInWithDemo(): Promise<UserSession> {
    const session: UserSession = {
      ...DEFAULT_DEMO_SESSION,
      isAuthenticated: true,
      isDemo: true,
    };

    if (typeof window !== "undefined") {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(session));
    }

    return session;
  }

  async signInWithGoogleDemo(): Promise<UserSession> {
    return this.signInWithDemo();
  }

  async signOut(): Promise<void> {
    const { error } = await this.client.auth.signOut();

    if (typeof window !== "undefined") {
      localStorage.removeItem(DEMO_STORAGE_KEY);
    }

    if (error) {
      console.error("[SupabaseAuthService] Error during auth.signOut:", error.message);
      throw error;
    }
  }

  async deleteAccount(): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        return { success: false, error: data.error || `HTTP ${res.status} error` };
      }

      await this.signOut();
      return { success: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to delete account";
      return { success: false, error: msg };
    }
  }

  /**
   * Non-blocking session listener. Does NOT perform re-entrant awaited network calls
   * inside the raw authStateChange callback to prevent SDK token refresh deadlocks.
   */
  onSessionChange(callback: (session: UserSession) => void): () => void {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: { subscription } } = this.client.auth.onAuthStateChange((_event: any, session: any) => {
      if (session?.user) {
        const fullName = session.user.user_metadata?.full_name || session.user.user_metadata?.name || "";
        const avatarUrl = session.user.user_metadata?.avatar_url || session.user.user_metadata?.picture || "";

        callback({
          isAuthenticated: true,
          userEmail: session.user.email || "",
          userName: fullName || (session.user.email ? session.user.email.split("@")[0] : "Planora User"),
          userAvatar: avatarUrl,
          isDemo: false,
          userId: session.user.id,
        });
      } else {
        // Unauthenticated or demo session check
        if (typeof window !== "undefined") {
          const storedDemo = localStorage.getItem(DEMO_STORAGE_KEY);
          if (storedDemo) {
            try {
              const parsed = JSON.parse(storedDemo);
              if (parsed && parsed.isDemo) {
                callback(parsed);
                return;
              }
            } catch {
              // ignore
            }
          }
        }
        callback(UNAUTHENTICATED_SESSION);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }
}

export const supabaseAuthService = new SupabaseAuthService();
