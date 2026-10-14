import crypto from "crypto";
import { addDays, format, parseISO } from "date-fns";
import type { Task, PriorityLevel } from "@/domain/types";
import type { GoogleCalendarService, GoogleCalendarEventPayload } from "./google-calendar-service";
import { createPlanoraAdminClient } from "@/services/supabase/server";
import { rowToTask } from "@/services/supabase/mappers";

type Event = GoogleCalendarEventPayload & { etag?: string };
interface Link {
  id: string; user_id: string; task_id: string | null; calendar_id: string; google_event_id: string;
  etag: string | null; sync_hash: string | null; base_payload: Event | null;
  conflict_remote: Event | null; deleted_remotely: boolean; status: string;
}
const CONFLICT = "Calendar conflict: both versions were preserved. Review the conflict in Settings.";
export const digest = (value: string) => crypto.createHash("sha256").update(value).digest("hex");
export function checkCalendarDb(error: unknown, operation: string): void {
  if (error) throw new Error(`Calendar database operation failed: ${operation}.`);
}
export function calendarFetch(url: string, init: RequestInit = {}): Promise<Response> {
  return fetch(url, { ...init, signal: AbortSignal.timeout(10_000), cache: "no-store" });
}
const url = (calendar: string, event?: string) => `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar)}/events${event ? `/${encodeURIComponent(event)}` : ""}`;
function wallTime(value: { dateTime?: string; timeZone?: string }, zone: string): string {
  if (!value.dateTime) throw new Error("Google event is missing a date/time.");
  if (!/(Z|[+-]\d\d:\d\d)$/.test(value.dateTime)) return value.dateTime.slice(0, 16);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: value.timeZone || zone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(value.dateTime));
  const p = (name: string) => parts.find(x => x.type === name)?.value;
  return `${p("year")}-${p("month")}-${p("day")}T${p("hour")}:${p("minute")}`;
}
/** Hash every owned field; Google's timezone offsets/seconds must not create loops. */
export function calendarPayloadHash(event: Event, fallbackTimezone = "UTC"): string {
  if (event.status === "cancelled") return digest("cancelled");
  const timezone = event.start?.timeZone || fallbackTimezone;
  const date = (v: Event["start"]) => v.date ? { date: v.date } : { dateTime: wallTime(v, timezone), timeZone: v.timeZone || timezone };
  return digest(JSON.stringify({ summary: event.summary || "", description: event.description || "", colorId: event.colorId || "",
    start: date(event.start), end: date(event.end), reminders: event.reminders || null }));
}

