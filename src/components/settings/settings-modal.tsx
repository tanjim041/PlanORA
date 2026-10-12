"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { PriorityLevel, ReminderTiming } from "@/types/task";
import { 
  Settings, 
  Moon, 
  Sun, 
  Calendar, 
  Bell, 
  RefreshCw, 
  Volume2, 
  RotateCcw, 
  X,
  Check,
  User,
  ShieldCheck,
  CheckCircle2
} from "lucide-react";

export const SettingsModal: React.FC = () => {
  const {
    isSettingsModalOpen,
    setSettingsModalOpen,
    preferences,
    updatePreferences,
    resetToDemoData,
    userName,
    userEmail,
    userAvatar,
    setAuthenticated,
  } = usePlanoraStore();

  if (!isSettingsModalOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setSettingsModalOpen(false)}
          className="fixed inset-0 bg-neutral-900/40 backdrop-blur-xs dark:bg-black/60"
        />

        {/* Modal Dialog */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.18 }}
          className="relative z-10 w-full max-w-lg rounded-2xl border border-neutral-200 bg-white shadow-2xl overflow-hidden dark:border-neutral-800 dark:bg-neutral-900"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-neutral-200/80 px-6 py-4 dark:border-neutral-800">
            <div className="flex items-center gap-2.5">
              <Settings className="h-5 w-5 text-neutral-700 dark:text-neutral-300" />
              <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                Planora Preferences
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSettingsModalOpen(false)}
              className="rounded-lg p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Form Content */}
          <div className="max-h-[75vh] overflow-y-auto p-6 space-y-6">
            {/* User Profile Overview */}
            <div className="flex items-center gap-3 rounded-xl border border-neutral-200/80 bg-neutral-50/70 p-3.5 dark:border-neutral-800 dark:bg-neutral-800/40">
              <img
                src={userAvatar}
                alt={userName}
                className="h-11 w-11 rounded-full object-cover ring-2 ring-neutral-200 dark:ring-neutral-700"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                    {userName}
                  </h3>
                  <span className="rounded-full bg-emerald-100 px-1.5 py-0.2 text-[9px] font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                    Active Session
                  </span>
                </div>
                <p className="text-xs text-neutral-500 truncate">{userEmail}</p>
              </div>
            </div>

            {/* Appearance Theme */}
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                Appearance
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    updatePreferences({ theme: "light" });
                    document.documentElement.classList.remove("dark");
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold transition-all ${
                    preferences.theme === "light"
                      ? "border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900"
                      : "border-neutral-200 hover:bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:text-neutral-300"
                  }`}
                >
                  <Sun className="h-4 w-4" />
                  <span>Linen Light</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    updatePreferences({ theme: "dark" });
                    document.documentElement.classList.add("dark");
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold transition-all ${
                    preferences.theme === "dark"
                      ? "border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900"
                      : "border-neutral-200 hover:bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:text-neutral-300"
                  }`}
                >
                  <Moon className="h-4 w-4" />
                  <span>Obsidian Dark</span>
                </button>
              </div>
            </div>

            {/* Calendar Rules */}
            <div className="space-y-3">
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                Calendar & Scheduling
              </label>

              <div className="flex items-center justify-between rounded-xl border border-neutral-100 p-3 dark:border-neutral-800/80">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                    Week Start Day
                  </span>
                  <p className="text-[11px] text-neutral-500">
                    Choose whether calendar starts on Monday or Sunday
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updatePreferences({
                      weekStartMonday: !preferences.weekStartMonday,
                    })
                  }
                  className="rounded-lg border border-neutral-200 px-3 py-1 text-xs font-medium text-neutral-800 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
                >
                  {preferences.weekStartMonday ? "Monday" : "Sunday"}
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-neutral-100 p-3 dark:border-neutral-800/80">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                    Default Priority
                  </span>
                  <p className="text-[11px] text-neutral-500">
                    Initial priority for newly created tasks
                  </p>
                </div>
                <select
                  value={preferences.defaultPriority}
                  onChange={(e) =>
                    updatePreferences({
                      defaultPriority: e.target.value as PriorityLevel,
                    })
                  }
                  className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                >
                  <option value="urgent">🔴 Urgent</option>
                  <option value="high">🟠 High</option>
                  <option value="medium">🔵 Medium</option>
                  <option value="low">🟢 Low</option>
                </select>
              </div>
            </div>

            {/* Google Calendar Mock Sync Status */}
            <div className="rounded-2xl border border-neutral-200/90 bg-neutral-50/50 p-4 space-y-3 dark:border-neutral-800 dark:bg-neutral-800/30">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    <RefreshCw className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                      Google Calendar Sync (Mock)
                    </h4>
                    <p className="text-[11px] text-neutral-500">
                      Bi-directional scheduling synchronization
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    updatePreferences({
                      autoSyncGoogle: !preferences.autoSyncGoogle,
                    })
                  }
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold border transition-colors ${
                    preferences.autoSyncGoogle
                      ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "border-neutral-300 bg-neutral-100 text-neutral-500 dark:border-neutral-700 dark:bg-neutral-800"
                  }`}
                >
                  {preferences.autoSyncGoogle ? "Connected" : "Paused"}
                </button>
              </div>
              <p className="text-[11px] text-neutral-400">
                Phase notice: Local mock state active for prototype evaluation. Real OAuth will integrate seamlessly in backend phase.
              </p>
            </div>

            {/* Maintenance & Reset */}
            <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-2">
              <button
                type="button"
                onClick={() => {
                  if (confirm("Reset workspace to initial demo tasks and lists?")) {
                    resetToDemoData();
                    setSettingsModalOpen(false);
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 px-4 py-2.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800 transition-colors"
              >
                <RotateCcw className="h-4 w-4 text-neutral-400" />
                <span>Reset to Clean Demo Data</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthenticated(false);
                  setSettingsModalOpen(false);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50/50 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-100/60 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-400 transition-colors"
              >
                <span>Sign Out & Preview Google Auth Screen</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
