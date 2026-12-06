import { NextRequest, NextResponse } from "next/server";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";
import { createPlanoraAdminClient } from "@/services/supabase/supabase-admin-client";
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
    if (!body || typeof body.enabled !== "boolean") {
      return NextResponse.json({ error: "enabled must be a boolean" }, { status: 400 });
    }
    const { enabled } = body;

    const updated = await withCalendarSyncLease(user.id, async () => {
      const { data, error: updateErr } = await createPlanoraAdminClient()
        .from("google_calendar_connections")
        .update({
          two_way_enabled: enabled,
          ...(enabled ? { next_sync_token: null, sync_page_token: null, sync_page_base_token: null } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id)
        .select("two_way_enabled")
        .single();
      if (updateErr || !data) throw new Error("Unable to save synchronization preference.");
      return data;
    });

    return NextResponse.json({ success: true, twoWayEnabled: updated.two_way_enabled });
  } catch {
    return NextResponse.json({ error: "Failed to toggle two-way sync. Please try again." }, { status: 500 });
  }
}
