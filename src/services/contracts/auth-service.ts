import { UserSession } from "@/domain/types";

export interface IAuthService {
  getSession(): Promise<UserSession>;
  signInWithGoogle(redirectTo?: string): Promise<{ error?: string; url?: string }>;
  signInWithDemo(): Promise<UserSession>;
  signInWithGoogleDemo(): Promise<UserSession>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<{ success: boolean; error?: string }>;
  onSessionChange(callback: (session: UserSession) => void): () => void;
}
