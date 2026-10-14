import { NextResponse } from "next/server";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";
import { createPlanoraAdminClient } from "@/services/supabase/server";
import { ReminderService } from "@/services/reminders/reminder-service";
import { rowToTask } from "@/services/supabase/mappers";

export async function POST(req: Request) {
  try {
    const supabase = await createPlanoraServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { taskId } = body;

    if (!taskId) {
      return NextResponse.json({ error: "taskId is required" }, { status: 400 });
    }

    const admin = createPlanoraAdminClient();
    const { data: taskRow, error: taskError } = await admin
      .from("tasks")
      .select("*, subtasks(*)")
      .eq("id", taskId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (taskError || !taskRow) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    const domainTask = rowToTask(taskRow, taskRow.subtasks || []);
    const scheduledJob = await ReminderService.scheduleReminder(domainTask, user.id);

    return NextResponse.json({
      success: true,
      job: scheduledJob,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to schedule reminder";
    console.error("[/api/reminders/schedule] Error:", err);
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
