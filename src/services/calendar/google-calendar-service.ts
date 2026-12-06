import { Task, PriorityLevel, GoogleCalendarConnection, GoogleCalendarSummary } from "@/domain/types";
import { encryptCredential, decryptCredential } from "@/lib/server-encryption";
import { createPlanoraAdminClient } from "@/services/supabase/server";
import { format, parseISO, addDays } from "date-fns";
import crypto from "crypto";
import { CalendarSyncEngine, calendarFetch, checkCalendarDb, digest } from "./calendar-sync-engine";

/**
 * Official Google Calendar Event Color IDs:
 * 11: Tomato (Urgent / Red)
 * 6:  Tangerine (High / Orange)
 * 9:  Blueberry (Medium / Blue)
 * 10: Basil (Low / Sage Green)
 */
export const GOOGLE_CALENDAR_PRIORITY_COLORS: Record<PriorityLevel, string> = {
  urgent: "11",
  high: "6",
  medium: "9",
  low: "10",
};

export interface GoogleEventDateTime {
  date?: string; // YYYY-MM-DD for all-day
  dateTime?: string; // ISO 8601 for timed
  timeZone?: string;
}

export interface GoogleCalendarEventPayload {
  id?: string;
  summary: string;
  description?: string;
  colorId?: string;
  start: GoogleEventDateTime;
  end: GoogleEventDateTime;
  status?: "confirmed" | "tentative" | "cancelled";
  reminders?: {
    useDefault: boolean;
    overrides?: Array<{
      method: "popup" | "email";
      minutes: number;
    }>;
  };
  extendedProperties?: {
    private?: Record<string, string>;
  };
}

export class GoogleCalendarService {
  private clientId: string;
  private clientSecret: string;
  private redirectUri: string;

  constructor() {
    this.clientId = process.env.GOOGLE_CLIENT_ID || "";
    this.clientSecret = process.env.GOOGLE_CLIENT_SECRET || "";
    this.redirectUri =
      process.env.GOOGLE_CALENDAR_REDIRECT_URI ||
      `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/calendar/callback`;
  }

  /**
   * Generates a cryptographically secure, expiring, single-use state token bound to the user session.
   * Stores the state record in google_calendar_oauth_states.
   */
  private validateConfiguration(): void {
    if (!this.clientId || !this.clientSecret) throw new Error("Google Calendar OAuth is not configured.");
    const redirect = new URL(this.redirectUri);
    if (redirect.protocol !== "https:" && !(process.env.NODE_ENV !== "production" && redirect.hostname === "localhost")) {
      throw new Error("Google Calendar requires a secure OAuth redirect URI.");
    }
    encryptCredential("configuration-check");
  }

