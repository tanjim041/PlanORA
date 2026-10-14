import { UserSession } from "@/domain/types";
import { IAuthService } from "../contracts/auth-service";

const AUTH_STORAGE_KEY = "planora_demo_session_v1";

const DEFAULT_DEMO_USER: UserSession = {
  isAuthenticated: true,
  userEmail: "elena.vance@planora.design",
  userName: "Elena Vance",
  userAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
  isDemo: true,
};

const UNAUTHENTICATED_SESSION: UserSession = {
  isAuthenticated: false,
  userEmail: "",
  userName: "",
  userAvatar: "",
  isDemo: true,
};

class MockAuthService implements IAuthService {
  private listeners: Set<(session: UserSession) => void> = new Set();

  async getSession(): Promise<UserSession> {
    if (typeof window === "undefined") {
      return DEFAULT_DEMO_USER;
    }

    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored) as UserSession;
      }
    } catch (e) {
      console.warn("Failed to load demo auth session:", e);
    }

    // Default to authenticated demo user so workspace opens directly
    return DEFAULT_DEMO_USER;
  }

  async signInWithGoogle(redirectTo?: string): Promise<{ error?: string; url?: string }> {
    // In mock mode without live OAuth, simulate sign-in
    await this.signInWithDemo();
    return { url: redirectTo || "/my-day" };
  }

  async signInWithDemo(): Promise<UserSession> {
    const session: UserSession = {
      ...DEFAULT_DEMO_USER,
      isAuthenticated: true,
      userId: "demo-user-elena-vance",
    };

    if (typeof window !== "undefined") {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
    }

    this.notify(session);
    return session;
  }

  async signInWithGoogleDemo(): Promise<UserSession> {
    return this.signInWithDemo();
  }

  async signOut(): Promise<void> {
    if (typeof window !== "undefined") {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(UNAUTHENTICATED_SESSION));
    }

    this.notify(UNAUTHENTICATED_SESSION);
  }

  async deleteAccount(): Promise<{ success: boolean; error?: string }> {
    if (typeof window !== "undefined") {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem("planora_tasks_v2");
      localStorage.removeItem("planora_lists_v2");
      localStorage.removeItem("planora_prefs_v1");
    }
    this.notify(UNAUTHENTICATED_SESSION);
    return { success: true };
  }

  onSessionChange(callback: (session: UserSession) => void): () => void {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  private notify(session: UserSession) {
    this.listeners.forEach((listener) => listener(session));
  }
}

export const mockAuthService = new MockAuthService();
