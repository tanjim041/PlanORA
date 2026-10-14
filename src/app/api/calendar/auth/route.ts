import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";
import { googleCalendarService } from "@/services/calendar/google-calendar-service";
import { bindCalendarOAuthSession, CALENDAR_OAUTH_COOKIE, CALENDAR_OAUTH_COOKIE_OPTIONS } from "@/lib/calendar-oauth-session";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createPlanoraServerClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) {
      return NextResponse.redirect(new URL("/login?error=Please+sign+in+first", request.url));
    }
    const { data: claims, error: claimsError } = await supabase.auth.getClaims();
    if (claimsError) throw new Error("Session verification failed.");
    const nonce = crypto.randomBytes(32).toString("hex");
    const binding = bindCalendarOAuthSession(nonce, user.id, claims?.claims);
    const authUrl = await googleCalendarService.getAuthorizationUrl(user.id, "/settings", binding);
    const response = NextResponse.redirect(authUrl);
    response.cookies.set(CALENDAR_OAUTH_COOKIE, nonce, CALENDAR_OAUTH_COOKIE_OPTIONS);
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    // Provider/database errors may contain credentials; never echo them.
    const response = NextResponse.redirect(new URL("/settings?calendar_error=Unable+to+start+Calendar+authorization.+Please+try+again.", request.url));
    response.cookies.set(CALENDAR_OAUTH_COOKIE, "", { ...CALENDAR_OAUTH_COOKIE_OPTIONS, maxAge: 0 });
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
}
