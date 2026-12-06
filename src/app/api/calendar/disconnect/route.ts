import { NextRequest, NextResponse } from "next/server";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";
import { googleCalendarService } from "@/services/calendar/google-calendar-service";
import { withCalendarSyncLease } from "@/services/calendar/calendar-sync-lease";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  try {
    const supabase = await createPlanoraServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || (body.purgeRemoteEvents !== undefined && typeof body.purgeRemoteEvents !== "boolean")) {
      return NextResponse.json({ error: "Invalid disconnect request." }, { status: 400 });
    }
    const { purgeRemoteEvents } = body;

    const result = await withCalendarSyncLease(user.id, () => googleCalendarService.disconnect(user.id, purgeRemoteEvents === true));
    if (!result.success) return NextResponse.json({ error: "Calendar disconnect did not finish. Retry before removing credentials." }, { status: 409 });

    return NextResponse.json({ success: true, message: "Google Calendar disconnected." });
  } catch {
    return NextResponse.json({ error: "Failed to disconnect Calendar. Please try again." }, { status: 500 });
  }
}
