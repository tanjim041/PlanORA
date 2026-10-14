import { NextRequest, NextResponse } from "next/server";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";
import { googleCalendarService } from "@/services/calendar/google-calendar-service";
import { sanitizeRedirectPath } from "@/lib/auth-utils";
import { bindCalendarOAuthSession, CALENDAR_OAUTH_COOKIE, CALENDAR_OAUTH_COOKIE_OPTIONS } from "@/lib/calendar-oauth-session";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const finish = (url: URL) => {
    const response = NextResponse.redirect(url);
    response.cookies.set(CALENDAR_OAUTH_COOKIE, "", { ...CALENDAR_OAUTH_COOKIE_OPTIONS, maxAge: 0 });
    response.headers.set("Cache-Control", "no-store");
    return response;
  };
  const fallback = new URL("/settings", request.url);
  try {
    const supabase = await createPlanoraServerClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) {
      return finish(new URL("/login?error=Session+expired.+Please+sign+in+again.", request.url));
    }
    const { data: claims, error: claimsError } = await supabase.auth.getClaims();
    if (claimsError) throw new Error("Session verification failed.");
    const binding = bindCalendarOAuthSession(request.cookies.get(CALENDAR_OAUTH_COOKIE)?.value, user.id, claims?.claims);
    // Denial callbacks consume state too; every callback must prove possession
    // of the initiating browser/session before any token exchange.
    const { redirectPath } = await googleCalendarService.verifyAndConsumeOAuthState(searchParams.get("state") || "", user.id, binding);
    if (searchParams.has("error")) {
      fallback.searchParams.set("calendar_error", "Calendar access was not granted. You can connect again at any time.");
      return finish(fallback);
    }
    const code = searchParams.get("code");
    if (!code) throw new Error("Authorization code is missing.");
    await googleCalendarService.exchangeCodeAndSaveConnection(code, user.id);
    const success = new URL(sanitizeRedirectPath(redirectPath || "/settings"), request.url);
    success.searchParams.set("calendar_connected", "true");
    return finish(success);
  } catch {
    fallback.searchParams.set("calendar_error", "Calendar authorization failed or expired. Please connect again.");
    return finish(fallback);
  }
}
