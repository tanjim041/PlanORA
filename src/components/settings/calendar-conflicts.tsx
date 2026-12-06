"use client";

import React, { useCallback, useEffect, useState } from "react";

interface Conflict {
  id: string;
  local: { title: string; description: string; due_date: string | null; due_time: string | null; end_date: string | null; end_time: string | null; updated_at: string };
  remote: { title: string; description: string; start?: { date?: string; dateTime?: string; timeZone?: string }; end?: { date?: string; dateTime?: string }; deleted: boolean; etag: string | null };
}

export function CalendarConflicts({ refreshKey, onResolved }: { refreshKey: string; onResolved: () => Promise<void> }) {
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    const response = await fetch("/api/calendar/conflicts", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load conflicts.");
    return data.conflicts as Conflict[];
  }, []);
  useEffect(() => {
    let active = true;
    load().then(rows => { if (active) { setConflicts(rows); setError(""); } })
      .catch(() => { if (active) setError("Could not load Calendar conflicts. Refresh to try again."); });
    return () => { active = false; };
  }, [load, refreshKey]);
  const resolve = async (conflict: Conflict, choice: "local" | "remote") => {
    setBusy(conflict.id); setError("");
    try {
      const response = await fetch("/api/calendar/conflicts", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ linkId: conflict.id, choice, updatedAt: conflict.local.updated_at, etag: conflict.remote.etag }) });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Could not resolve conflict.");
      setConflicts(await load());
      await onResolved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not resolve conflict.");
      // A rejected stale choice requires fresh versions, never silently retry it.
      try { setConflicts(await load()); } catch { /* Keep the last readable versions. */ }
    } finally { setBusy(null); }
  };
  if (!conflicts.length && !error) return null;
  return <section aria-label="Calendar conflicts" className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3 dark:border-amber-900 dark:bg-amber-950/20">
    <div className="flex items-center justify-between gap-3">
      <h5 className="text-xs font-bold text-amber-950 dark:text-amber-100">Calendar changes to review</h5>
      <button type="button" disabled={!!busy} className="text-xs underline focus-visible:outline-2 focus-visible:outline-offset-2"
        onClick={() => { load().then(rows => { setConflicts(rows); setError(""); }).catch(() => setError("Could not refresh conflicts.")); }}>Refresh</button>
    </div>
    <p className="text-xs text-neutral-600 dark:text-neutral-300">Both versions are preserved. Choose the version to keep in both apps.</p>
    {error && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{error}</p>}
    {conflicts.filter(conflict => conflict.local).map(conflict => <article key={conflict.id} className="space-y-3 rounded-lg bg-white p-3 dark:bg-neutral-900">
      <h6 className="break-words text-xs font-semibold">{conflict.local.title}</h6>
      <div className="grid gap-3 text-xs sm:grid-cols-2">
        <div className="min-w-0 space-y-1"><p className="font-semibold">Planora</p><p className="break-words">{conflict.local.title}</p>
          <p>{conflict.local.due_date || "Unscheduled"} {conflict.local.due_time}</p>
          {conflict.local.end_date && <p>Ends {conflict.local.end_date} {conflict.local.end_time}</p>}
          <details><summary className="cursor-pointer">Description</summary><p className="whitespace-pre-wrap break-words">{conflict.local.description || "No description"}</p></details>
        </div>
        <div className="min-w-0 space-y-1"><p className="font-semibold">Google Calendar</p><p className="break-words">{conflict.remote.deleted ? "Event deleted — task will become unscheduled" : conflict.remote.title}</p>
          {!conflict.remote.deleted && <><p className="break-words">{conflict.remote.start?.date || conflict.remote.start?.dateTime} {conflict.remote.start?.timeZone}</p>
            <p className="break-words">Ends {conflict.remote.end?.date || conflict.remote.end?.dateTime}</p>
            <details><summary className="cursor-pointer">Description</summary><p className="whitespace-pre-wrap break-words">{conflict.remote.description || "No description"}</p></details></>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!!busy} onClick={() => resolve(conflict, "local")}
          className="rounded-lg border border-neutral-300 px-3 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 dark:border-neutral-600">Use Planora version</button>
        <button type="button" disabled={!!busy} onClick={() => resolve(conflict, "remote")}
          className="rounded-lg bg-neutral-900 px-3 py-2 text-xs font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900">Use Google version</button>
        {busy === conflict.id && <span role="status" className="self-center text-xs">Applying choice…</span>}
      </div>
    </article>)}
  </section>;
}
