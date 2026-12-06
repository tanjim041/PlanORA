import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { ReminderService } from "@/services/reminders/reminder-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (!cronSecret || cronSecret.length < 32 || /\s/.test(cronSecret)) {
      return NextResponse.json({ error: "Reminder scheduler is not configured." }, { status: 503 });
    }
    const actual = Buffer.from(req.headers.get("authorization") ?? "");
    const expected = Buffer.from(`Bearer ${cronSecret}`);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      return NextResponse.json({ error: "Unauthorized worker invocation" }, { status: 401 });
    }

    const result = await ReminderService.processDueReminders();
    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      ...result,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to process reminder worker";
    console.error("[/api/reminders/worker] Error processing reminders:", err);
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  return POST(req);
}
