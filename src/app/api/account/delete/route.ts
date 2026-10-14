import { NextResponse } from "next/server";
import { createPlanoraServerClient, createPlanoraAdminClient } from "@/services/supabase/server";
import { checkRateLimit } from "@/lib/rate-limiter";

export async function POST(request: Request) {
  try {
    // 1. CSRF Protection: Verify request Origin against Host / Origin
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");

    if (origin && host) {
      try {
        const originUrl = new URL(origin);
        if (originUrl.host !== host) {
          return NextResponse.json(
            { error: "Forbidden: Cross-site request rejected." },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json(
          { error: "Forbidden: Invalid origin header." },
          { status: 403 }
        );
      }
    }

    // 2. Verify caller session server-side
    const supabase = await createPlanoraServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized: Active session required to delete account." },
        { status: 401 }
      );
    }

    const userId = user.id;

    // Rate Limiting: max 3 delete attempts per 15 minutes per user
    const rateLimit = checkRateLimit(`account-delete:${userId}`, { limit: 3, windowMs: 15 * 60 * 1000 });
    if (!rateLimit.success) {
      return NextResponse.json(
        { error: "Too many delete requests. Please try again later." },
        { status: 429 }
      );
    }

    // 3. Security: Check for recent authentication (within 24 hours)
    if (user.last_sign_in_at) {
      const lastSignInTime = new Date(user.last_sign_in_at).getTime();
      const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
      if (lastSignInTime < oneDayAgo) {
        return NextResponse.json(
          { 
            error: "Recent authentication required: Please sign out and sign in again before deleting your account for your security." 
          },
          { status: 403 }
        );
      }
    }

    // 4. Perform privileged cascade deletion server-side using Admin client
    const adminClient = createPlanoraAdminClient();

    // Defense in depth: Purge application data explicitly before deleting auth identity
    await adminClient.from("google_calendar_event_links").delete().eq("user_id", userId);
    await adminClient.from("google_calendar_sync_jobs").delete().eq("user_id", userId);
    await adminClient.from("google_calendar_connections").delete().eq("user_id", userId);
    await adminClient.from("user_preferences").delete().eq("user_id", userId);
    await adminClient.from("tasks").delete().eq("user_id", userId);
    await adminClient.from("task_lists").delete().eq("user_id", userId);
    await adminClient.from("profiles").delete().eq("id", userId);

    // 5. Delete auth identity from Supabase Auth
    const { error: deleteUserError } = await adminClient.auth.admin.deleteUser(userId);

    if (deleteUserError) {
      console.error("[AccountDelete] Failed deleting auth user identity:", deleteUserError.message);
      return NextResponse.json(
        { error: `Failed to remove user identity: ${deleteUserError.message}` },
        { status: 500 }
      );
    }

    // 6. Terminate active session and clear cookies
    await supabase.auth.signOut();

    return NextResponse.json({
      success: true,
      message: "Planora account and associated workspace data deleted successfully.",
    });
  } catch (err) {
    console.error("[AccountDelete] Unexpected error during account deletion:", err);
    const message = err instanceof Error ? err.message : "Unexpected server error during account deletion.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
