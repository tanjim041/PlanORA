import { NextRequest, NextResponse } from "next/server";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";
import { createPlanoraAdminClient } from "@/services/supabase/supabase-admin-client";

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

    const admin = createPlanoraAdminClient();
    const { data: updated, error: updateErr } = await admin
      .from("google_calendar_connections")
      .update({
        two_way_enabled: enabled,
        ...(enabled ? { next_sync_token: null } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id)
      .select("two_way_enabled")
      .single();

    if (updateErr) {
      throw updateErr;
    }

    return NextResponse.json({ success: true, twoWayEnabled: updated.two_way_enabled });
  } catch {
    return NextResponse.json({ error: "Failed to toggle two-way sync. Please try again." }, { status: 500 });
  }
}
