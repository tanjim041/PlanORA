import webpush from "web-push";
import { PushSubscriptionRecord } from "@/domain/types";
import { createPlanoraAdminClient } from "@/services/supabase/server";

// Default standard VAPID subject
const VAPID_SUBJECT = "mailto:notifications@planora.app";

// For demo / test environments, generate a reproducible VAPID keypair if not configured in environment
let vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
let vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;

if (!vapidPublicKey || !vapidPrivateKey) {
  // Generate once per server lifetime for development / testing
  const generated = webpush.generateVAPIDKeys();
  vapidPublicKey = vapidPublicKey || generated.publicKey;
  vapidPrivateKey = vapidPrivateKey || generated.privateKey;
}

webpush.setVapidDetails(VAPID_SUBJECT, vapidPublicKey, vapidPrivateKey);

export interface PushNotificationPayload {
  title: string;
  body: string;
  url?: string;
  taskId?: string;
  icon?: string;
  badge?: string;
  tag?: string;
}

export class WebPushService {
  /**
   * Returns the public VAPID key needed by the browser to subscribe to push notifications.
   */
  static getPublicKey(): string {
    return vapidPublicKey!;
  }

  /**
   * Dispatches a push notification to a registered subscription.
   * Cleans up invalid or expired subscriptions (HTTP 410 Gone / 404).
   */
  static async sendNotification(
    subscription: PushSubscriptionRecord,
    payload: PushNotificationPayload
  ): Promise<{ success: boolean; statusCode?: number; error?: string }> {
    const pushSubscription = {
      endpoint: subscription.endpoint,
      keys: {
        p256dh: subscription.p256dh,
        auth: subscription.auth,
      },
    };

    const notificationString = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || "/my-day",
      taskId: payload.taskId,
      icon: payload.icon || "/icons/icon-192x192.png",
      badge: payload.badge || "/icons/icon-192x192.png",
      tag: payload.tag || `planora-task-${payload.taskId || Date.now()}`,
    });

    try {
      const response = await webpush.sendNotification(pushSubscription, notificationString, {
        TTL: 60 * 60 * 24, // 24 hours
        urgency: "high",
      });

      return { success: true, statusCode: response.statusCode };
    } catch (err: unknown) {
      const errObj = err as { statusCode?: number; message?: string };
      const statusCode = errObj?.statusCode || 500;
      const errorMsg = errObj?.message || "Failed to deliver push notification";

      // HTTP 404 or 410 means the subscription has expired or was revoked by the user
      if (statusCode === 404 || statusCode === 410) {
        console.warn(`[WebPushService] Subscription ${subscription.id} expired (${statusCode}). Pruning.`);
        await this.deleteSubscription(subscription.id);
      }

      return { success: false, statusCode, error: errorMsg };
    }
  }

  /**
   * Prunes an expired or revoked subscription from the database.
   */
  static async deleteSubscription(subscriptionId: string): Promise<void> {
    try {
      const admin = createPlanoraAdminClient();
      await admin.from("push_subscriptions").delete().eq("id", subscriptionId);
    } catch (err) {
      console.warn("[WebPushService] Failed to prune subscription:", err);
    }
  }
}
