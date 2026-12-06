import { NextRequest, NextResponse } from "next/server";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";
import { createPlanoraAdminClient } from "@/services/supabase/supabase-admin-client";
import { googleCalendarService } from "@/services/calendar/google-calendar-service";
import { withCalendarSyncLease } from "@/services/calendar/calendar-sync-lease";

export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET() {
  try {
    const { data: { user }, error } = await (await createPlanoraServerClient()).auth.getUser();
    if (error || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { data, error: readError } = await createPlanoraAdminClient().from("google_calendar_event_links")
      .select("id, conflict_remote, tasks(id, title, description, due_date, due_time, end_date, end_time, updated_at)")
      .eq("user_id", user.id).not("conflict_remote", "is", null).not("task_id", "is", null).order("created_at").limit(50);
    if (readError) throw new Error("Could not load conflicts.");
    return NextResponse.json({ conflicts: (data || []).map(row => ({
      id: row.id, local: Array.isArray(row.tasks) ? row.tasks[0] : row.tasks,
      remote: { title: row.conflict_remote.summary || "Deleted event", description: row.conflict_remote.description || "",
        start: row.conflict_remote.start, end: row.conflict_remote.end, deleted: row.conflict_remote.status === "cancelled",
        etag: row.conflict_remote.etag || null },
    })) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not load Calendar conflicts. Please retry." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  try {
    const { data: { user }, error } = await (await createPlanoraServerClient()).auth.getUser();
    if (error || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const body = await request.json().catch(() => null);
    if (!body || typeof body.linkId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.linkId) ||
      !["local", "remote"].includes(body.choice) || typeof body.updatedAt !== "string" ||
      !(body.etag === null || typeof body.etag === "string")) return NextResponse.json({ error: "Invalid conflict choice." }, { status: 400 });
    await withCalendarSyncLease(user.id, async () => {
      const connection = await googleCalendarService.getConnection(user.id);
      if (!connection || connection.status === "disconnected") throw new Error("Reconnect Calendar first.");
      await googleCalendarService.resolveConflict(user.id, body.linkId, body.choice, body.updatedAt, body.etag);
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Could not apply that choice. A version may have changed or Calendar may be busy. Refresh and try again." }, { status: 409 });
  }
}
