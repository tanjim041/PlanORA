import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createPlanoraServerClient } from "@/services/supabase/supabase-server-client";
import { syncQueueService } from "@/services/calendar/sync-queue-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Scheduled invocation is independent of browser sessions and fails closed. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32 || /\s/.test(secret)) {
    return NextResponse.json({ error: "Calendar scheduler is not configured." }, { status: 503 });
  }
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await syncQueueService.processQueue();
    const success = result.failed === 0 && result.usersFailed === 0;
    return NextResponse.json({ success, ...result }, { status: success ? 200 : 503 });
  } catch {
    return NextResponse.json({ error: "Calendar worker failed. Queued changes remain available for retry." }, { status: 503 });
  }
}

/** Optional latency shortcut, always restricted to the authenticated owner. */
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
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

    const result = await syncQueueService.processQueue(user.id);
    return NextResponse.json({ success: result.failed === 0 && result.usersFailed === 0, ...result });
  } catch {
    return NextResponse.json({ error: "Calendar worker failed. Queued changes remain available for retry." }, { status: 503 });
  }
}