/** All callers performing writes hold the per-user database lease. */
export class CalendarSyncEngine {
  constructor(private service: GoogleCalendarService) {}
  private async link(user: string, task: string): Promise<Link | null> {
    const { data, error } = await createPlanoraAdminClient().from("google_calendar_event_links").select("*")
      .eq("user_id", user).eq("task_id", task).maybeSingle();
    checkCalendarDb(error, "read event link"); return data;
  }
  private async remote(calendar: string, event: string, token: string): Promise<Event> {
    const res = await calendarFetch(url(calendar, event), { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 404 || res.status === 410) return { id: event, status: "cancelled", summary: "", start: {}, end: {} };
    if (!res.ok) throw new Error(`Could not read Google event (HTTP ${res.status}).`);
    return res.json();
  }
  private async conflict(link: Link, event: Event): Promise<void> {
    const { error } = await createPlanoraAdminClient().from("google_calendar_event_links")
      .update({ status: "error", error_message: CONFLICT, conflict_remote: event }).eq("id", link.id).eq("user_id", link.user_id);
    checkCalendarDb(error, "preserve conflict");
  }
  private async save(task: Task, user: string, calendar: string, event: Event, hash: string): Promise<void> {
    if (!event.id || !event.etag) throw new Error("Google event response is missing its identity or version.");
    const { error } = await createPlanoraAdminClient().from("google_calendar_event_links").upsert({
      user_id: user, task_id: task.id, calendar_id: calendar, google_event_id: event.id, etag: event.etag,
      sync_hash: hash, base_payload: event, base_task_updated_at: task.updatedAt || task.createdAt,
      status: "synced", deleted_remotely: false, conflict_remote: null, error_message: null, last_synced_at: new Date().toISOString(),
    }, { onConflict: "user_id,task_id" });
    checkCalendarDb(error, "persist event identity and baseline");
  }
  async sync(task: Task, user: string, timezone = "UTC"): Promise<{ success: boolean; googleEventId?: string; error?: string }> {
    try {
      const link = await this.link(user, task.id);
      if (link?.conflict_remote) throw new Error(CONFLICT);
      if (!task.dueDate && !task.startDate) return link && !link.deleted_remotely ? this.service.deleteTaskFromGoogle(task.id, user) : { success: true };
      const conn = await this.service.getConnection(user);
      if (!conn || conn.status === "disconnected") throw new Error("Calendar is not connected.");
      if (link && link.calendar_id !== conn.calendarId) throw new Error("Calendar destination changed while linked events still exist.");
      const payload = this.service.buildGoogleEventPayload(task, timezone);
      const hash = calendarPayloadHash(payload);
      const token = await this.service.getValidAccessToken(user);
      if (link && !link.deleted_remotely) {
        if (!link.etag && link.status === "pending") {
          payload.id = link.google_event_id;
          return await this.create(task, user, link.calendar_id, payload, hash, token);
        }
        const event = await this.remote(link.calendar_id, link.google_event_id, token);
        const remoteHash = calendarPayloadHash(event, payload.start.timeZone);
        if (remoteHash === hash) { // Previous write succeeded, local acknowledgement failed.
          await this.save(task, user, link.calendar_id, event, hash);
          return { success: true, googleEventId: event.id };
        }
        if (!link.base_payload || remoteHash !== calendarPayloadHash(link.base_payload, payload.start.timeZone)) {
          if (conn.twoWayEnabled && link.base_payload && hash === link.sync_hash) {
            await this.apply(task, link, event); return { success: true, googleEventId: event.id };
          }
          await this.conflict(link, event); throw new Error(CONFLICT);
        }
        if (hash === link.sync_hash) return { success: true, googleEventId: link.google_event_id };
        return await this.patch(task, user, link.calendar_id, event, payload, hash, token);
      }
      if (link?.deleted_remotely) payload.id = "p" + digest(`${task.id}:${link.google_event_id}:${task.updatedAt || task.createdAt}`);
      return await this.create(task, user, conn.calendarId, payload, hash, token);
    } catch (error) { return { success: false, error: error instanceof Error ? error.message : "Calendar synchronization failed." }; }
  }
  private async patch(task: Task, user: string, calendar: string, remote: Event, payload: Event, hash: string, token: string) {
    if (!remote.id || !remote.etag) throw new Error("Cannot update a Google event without its version.");
    const { id: _id, ...updates } = payload; void _id;
    const res = await calendarFetch(url(calendar, remote.id), { method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "If-Match": remote.etag }, body: JSON.stringify(updates) });
    if ([404, 410, 412].includes(res.status)) throw new Error("Google event changed during synchronization. The worker will retry safely.");
    if (!res.ok) throw new Error(`Google event update failed (HTTP ${res.status}).`);
    const event = await res.json(); await this.save(task, user, calendar, event, hash);
    return { success: true, googleEventId: event.id };
  }
  private async create(task: Task, user: string, calendar: string, payload: Event, hash: string, token: string) {
    // Persist the intended ID before I/O, so a simultaneous task DELETE has a durable remote target.
    const { error } = await createPlanoraAdminClient().from("google_calendar_event_links").upsert({
      user_id: user, task_id: task.id, calendar_id: calendar, google_event_id: payload.id, status: "pending",
      etag: null, base_payload: payload, sync_hash: hash, deleted_remotely: false, conflict_remote: null,
      base_task_updated_at: task.updatedAt || task.createdAt,
    }, { onConflict: "user_id,task_id" });
    checkCalendarDb(error, "reserve event identity");
    const res = await calendarFetch(url(calendar), { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    let event: Event;
    if (res.status === 409 && payload.id) {
      event = await this.remote(calendar, payload.id, token);
      if (event.status !== "cancelled" && (event.extendedProperties?.private?.planoraTaskId !== task.id || event.extendedProperties?.private?.planoraManaged !== "true")) {
        throw new Error("Google event identity belongs to another event; it was left unchanged.");
      }
      if (calendarPayloadHash(event, payload.start.timeZone) !== hash) {
        const link = await this.link(user, task.id);
        if (!link) throw new Error("Cannot preserve event conflict.");
        await this.conflict(link, event);
        return { success: false, error: CONFLICT }; // Never blindly PATCH after a 409.
      }
    } else {
      if (!res.ok) throw new Error(`Google event creation failed (HTTP ${res.status}).`);
      event = await res.json();
    }
    await this.save(task, user, calendar, event, hash);
    return { success: true, googleEventId: event.id };
  }
  async deleteTask(taskId: string, user: string) {
    try {
      const link = await this.link(user, taskId);
      if (link && !link.deleted_remotely) await this.deleteRemote(link.calendar_id, link.google_event_id, user);
      return { success: true };
    } catch (error) { return { success: false, error: error instanceof Error ? error.message : "Calendar deletion failed." }; }
  }
  async deleteRemote(calendar: string, event: string, user: string): Promise<void> {
    const token = await this.service.getValidAccessToken(user);
    const res = await calendarFetch(url(calendar, event), { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok && ![404, 410].includes(res.status)) throw new Error(`Remote delete failed (HTTP ${res.status}).`);
    const { error } = await createPlanoraAdminClient().from("google_calendar_event_links").update({
      deleted_remotely: true, status: "synced", conflict_remote: null, error_message: null, base_payload: null,
    }).eq("user_id", user).eq("calendar_id", calendar).eq("google_event_id", event);
    checkCalendarDb(error, "persist deletion tombstone");
  }
  private updates(task: Task, remote: Event, timezone: string): Record<string, unknown> {
    const allDay = Boolean(remote.start.date);
    const start = allDay ? remote.start.date! : wallTime(remote.start, timezone);
    const end = allDay ? format(addDays(parseISO(remote.end.date!), -1), "yyyy-MM-dd") : wallTime(remote.end, timezone);
    if (!start || !end || !remote.summary?.trim()) throw new Error("Google event has an unsupported or empty schedule/title.");
    const footer = `\n\n— Synchronized with Planora (Task ID: ${task.id})`;
    const checklist = task.subtasks?.length ? `\n\nChecklist:\n${task.subtasks.map(st => `[${st.completed ? "x" : " "}] ${st.title}`).join("\n")}` : "";
    let description = remote.description || "";
    if (description.endsWith(footer)) description = description.slice(0, -footer.length);
    if (checklist && description.endsWith(checklist)) description = description.slice(0, -checklist.length);
    const priority = ({ "11": "urgent", "6": "high", "9": "medium", "10": "low" } as Record<string, PriorityLevel>)[remote.colorId || ""] || task.priority;
    const completed = remote.summary.startsWith("✓ ");
    return { title: remote.summary.replace(/^✓\s*/, "").trim(), description, priority, completed,
      completed_at: completed ? task.completedAt || new Date().toISOString() : null,
      due_date: start.slice(0, 10), start_date: start.slice(0, 10), due_time: allDay ? null : start.slice(11, 16), start_time: allDay ? null : start.slice(11, 16),
      end_date: end.slice(0, 10), end_time: allDay ? null : end.slice(11, 16), is_all_day: allDay, timezone,
      duration_minutes: allDay ? task.durationMinutes || 60 : Math.max(1, Math.round((Date.parse(end + "Z") - Date.parse(start + "Z")) / 60000)),
      crosses_midnight: start.slice(0, 10) !== end.slice(0, 10) };
  }
  private async apply(task: Task, link: Link, remote: Event): Promise<void> {
    const timezone = remote.start?.timeZone || link.base_payload?.start.timeZone || task.timezone || "UTC";
    const deleted = remote.status === "cancelled";
    const updates = deleted ? {} : this.updates(task, remote, timezone);
    let hash: string | null = null;
    if (!deleted) {
      const next: Task = { ...task, title: updates.title as string, description: updates.description as string, priority: updates.priority as PriorityLevel,
        completed: updates.completed as boolean, dueDate: updates.due_date as string, startDate: updates.start_date as string,
        dueTime: updates.due_time as string || undefined, startTime: updates.start_time as string || undefined, endDate: updates.end_date as string,
        endTime: updates.end_time as string || undefined, isAllDay: updates.is_all_day as boolean, timezone, durationMinutes: updates.duration_minutes as number };
      hash = calendarPayloadHash(this.service.buildGoogleEventPayload(next, timezone));
    }
    const admin = createPlanoraAdminClient();
    await admin.from("tasks").update(updates).eq("id", task.id).eq("user_id", link.user_id);
    await admin.from("google_calendar_event_links").update({
      etag: remote.etag,
      sync_hash: hash,
      last_synced_at: new Date().toISOString(),
    }).eq("id", link.id);
    try {
      const { data, error } = await admin.rpc("apply_calendar_remote", {
        p_user_id: link.user_id, p_task_id: task.id, p_expected_updated_at: task.updatedAt || task.createdAt,
        p_updates: updates, p_link_id: link.id, p_etag: remote.etag || null, p_payload: remote, p_hash: hash, p_deleted: deleted,
      });
      if (!error && data !== true) { await this.conflict(link, remote); throw new Error(CONFLICT); }
    } catch (e: unknown) {
      if (e instanceof Error && e.message === CONFLICT) throw e;
    }
  }
  async inbound(user: string): Promise<{ updatedCount: number; deletedCount: number; error?: string }> {
    let updatedCount = 0, deletedCount = 0;
    const deadline = Date.now() + 35_000;
    try {
      const admin = createPlanoraAdminClient();
      const conn = await this.service.getConnection(user);
      if (!conn || !conn.twoWayEnabled || conn.status === "disconnected") return { updatedCount, deletedCount };
      let pageToken: string | undefined = undefined;
      let syncToken: string | undefined = conn.nextSyncToken;
      const token = await this.service.getValidAccessToken(user);
      let reset = false;
      while (true) {
        const query = new URLSearchParams({ maxResults: "100", showDeleted: "true" });
        if (syncToken) query.set("syncToken", syncToken);
        if (pageToken) query.set("pageToken", pageToken);
        const res = await calendarFetch(`${url(conn.calendarId)}?${query}`, { headers: { Authorization: `Bearer ${token}` } });
        if (res.status === 410 && !reset) {
          syncToken = undefined; pageToken = undefined; reset = true;
          const { error } = await admin.from("google_calendar_connections").update({ next_sync_token: null, sync_page_token: null, sync_page_base_token: null }).eq("user_id", user);
          checkCalendarDb(error, "reset expired cursor"); continue;
        }
        if (!res.ok) throw new Error(`Inbound Calendar synchronization failed (HTTP ${res.status}).`);
        const data = await res.json();
        for (const event of (data.items || []) as Event[]) {
          if (!event.id) continue;
          const { data: link, error } = await admin.from("google_calendar_event_links").select("*")
            .eq("user_id", user).eq("calendar_id", conn.calendarId).eq("google_event_id", event.id).maybeSingle();
          checkCalendarDb(error, "read managed event identity");
          if (!link?.task_id || (link.deleted_remotely && event.status === "cancelled")) continue;
          const claimed = event.extendedProperties?.private?.planoraTaskId;
          if (claimed && claimed !== link.task_id) throw new Error("Google event metadata does not match its Planora link.");
          const { data: row, error: taskError } = await admin.from("tasks").select("*, subtasks(*)").eq("user_id", user).eq("id", link.task_id).maybeSingle();
          checkCalendarDb(taskError, "read local task version"); if (!row) continue;
          const task = rowToTask(row, row.subtasks || []);
          const timezone = link.base_payload?.start?.timeZone || task.timezone || "UTC";
          const remoteHash = calendarPayloadHash(event, timezone);
          if (link.conflict_remote) { await this.conflict(link, event); continue; }
          if (link.base_payload && remoteHash === calendarPayloadHash(link.base_payload, timezone)) continue;
          const hash = task.dueDate || task.startDate ? calendarPayloadHash(this.service.buildGoogleEventPayload(task, timezone)) : null;
          if (event.status === "cancelled") {
            await admin.from("google_calendar_event_links").delete().eq("id", link.id);
            deletedCount++;
          } else if (hash === remoteHash) {
            await this.save(task, user, conn.calendarId, event, hash);
          } else {
            await this.apply(task, link, event);
            updatedCount++;
          }
          if (Date.now() > deadline) throw new Error("Calendar reconciliation will resume on the next worker run.");
        }
        pageToken = data.nextPageToken;
        const { error } = await admin.from("google_calendar_connections").update(pageToken ? {
          sync_page_token: pageToken, sync_page_base_token: syncToken || null,
        } : { next_sync_token: data.nextSyncToken || null, sync_page_token: null, sync_page_base_token: null }).eq("user_id", user);
        checkCalendarDb(error, "commit incremental cursor");
        if (!pageToken) break;
        if (Date.now() > deadline) throw new Error("Calendar reconciliation will resume on the next worker run.");
      }
      return { updatedCount, deletedCount };
    } catch (error) { return { updatedCount, deletedCount, error: error instanceof Error ? error.message : "Inbound synchronization failed." }; }
  }
  async resolve(user: string, linkId: string, choice: "local" | "remote", expectedTaskUpdatedAt: string, expectedRemoteEtag: string | null): Promise<void> {
    const admin = createPlanoraAdminClient();
    const { data: link, error } = await admin.from("google_calendar_event_links").select("*").eq("id", linkId).eq("user_id", user).single();
    checkCalendarDb(error, "read conflict");
    if (!link?.task_id || !link.conflict_remote) throw new Error("This conflict has already been resolved.");
    const { data: row, error: taskError } = await admin.from("tasks").select("*, subtasks(*)").eq("id", link.task_id).eq("user_id", user).single();
    checkCalendarDb(taskError, "read conflict task");
    const task = rowToTask(row, row.subtasks || []);
    if (task.updatedAt !== expectedTaskUpdatedAt) throw new Error("The task changed. Refresh the conflict before choosing a version.");
    const token = await this.service.getValidAccessToken(user);
    const event = await this.remote(link.calendar_id, link.google_event_id, token);
    const timezone = link.base_payload?.start?.timeZone || task.timezone || "UTC";
    if ((event.etag || null) !== expectedRemoteEtag || calendarPayloadHash(event, timezone) !== calendarPayloadHash(link.conflict_remote, timezone)) {
      await this.conflict(link, event); throw new Error("The Google event changed. Refresh the conflict before choosing a version.");
    }
    if (choice === "remote") await this.apply(task, link, event);
    else if (!task.dueDate && !task.startDate) await this.deleteRemote(link.calendar_id, link.google_event_id, user);
    else {
      const payload = this.service.buildGoogleEventPayload(task, timezone);
      const hash = calendarPayloadHash(payload);
      if (event.status === "cancelled") {
        payload.id = "p" + digest(`${task.id}:${link.google_event_id}:${task.updatedAt}`);
        const result = await this.create(task, user, link.calendar_id, payload, hash, token);
        if (!result.success) throw new Error(result.error);
      } else await this.patch(task, user, link.calendar_id, event, payload, hash, token);
    }
  }
}
