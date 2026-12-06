import { NextRequest, NextResponse } from "next/server";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";
import { createPlanoraAdminClient } from "@/services/supabase/supabase-admin-client";
import { googleCalendarService } from "@/services/calendar/google-calendar-service";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  try {
    const supabase = await createPlanoraServerClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        (body.createDedicated !== undefined && typeof body.createDedicated !== "boolean")) {
      return NextResponse.json({ error: "Invalid calendar selection." }, { status: 400 });
    }
    if (body.createDedicated === true) {
      const created = await googleCalendarService.createDedicatedPlanoraCalendar(user.id);
      return NextResponse.json({ success: true, calendar: created });
    }
    if (typeof body.calendarId !== "string" || !body.calendarId.trim()) {
      return NextResponse.json({ error: "calendarId is required" }, { status: 400 });
    }
    // Google is authoritative for writable IDs and names, including the primary alias.
    const calendars = await googleCalendarService.listCalendars(user.id);
    const selected = calendars.find((calendar) => calendar.id === body.calendarId || (body.calendarId === "primary" && calendar.primary));
    if (!selected) {
      return NextResponse.json({ error: "Selected calendar is not writable by your account." }, { status: 400 });
    }
    const admin = createPlanoraAdminClient();
    const { data, error: selectionError } = await admin.rpc("select_calendar_connection", {
      p_user_id: user.id,
      p_calendar_id: selected.id,
      p_calendar_name: selected.summary,
    });
    if (selectionError || !data) {
      return NextResponse.json({ error: "Calendar selection could not be saved. Finish synchronization and resolve existing links before switching calendars." }, { status: 409 });
    }
    // Explicit output mapping also protects against future RPC schema expansion.
    return NextResponse.json({ success: true, connection: {
      id: data.id, user_id: user.id, calendar_id: data.calendar_id,
      calendar_name: data.calendar_name, status: data.status,
      calendarSelected: Boolean(data.calendar_selected),
      last_synced_at: data.last_synced_at, two_way_enabled: data.two_way_enabled,
      created_at: data.created_at, updated_at: data.updated_at,
    } });
  } catch {
    return NextResponse.json({ error: "Unable to select calendar. Retry after checking your Calendar connection." }, { status: 500 });
  }
}
