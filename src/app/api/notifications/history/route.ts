import { NextResponse } from "next/server";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";
import { createPlanoraAdminClient } from "@/services/supabase/server";

export async function GET() {
  try {
    const supabase = await createPlanoraServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ notifications: [] });
    }

    const admin = createPlanoraAdminClient();
    const { data: notifications, error } = await admin
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      throw new Error(error.message);
    }

    const formatted = (notifications || []).map((n) => ({
      id: n.id,
      title: n.title,
      message: n.message,
      timestamp: n.created_at,
      type: n.type || "reminder",
      read: n.read || false,
      taskId: n.task_id || undefined,
    }));

    return NextResponse.json({ notifications: formatted });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load notifications";
    console.error("[/api/notifications/history] GET error:", err);
    return NextResponse.json(
      { error: message, notifications: [] },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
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
    const { id, markAllRead } = body;

    const admin = createPlanoraAdminClient();

    if (markAllRead) {
      await admin
        .from("notifications")
        .update({ read: true })
        .eq("user_id", user.id);
    } else if (id) {
      await admin
        .from("notifications")
        .update({ read: true })
        .eq("id", id)
        .eq("user_id", user.id);
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update notification";
    console.error("[/api/notifications/history] PATCH error:", err);
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
