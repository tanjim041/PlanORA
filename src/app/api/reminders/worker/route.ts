import { NextResponse } from "next/server";
import { ReminderService } from "@/services/reminders/reminder-service";

export async function POST(req: Request) {
  try {
    // Optional secret check for cron jobs if CRON_SECRET is configured
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const authHeader = req.headers.get("authorization");
      if (authHeader !== `Bearer ${cronSecret}`) {
        return NextResponse.json({ error: "Unauthorized worker invocation" }, { status: 401 });
      }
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
