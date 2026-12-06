"use client";

import React, { useState, useEffect } from "react";
import { usePlanoraStore } from "@/store/use-planora-store";
import { 
  Calendar, 
  RefreshCw, 
  Check, 
  AlertCircle, 
  ExternalLink, 
  Unlink, 
  PlusCircle, 
  Clock, 
  CheckCircle2, 
  ChevronDown
} from "lucide-react";
import { formatDistanceToNow, parseISO } from "date-fns";
import { CalendarConflicts } from "./calendar-conflicts";

export const GoogleCalendarCard: React.FC = () => {
  const {
    isDemo,
    isAuthenticated,
    calendarConnection,
    isCalendarSyncing,
    availableGoogleCalendars,
    loadCalendarConnection,
    fetchGoogleCalendars,
    selectGoogleCalendar,
    createDedicatedCalendar,
    syncGoogleCalendarNow,
    toggleTwoWaySync,
    disconnectGoogleCalendar,
  } = usePlanoraStore();

  const [isSelectingCalendar, setIsSelectingCalendar] = useState(false);
  const [purgeOnDisconnect, setPurgeOnDisconnect] = useState(false);
  const [showDisconnectModal, setShowDisconnectModal] = useState(false);

  useEffect(() => {
    if (isAuthenticated && !isDemo) {
      loadCalendarConnection();
    }
  }, [isAuthenticated, isDemo, loadCalendarConnection]);

  const isConnected = Boolean(
    calendarConnection && calendarConnection.status !== "disconnected"
  );

  const handleConnect = () => {
    window.location.href = "/api/calendar/auth";
  };

  const handleOpenCalendarSelector = async () => {
    setIsSelectingCalendar(true);
    await fetchGoogleCalendars();
  };

  const handleSelectCalendar = async (calId: string, calName: string) => {
    await selectGoogleCalendar(calId, calName);
    setIsSelectingCalendar(false);
  };

  const handleCreateDedicated = async () => {
    await createDedicatedCalendar();
    setIsSelectingCalendar(false);
  };

  const handleConfirmDisconnect = async () => {
    await disconnectGoogleCalendar(purgeOnDisconnect);
    setShowDisconnectModal(false);
  };

  // Demo session state
  if (isDemo || !isAuthenticated) {
    return (
      <div className="rounded-2xl border border-neutral-200/90 bg-neutral-50/60 p-4 sm:p-5 space-y-3 dark:border-neutral-800 dark:bg-neutral-900/40">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100">
                Google Calendar Integration
              </h4>
              <p className="text-[11px] text-neutral-500">
                Two-way scheduled agenda synchronization
              </p>
            </div>
          </div>
          <span className="rounded-full bg-neutral-200/80 px-2 py-0.5 text-[10px] font-bold text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
            Demo Mode
          </span>
        </div>

        <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
          Google Calendar synchronization connects scheduled Planora tasks directly with your live Google Calendar. Sign in with Google to authorize real calendar access.
        </p>

        <a
          href="/login"
          className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200 transition-colors shadow-xs"
        >
          <span>Sign In to Connect</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-neutral-200/90 bg-white p-4 sm:p-5 space-y-4 shadow-xs dark:border-neutral-800 dark:bg-neutral-900">
      {/* Header & Status Indicator */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
            <Calendar className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100">
              Google Calendar Sync
            </h4>
            <p className="text-[11px] text-neutral-500">
              {isConnected
                ? `Connected to ${calendarConnection?.calendarName || "Primary Calendar"}`
                : "Synchronize scheduled tasks with Google Calendar"}
            </p>
          </div>
        </div>

        {/* Status Pill */}
        <span
          className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
            isConnected
              ? calendarConnection?.status === "needs_attention"
                ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400"
          }`}
        >
          {isConnected ? (
            calendarConnection?.status === "needs_attention" ? (
              <>
                <AlertCircle className="h-2.5 w-2.5" />
                <span>Attention</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-2.5 w-2.5" />
                <span>Connected</span>
              </>
            )
          ) : (
            <span>Disconnected</span>
          )}
        </span>
      </div>

      {/* Disconnected State: Connect Button */}
      {!isConnected ? (
        <div className="space-y-3 pt-1">
          <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
            Connect your Google Calendar to automatically synchronize scheduled Planora tasks. Google identity authentication is separate from calendar access; explicit authorization is required.
          </p>

          <button
            type="button"
            onClick={handleConnect}
            className="flex items-center gap-2 rounded-xl bg-neutral-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200 shadow-xs transition-all cursor-pointer"
          >
            <Calendar className="h-4 w-4" />
            <span>Authorize Google Calendar</span>
          </button>
        </div>
      ) : (
        /* Connected State: Sync controls & Settings */
        <div className="space-y-4 pt-1 border-t border-neutral-100 dark:border-neutral-800">
          {calendarConnection?.calendarSelected === false && <p role="status" className="text-xs text-blue-700 dark:text-blue-300">
            Choose a destination calendar below to start automatic synchronization.
          </p>}
          {/* Target Calendar Selector */}
          <div className="rounded-xl border border-neutral-200/80 bg-neutral-50/50 p-3 dark:border-neutral-800 dark:bg-neutral-900/40">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                Sync Destination:
              </span>
              <button
                type="button"
                onClick={handleOpenCalendarSelector}
                className="flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
              >
                <span>{calendarConnection?.calendarName || "Primary Calendar"}</span>
                <ChevronDown className="h-3 w-3" />
              </button>
            </div>

            {/* Dropdown list when selector is active */}
            {isSelectingCalendar && (
              <div className="mt-3 space-y-1.5 pt-2 border-t border-neutral-200/60 dark:border-neutral-800">
                <p className="text-[11px] font-bold text-neutral-400">Select Google Calendar:</p>
                {availableGoogleCalendars.map((cal) => (
                  <button
                    key={cal.id}
                    type="button"
                    onClick={() => handleSelectCalendar(cal.id, cal.summary)}
                    className="flex w-full items-center justify-between rounded-lg p-2 text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors text-left"
                  >
                    <span className="font-medium text-neutral-800 dark:text-neutral-200">
                      {cal.summary} {cal.primary && "(Primary)"}
                    </span>
                    {cal.id === calendarConnection?.calendarId && (
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    )}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={handleCreateDedicated}
                  className="flex w-full items-center gap-2 rounded-lg p-2 text-xs font-semibold text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  <span>Create dedicated &quot;Planora Tasks&quot; calendar</span>
                </button>
              </div>
            )}
          </div>

          {/* Two-Way Synchronization Toggle */}
          <label className="flex items-center justify-between rounded-xl border border-neutral-200/60 p-3 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50 cursor-pointer transition-colors">
            <div className="space-y-0.5 pr-2">
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                Two-Way Synchronization
              </span>
              <p className="text-[11px] text-neutral-500">
                Reconcile schedule changes made directly inside Google Calendar back into Planora
              </p>
            </div>
            <input
              type="checkbox"
              checked={calendarConnection?.twoWayEnabled}
              onChange={(e) => toggleTwoWaySync(e.target.checked)}
              className="h-4 w-4 rounded-sm border-neutral-300 text-neutral-900 focus:ring-0 cursor-pointer"
            />
          </label>

          {/* Last Synced Info & Action Buttons */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5 text-xs text-neutral-500">
              <Clock className="h-3.5 w-3.5" />
              <span>
                {calendarConnection?.lastSyncedAt
                  ? `Last synced ${formatDistanceToNow(parseISO(calendarConnection.lastSyncedAt), { addSuffix: true })}`
                  : "Never synced yet"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => syncGoogleCalendarNow()}
                disabled={isCalendarSyncing || calendarConnection?.calendarSelected === false}
                className="flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700 transition-colors shadow-xs cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isCalendarSyncing ? "animate-spin" : ""}`} />
                <span>{isCalendarSyncing ? "Syncing..." : "Sync Now"}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowDisconnectModal(true)}
                className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:bg-neutral-900 dark:text-red-400 dark:hover:bg-red-950/30 transition-colors shadow-xs cursor-pointer"
              >
                <Unlink className="h-3.5 w-3.5" />
                <span>Disconnect</span>
              </button>
            </div>
          </div>
          <CalendarConflicts
            refreshKey={`${calendarConnection?.updatedAt || ""}:${isCalendarSyncing}`}
            onResolved={loadCalendarConnection}
          />
        </div>
      )}

      {/* Disconnect Confirmation Modal */}
      {showDisconnectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-4">
            <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
              <AlertCircle className="h-5 w-5" />
              <h3 className="text-sm font-bold">Disconnect Google Calendar?</h3>
            </div>

            <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Planora will stop synchronizing scheduled tasks and remove its stored Google credentials. You can also revoke access in your Google Account settings.
            </p>

            <label className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={purgeOnDisconnect}
                onChange={(e) => setPurgeOnDisconnect(e.target.checked)}
                className="h-4 w-4 rounded-sm border-neutral-300 text-neutral-900 focus:ring-0"
              />
              <span>Also delete Planora-created events from Google Calendar</span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setShowDisconnectModal(false)}
                className="rounded-xl px-3.5 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDisconnect}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 shadow-xs"
              >
                Disconnect
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
