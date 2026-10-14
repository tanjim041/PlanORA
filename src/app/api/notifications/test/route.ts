import { NextResponse } from "next/server";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";
import { createPlanoraAdminClient } from "@/services/supabase/server";
import { WebPushService } from "@/services/notifications/web-push-service";
import { generateUUID } from "@/lib/uuid";
import { checkRateLimit } from "@/lib/rate-limiter";

export async function POST() {
  try {
    const supabase = await createPlanoraServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = checkRateLimit(`notif-test:${user.id}`, { limit: 5, windowMs: 60000 });
    if (!rateLimit.success) {
      return NextResponse.json(
        { error: "Too many test notifications. Please wait a moment before trying again." },
        { status: 429 }
      );
    }

    const admin = createPlanoraAdminClient();

    // 1. Insert in-app test notification
    const notificationId = generateUUID();
    await admin.from("notifications").insert({
      id: notificationId,
      user_id: user.id,
      title: "Planora Test Notification",
      message: "Push and in-app notifications are successfully configured and active!",
      type: "reminder",
      read: false,
    });

    // 2. Fetch user's registered push subscriptions
    const { data: subscriptions } = await admin
      .from("push_subscriptions")
      .select("*")
      .eq("user_id", user.id);

    let pushCount = 0;
    const pushErrors: string[] = [];

    if (subscriptions && subscriptions.length > 0) {
      for (const sub of subscriptions) {
        const res = await WebPushService.sendNotification(
          {
            id: sub.id,
            userId: sub.user_id,
            endpoint: sub.endpoint,
            p256dh: sub.p256dh,
            auth: sub.auth,
            userAgent: sub.user_agent,
            createdAt: sub.created_at,
          },
          {
            title: "Planora Notification System Active",
            body: "Your browser is successfully paired to receive timely task reminders.",
            url: "/my-day",
          }
        );

        if (res.success) {
          pushCount++;
        } else if (res.error) {
          pushErrors.push(res.error);
        }
      }
    }

    return NextResponse.json({
      success: true,
      inAppSent: true,
      pushSubscriptionsCount: subscriptions?.length || 0,
      pushDeliveredCount: pushCount,
      errors: pushErrors.length > 0 ? pushErrors : undefined,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to trigger test notification";
    console.error("[/api/notifications/test] Error:", err);
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
