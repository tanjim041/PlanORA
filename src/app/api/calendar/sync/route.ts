import { NextRequest, NextResponse } from "next/server";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";
import { createPlanoraAdminClient } from "@/services/supabase/supabase-admin-client";
import { googleCalendarService } from "@/services/calendar/google-calendar-service";
import { syncQueueService } from "@/services/calendar/sync-queue-service";

export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get("origin");
    if (origin && origin !== request.nextUrl.origin) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
    const supabase = await createPlanoraServerClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const connection = await googleCalendarService.getConnection(user.id);
    if (!connection || connection.status === "disconnected") return NextResponse.json({ error: "Connect Google Calendar first." }, { status: 409 });
    const admin = createPlanoraAdminClient();
    let offset = 0;
    while (true) {
      const { data, error: readError } = await admin.from("tasks").select("id").eq("user_id", user.id).order("id").range(offset, offset + 499);
      if (readError) throw new Error("Could not read tasks for synchronization.");
      if (!data?.length) break;
      const { error: enqueueError } = await admin.from("google_calendar_sync_jobs").insert(data.map(task => ({
        user_id: user.id, task_id: task.id, action: "update", payload: { taskId: task.id }, status: "pending",
      })));
      if (enqueueError) throw new Error("Could not queue synchronization.");
      offset += data.length;
      if (data.length < 500) break;
    }
    const result = await syncQueueService.processQueue(user.id);
    const success = result.failed === 0 && result.usersFailed === 0;
    return NextResponse.json({ success, queuedCount: offset, syncedCount: result.succeeded, ...result,
      ...(success ? {} : { error: "Some Calendar changes need attention. Review conflicts in Settings." }),
    }, { status: success ? 200 : 409 });
  } catch {
    return NextResponse.json({ success: false, error: "Calendar synchronization was deferred. Check the connection and retry." }, { status: 503 });
  }
}
