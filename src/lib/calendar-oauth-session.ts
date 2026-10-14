import crypto from "node:crypto";

export const CALENDAR_OAUTH_COOKIE = "planora-calendar-oauth";
export const CALENDAR_OAUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/api/calendar",
  maxAge: 600,
};

/** Claims must come from Supabase auth.getClaims(), never unverified JWT decoding.
 * A refreshed token keeps its session_id; a new login creates a different one.
 */
export function bindCalendarOAuthSession(
  nonce: string | undefined,
  userId: string,
  verifiedClaims: Record<string, unknown> | undefined
): string {
  if (!nonce || !/^[a-f0-9]{64}$/.test(nonce) ||
      !verifiedClaims || verifiedClaims.sub !== userId ||
      typeof verifiedClaims.session_id !== "string" || !verifiedClaims.session_id) {
    throw new Error("Calendar authorization session is missing or expired. Connect again.");
  }
  return crypto.createHash("sha256").update(`${nonce}\0${verifiedClaims.session_id}`).digest("hex");
}
