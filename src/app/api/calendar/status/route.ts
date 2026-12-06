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
      return NextResponse.json({ isConnected: false, connection: null });
    }

    const connection = await googleCalendarService.getConnection(user.id);
    return NextResponse.json({
      isConnected: Boolean(connection && connection.status !== "disconnected"),
      connection: connection ? {
        id: connection.id, userId: connection.userId,
        calendarId: connection.calendarId, calendarName: connection.calendarName,
        calendarSelected: Boolean(connection.calendarSelected),
        status: connection.status, errorMessage: connection.errorMessage,
        lastSyncedAt: connection.lastSyncedAt, twoWayEnabled: connection.twoWayEnabled,
        createdAt: connection.createdAt, updatedAt: connection.updatedAt,
      } : null,
    });
  } catch {
    return NextResponse.json({ isConnected: false, connection: null, error: "Unable to fetch Calendar connection status." }, { status: 500 });
  }
}
