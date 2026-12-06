import { createPlanoraAdminClient } from "@/services/supabase/server";

/** Serialize account-level Calendar operations with scheduled and manual workers. */
export async function withCalendarSyncLease<T>(userId: string, action: (leaseToken: string) => Promise<T>): Promise<T> {
  const admin = createPlanoraAdminClient();
  const { data: token, error } = await admin.rpc("acquire_calendar_sync_lock", {
    p_user_id: userId, p_lease_seconds: 120,
  });
  if (error || typeof token !== "string" || !token) throw new Error("Calendar is busy. Please retry shortly.");
  try { return await action(token); }
  finally {
    const { data: released, error: releaseError } = await admin.rpc("release_calendar_sync_lock", { p_user_id: userId, p_lease_token: token });
    if (releaseError || released !== true) throw new Error("Calendar operation lost its synchronization lease. Please refresh its status.");
  }
}