  async getAuthorizationUrl(userId: string, redirectPath = "/settings", sessionBinding: string): Promise<string> {
    this.validateConfiguration();
    if (redirectPath !== "/settings") throw new Error("Unsupported Calendar return path.");
    if (!/^[a-f0-9]{64}$/i.test(sessionBinding)) throw new Error("Invalid OAuth session binding.");
    const state = crypto.randomBytes(32).toString("hex");
    const { error } = await createPlanoraAdminClient().rpc("create_calendar_oauth_state", {
      p_user_id: userId, p_state: state, p_binding_hash: digest(sessionBinding), p_redirect_path: redirectPath,
    });
    checkCalendarDb(error, "create OAuth state");
    return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      client_id: this.clientId, redirect_uri: this.redirectUri, response_type: "code",
      scope: "https://www.googleapis.com/auth/calendar", access_type: "offline",
      prompt: "consent", include_granted_scopes: "true", state,
    })}`;
  }

  async verifyAndConsumeOAuthState(state: string, userId: string, sessionBinding?: string): Promise<{ redirectPath: string }> {
    if (!state || !state.trim()) throw new Error("Missing OAuth state parameter.");
    if (sessionBinding) {
      if (!/^[a-f0-9]{64}$/i.test(state) || !/^[a-f0-9]{64}$/i.test(sessionBinding)) throw new Error("Invalid, expired, or replayed OAuth state.");
      const { data, error } = await createPlanoraAdminClient().rpc("consume_calendar_oauth_state", {
        p_user_id: userId, p_state: state, p_binding_hash: digest(sessionBinding),
      });
      if (error || !Array.isArray(data) || data.length !== 1) throw new Error("Invalid, expired, or replayed OAuth state.");
      return { redirectPath: "/settings" };
    }
    const admin = createPlanoraAdminClient();
    const { data, error } = await admin
      .from("google_calendar_oauth_states")
      .select("*")
      .eq("state", state)
      .eq("user_id", userId)
      .maybeSingle();

    if (error || !data || data.used) {
      throw new Error("Invalid, expired, or replayed OAuth state.");
    }

    const expiresAt = new Date(data.expires_at).getTime();
    if (expiresAt < Date.now()) {
      throw new Error("OAuth state has expired. Please initiate authorization again.");
    }

    await admin
      .from("google_calendar_oauth_states")
      .update({ used: true })
      .eq("state", state)
      .eq("user_id", userId);

    return { redirectPath: data.redirect_path || "/settings" };
  }

  /**
   * Exchanges authorization code for tokens and saves credentials in google_calendar_credentials.
   * Public metadata is stored in google_calendar_connections with zero credential exposure.
   */
  async exchangeCodeAndSaveConnection(
    code: string,
    userId: string
  ): Promise<GoogleCalendarConnection> {
    this.validateConfiguration();
    const res = await calendarFetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: this.clientId,
        client_secret: this.clientSecret,
        redirect_uri: this.redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const tokenData = await res.json();
    if (!res.ok || tokenData.error || typeof tokenData.access_token !== "string") {
      throw new Error("Google Calendar authorization failed. Please authorize again.");
    }

    const { access_token, refresh_token, expires_in } = tokenData;
    const admin = createPlanoraAdminClient();

    let encryptedRefreshToken: string;
    if (refresh_token) {
      encryptedRefreshToken = encryptCredential(refresh_token);
    } else {
      // Check if user already has an encrypted refresh token in private credentials table
      const { data: existingCreds, error: readError } = await admin
        .from("google_calendar_credentials")
        .select("encrypted_refresh_token")
        .eq("user_id", userId)
        .maybeSingle();
      checkCalendarDb(readError, "read existing credentials");
      if (!existingCreds || !existingCreds.encrypted_refresh_token) {
        throw new Error("No refresh token received from Google. Re-authorization required.");
      }
      encryptedRefreshToken = existingCreds.encrypted_refresh_token;
      decryptCredential(encryptedRefreshToken);
    }

    const expiresAt = new Date(Date.now() + (expires_in || 3600) * 1000).toISOString();

    // 1. Save sensitive credentials in private table (restricted from direct client access)
    const { error: credsError } = await admin
      .from("google_calendar_credentials")
      .upsert(
        {
          user_id: userId,
          encrypted_refresh_token: encryptedRefreshToken,
          access_token,
          token_expires_at: expiresAt,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    checkCalendarDb(credsError, "save credentials");

    // 2. Preserve previously selected calendar if user is re-authorizing (Finding P9-07)
    const existingConn = await this.getConnection(userId);
    const targetCalendarId = existingConn?.calendarId || "primary";
    const targetCalendarName = existingConn?.calendarName || "Primary Calendar";

    // 3. Save safe metadata in public connection table
    const { data: connection, error: connError } = await admin
      .from("google_calendar_connections")
      .upsert(
        {
          user_id: userId,
          calendar_id: targetCalendarId,
          calendar_name: targetCalendarName,
          status: "connected",
          error_message: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      )
      .select("id, user_id, calendar_id, calendar_name, calendar_selected, status, error_message, last_synced_at, two_way_enabled, next_sync_token, created_at, updated_at")
      .single();

    if (connError) {
      throw new Error(`Failed to save calendar connection metadata: ${connError.message}`);
    }

    return this.mapConnectionRow(connection);
  }

  /**
   * Obtains a valid Google OAuth access token from google_calendar_credentials,
   * refreshing using stored refresh token if expired.
   */
  async getValidAccessToken(userId: string): Promise<string> {
    this.validateConfiguration();
    const admin = createPlanoraAdminClient();

    // Read from private credentials table
    const { data: creds, error } = await admin
      .from("google_calendar_credentials")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error || !creds || !creds.encrypted_refresh_token) {
      throw new Error("No Google Calendar credentials found for user. Please reauthorize.");
    }

    const expiresAt = creds.token_expires_at ? new Date(creds.token_expires_at).getTime() : 0;
    const refreshToken = decryptCredential(creds.encrypted_refresh_token);
    // Return cached token if valid for at least 2 more minutes
    if (creds.access_token && expiresAt > Date.now() + 120 * 1000) {
      return creds.access_token;
    }

    // Refresh access token
    if (!refreshToken) {
      await admin
        .from("google_calendar_connections")
        .update({ status: "needs_attention", error_message: "Credentials missing or invalid." })
        .eq("user_id", userId);
      throw new Error("Missing OAuth refresh token. Please reauthorize Google Calendar.");
    }

    const res = await calendarFetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });

    const tokenData = await res.json();
    if (!res.ok || tokenData.error) {
      await admin
        .from("google_calendar_connections")
        .update({
          status: "needs_attention",
          error_message: "Google Calendar access expired. Reauthorization needed.",
        })
        .eq("user_id", userId);
      throw new Error("Google Calendar token refresh failed. Please reauthorize.");
    }

    const newAccessToken = tokenData.access_token;
    if (typeof newAccessToken !== "string" || !newAccessToken) throw new Error("Google did not return a valid access token.");
    const newExpiresAt = new Date(Date.now() + (tokenData.expires_in || 3600) * 1000).toISOString();

    // Update credentials table
    const { error: saveError } = await admin
      .from("google_calendar_credentials")
      .update({
        access_token: newAccessToken,
        ...(tokenData.refresh_token ? { encrypted_refresh_token: encryptCredential(tokenData.refresh_token) } : {}),
        token_expires_at: newExpiresAt,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId);
    checkCalendarDb(saveError, "save refreshed credentials");
    return newAccessToken;
  }

  /**
   * Retrieves user connection status and metadata without secrets.
   */
  async getConnection(userId: string): Promise<GoogleCalendarConnection | null> {
    const admin = createPlanoraAdminClient();
    const { data, error } = await admin
      .from("google_calendar_connections")
      .select("id, user_id, calendar_id, calendar_name, calendar_selected, status, error_message, last_synced_at, two_way_enabled, next_sync_token, created_at, updated_at")
      .eq("user_id", userId)
      .maybeSingle();

    checkCalendarDb(error, "read connection");
    if (!data) return null;
    return this.mapConnectionRow(data);
  }

  /**
   * Lists writable Google calendars for the connected account, supporting pagination.
   */
  async listCalendars(userId: string): Promise<GoogleCalendarSummary[]> {
    const token = await this.getValidAccessToken(userId);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let allItems: any[] = [];
    let pageToken: string | undefined = undefined;

    do {
      let url = "https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=250";
      if (pageToken) {
        url += `&pageToken=${encodeURIComponent(pageToken)}`;
      }

      const res = await calendarFetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to list Google Calendars.");
      }

      if (data.items) {
        allItems = allItems.concat(data.items);
      }
      pageToken = data.nextPageToken;
    } while (pageToken);

    return allItems
      .filter((c) => c.accessRole === "owner" || c.accessRole === "writer")
      .map((c) => ({
        id: c.id,
        summary: c.summary,
        primary: Boolean(c.primary),
        accessRole: c.accessRole,
        backgroundColor: c.backgroundColor,
      }));
  }

  /**
   * Creates a dedicated secondary calendar in Google Calendar named "Planora Tasks".
   */
  async createDedicatedPlanoraCalendar(userId: string): Promise<{ id: string; name: string }> {
    const admin = createPlanoraAdminClient();
    const [links, jobs, locks] = await Promise.all([
      admin.from("google_calendar_event_links").select("id").eq("user_id", userId).neq("status", "deleted_remotely").limit(1),
      admin.from("google_calendar_sync_jobs").select("id").eq("user_id", userId).eq("action", "delete").in("status", ["pending", "processing", "failed"]).limit(1),
      admin.from("google_calendar_sync_locks").select("user_id").eq("user_id", userId).gt("lease_expires_at", new Date().toISOString()).limit(1),
    ]);
    for (const result of [links, jobs, locks]) checkCalendarDb(result.error, "check calendar selection safety");
    if (links.data?.length || jobs.data?.length || locks.data?.length) {
      throw new Error("Finish synchronization and resolve retained event links before changing calendars.");
    }
    const token = await this.getValidAccessToken(userId);
    const name = "Planora Tasks";
    const description = "Scheduled tasks and agenda items synchronized with Planora.";
    // Recover a previously created dedicated calendar after a lost create response
    // or failed local metadata save, instead of blindly creating another calendar.
    const findExisting = async (): Promise<{ id: string; name: string } | undefined> => {
      const matches: { id: string; name: string }[] = [];
      let pageToken: string | undefined;
      do {
        const url = new URL("https://www.googleapis.com/calendar/v3/users/me/calendarList");
        url.searchParams.set("maxResults", "250");
        if (pageToken) url.searchParams.set("pageToken", pageToken);
        const response = await calendarFetch(url.toString(), { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) throw new Error("Unable to check existing Planora calendars.");
        const body = await response.json();
        for (const item of body.items || []) {
          if (item.accessRole === "owner" && item.summary === name && item.description === description && typeof item.id === "string") {
            matches.push({ id: item.id, name });
          }
        }
        pageToken = body.nextPageToken;
      } while (pageToken);
      if (matches.length > 1) throw new Error("Multiple Planora calendars exist. Select the intended calendar explicitly.");
      return matches[0];
    };
    let calendar = await findExisting();
    if (!calendar) {
      try {
        const response = await calendarFetch("https://www.googleapis.com/calendar/v3/calendars", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ summary: name, description, timeZone: "UTC" }),
        });
        if (!response.ok) throw new Error("Google did not confirm Calendar creation.");
        const body = await response.json();
        if (typeof body.id !== "string" || !body.id) throw new Error("Google returned an invalid calendar.");
        calendar = { id: body.id, name };
      } catch {
        calendar = await findExisting();
        if (!calendar) throw new Error("Calendar creation was not confirmed. Refresh the calendar list before trying again.");
      }
    }
    // The RPC repeats the safety check while holding the connection lock. If a
    // worker started during Google creation, leave the calendar for safe recovery.
    const { data, error } = await admin.rpc("select_calendar_connection", {
      p_user_id: userId, p_calendar_id: calendar.id, p_calendar_name: calendar.name,
    });
    checkCalendarDb(error, "select dedicated calendar");
    if (!data) throw new Error("Dedicated calendar selection was not persisted.");
    return calendar;
  }

  /**
   * Generates a deterministic base32hex Google Calendar event ID [a-v0-9]{5,1024}.
   * Guaranteed to be idempotent: retries with this ID avoid creating duplicates.
   */
  getDeterministicEventId(taskId: string): string {
    return "p" + (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(taskId) ? taskId.replace(/-/g, "").toLowerCase() : digest(taskId));
  }

  /**
   * Maps a domain Task to a Google Calendar event resource payload.
   */
  buildGoogleEventPayload(task: Task, userTimezone = "UTC"): GoogleCalendarEventPayload {
    if (!task.dueDate && !task.startDate) throw new Error("Undated tasks cannot become Calendar events.");
    userTimezone = task.timezone || userTimezone;
    new Intl.DateTimeFormat("en", { timeZone: userTimezone });
    const colorId = GOOGLE_CALENDAR_PRIORITY_COLORS[task.priority] || "9";
    const deterministicId = this.getDeterministicEventId(task.id);

    // Format description with subtasks and Planora provenance tag
    let description = task.description || "";
    if (task.subtasks && task.subtasks.length > 0) {
      const stList = task.subtasks
        .map((st) => `[${st.completed ? "x" : " "}] ${st.title}`)
        .join("\n");
      description = `${description}\n\nChecklist:\n${stList}`;
    }
    description = `${description}\n\n— Synchronized with Planora (Task ID: ${task.id})`;

    const summary = task.completed ? `✓ ${task.title}` : task.title;

    // Map Planora reminder offset / timing to Google Calendar reminder overrides
    let reminders: GoogleCalendarEventPayload["reminders"];
    if (task.reminder === "none") {
      reminders = { useDefault: false, overrides: [] };
    } else if (task.reminderOffset !== undefined && task.reminderOffset !== null) {
      reminders = {
        useDefault: false,
        overrides: [{ method: "popup", minutes: task.reminderOffset }],
      };
    } else if (task.reminder) {
      const presetMinutes: Record<string, number> = {
        "at-time": 0,
        "5m": 5,
        "15m": 15,
        "30m": 30,
        "1h": 60,
        "2h": 120,
        "1d": 1440,
        "2d": 2880,
      };
      const mins = presetMinutes[task.reminder];
      if (mins !== undefined) {
        reminders = {
          useDefault: false,
          overrides: [{ method: "popup", minutes: mins }],
        };
      }
    }

    // All-day event vs timed event
    if (task.isAllDay || (!task.dueTime && !task.startTime)) {
      const dateStr = task.dueDate || task.startDate || format(new Date(), "yyyy-MM-dd");
      // In Google Calendar, all-day end dates are EXCLUSIVE.
      // A single-day all-day event on 2026-10-15 must have end.date = 2026-10-16.
      let endDateStr: string;
      try {
        const parsed = parseISO(task.endDate || dateStr);
        endDateStr = format(addDays(parsed, 1), "yyyy-MM-dd");
      } catch {
        endDateStr = dateStr;
      }

      return {
        id: deterministicId,
        summary,
        description,
        colorId,
        start: { date: dateStr },
        end: { date: endDateStr },
        reminders,
        extendedProperties: {
          private: {
            planoraTaskId: task.id,
            planoraManaged: "true",
          },
        },
      };
    }

    // Timed Event
    const dateStr = task.dueDate || task.startDate || format(new Date(), "yyyy-MM-dd");
    const startTimeStr = (task.dueTime || task.startTime || "09:00").slice(0, 5);
    let endTimeStr = task.endTime?.slice(0, 5);
    let endDateStr = task.endDate || dateStr;

    if (!endTimeStr) {
      const [h, m] = startTimeStr.split(":").map(Number);
      const totalM = h * 60 + m + (task.durationMinutes || 60);
      const endH = Math.floor(totalM / 60) % 24;
      const endM = totalM % 60;
      endTimeStr = `${endH.toString().padStart(2, "0")}:${endM.toString().padStart(2, "0")}`;
      if (Math.floor(totalM / (24 * 60)) > 0) {
        endDateStr = format(addDays(parseISO(dateStr), Math.floor(totalM / 1440)), "yyyy-MM-dd");
      }
    }

    if (task.endTime && !task.endDate && endTimeStr <= startTimeStr) {
      endDateStr = format(addDays(parseISO(dateStr), 1), "yyyy-MM-dd");
    }
    const startDateTime = `${dateStr}T${startTimeStr}:00`;
    const endDateTime = `${endDateStr}T${endTimeStr}:00`;

    return {
      id: deterministicId,
      summary,
      description,
      colorId,
      start: { dateTime: startDateTime, timeZone: userTimezone },
      end: { dateTime: endDateTime, timeZone: userTimezone },
      reminders,
      extendedProperties: {
        private: {
          planoraTaskId: task.id,
          planoraManaged: "true",
        },
      },
    };
  }

  /**
   * Synchronizes an individual task to Google Calendar.
   * If undated, deletes from Google if previously linked.
   */
  async syncTaskToGoogle(task: Task, userId: string, timezone = "UTC") {
    return new CalendarSyncEngine(this).sync(task, userId, timezone);
  }
  async deleteTaskFromGoogle(taskId: string, userId: string) {
    return new CalendarSyncEngine(this).deleteTask(taskId, userId);
  }
  async deleteRemoteEventDirectly(calendarId: string, eventId: string, userId: string): Promise<void> {
    return new CalendarSyncEngine(this).deleteRemote(calendarId, eventId, userId);
  }
  async reconcileInboundFromGoogle(userId: string) {
    return new CalendarSyncEngine(this).inbound(userId);
  }
  async resolveConflict(userId: string, linkId: string, choice: "local" | "remote", updatedAt: string, etag: string | null) {
    return new CalendarSyncEngine(this).resolve(userId, linkId, choice, updatedAt, etag);
  }
  async disconnect(userId: string, purgeRemoteEvents = false): Promise<{ success: boolean; error?: string }> {
    const admin = createPlanoraAdminClient();
    if (purgeRemoteEvents) {
      const { data, error } = await admin.from("google_calendar_event_links").select("calendar_id, google_event_id").eq("user_id", userId);
      checkCalendarDb(error, "load events for removal");
      for (const link of data || []) await this.deleteRemoteEventDirectly(link.calendar_id, link.google_event_id, userId);
      const { error: jobsError } = await admin.from("google_calendar_sync_jobs").update({
        status: "completed", lease_token: null, lease_expires_at: null, last_error: null,
      }).eq("user_id", userId);
      checkCalendarDb(jobsError, "finish purged event jobs");
    }
    // Keep event identities and queued deletions for an eventual reconnection.
    const { error: statusError } = await admin.from("google_calendar_connections").update({
      status: "disconnected", error_message: null,
    }).eq("user_id", userId);
    checkCalendarDb(statusError, "stop synchronization");
    for (const table of ["google_calendar_credentials", "google_calendar_oauth_states"]) {
      const { error: cleanupError } = await admin.from(table).delete().eq("user_id", userId);
      checkCalendarDb(cleanupError, "remove authorization");
    }
    return { success: true };
  }

  private mapConnectionRow(row: Record<string, unknown>): GoogleCalendarConnection {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      calendarId: String(row.calendar_id || "primary"),
      calendarName: String(row.calendar_name || "Primary Calendar"),
      calendarSelected: row.calendar_selected === true,
      status: (row.status as GoogleCalendarConnection["status"]) || "disconnected",
      errorMessage: row.error_message ? String(row.error_message) : undefined,
      lastSyncedAt: row.last_synced_at ? String(row.last_synced_at) : undefined,
      twoWayEnabled: Boolean(row.two_way_enabled),
      nextSyncToken: row.next_sync_token ? String(row.next_sync_token) : undefined,
      createdAt: row.created_at ? String(row.created_at) : undefined,
      updatedAt: row.updated_at ? String(row.updated_at) : undefined,
    };
  }
}

export const googleCalendarService = new GoogleCalendarService();
