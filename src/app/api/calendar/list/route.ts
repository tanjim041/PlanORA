import { NextResponse } from "next/server";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";
import { googleCalendarService } from "@/services/calendar/google-calendar-service";

export async function GET() {
  try {
    const supabase = await createPlanoraServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const calendars = await googleCalendarService.listCalendars(user.id);
    return NextResponse.json({ calendars });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to list calendars";
    console.error("[/api/calendar/list] Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
