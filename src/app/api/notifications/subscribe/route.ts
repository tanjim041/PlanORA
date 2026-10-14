import { NextResponse } from "next/server";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";
import { createPlanoraAdminClient } from "@/services/supabase/server";
import { WebPushService } from "@/services/notifications/web-push-service";
import { generateUUID } from "@/lib/uuid";

export async function GET() {
  try {
    const publicKey = WebPushService.getPublicKey();
    return NextResponse.json({ vapidPublicKey: publicKey });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to get VAPID key";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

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
    const { endpoint, keys, userAgent } = body;

    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return NextResponse.json(
        { error: "Invalid subscription payload. Must include endpoint, keys.p256dh, and keys.auth." },
        { status: 400 }
      );
    }

    const admin = createPlanoraAdminClient();

    // Check if subscription already exists for this endpoint
    const { data: existing } = await admin
      .from("push_subscriptions")
      .select("id")
      .eq("endpoint", endpoint)
      .maybeSingle();

    let subscriptionId = existing?.id;

    if (subscriptionId) {
      // Update existing subscription
      await admin
        .from("push_subscriptions")
        .update({
          user_id: user.id,
          p256dh: keys.p256dh,
          auth: keys.auth,
          user_agent: userAgent || null,
        })
        .eq("id", subscriptionId);
    } else {
      // Insert new subscription
      subscriptionId = generateUUID();
      const { error: insertError } = await admin.from("push_subscriptions").insert({
        id: subscriptionId,
        user_id: user.id,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        user_agent: userAgent || null,
      });

      if (insertError) {
        throw new Error(insertError.message);
      }
    }

    return NextResponse.json({ success: true, subscriptionId });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to register push subscription";
    console.error("[/api/notifications/subscribe] POST error:", err);
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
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
    const { endpoint } = body;

    if (!endpoint) {
      return NextResponse.json({ error: "Endpoint required" }, { status: 400 });
    }

    const admin = createPlanoraAdminClient();
    await admin
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", endpoint)
      .eq("user_id", user.id);

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete push subscription";
    console.error("[/api/notifications/subscribe] DELETE error:", err);
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
