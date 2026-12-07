"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { 
  Settings, 
  Moon, 
  Sun, 
  Laptop, 
  RotateCcw, 
  X,
  Smartphone,
  Globe,
  LogOut,
  Trash2,
  AlertTriangle,
  Bell,
  Send,
  CheckCircle
} from "lucide-react";
import { GoogleCalendarCard } from "./google-calendar-card";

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
    isDemo,
    signOut,
    deleteAccount,
    showToast,
    pushSubscriptionStatus,
    subscribeToPushNotifications,
    sendTestNotification,
    isOnline,
    pendingOfflineMutations,
    reconcileOfflineMutations,
  } = usePlanoraStore();

  const [isDeleting, setIsDeleting] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [isEnablingPush, setIsEnablingPush] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isSettingsModalOpen) {
        setSettingsModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSettingsModalOpen, setSettingsModalOpen]);

  if (!isSettingsModalOpen) return null;

  const timezones = [
    "America/New_York",
    "America/Chicago",
    "America/Los_Angeles",
    "Europe/London",
    "Europe/Paris",
    "Asia/Tokyo",
    "Asia/Dhaka",
    "UTC"
  ];

  const initials = userName
    ? userName
        .split(" ")
        .filter(Boolean)
        .map((n) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "PL";

  const handleSignOut = async () => {
    await signOut();
    setSettingsModalOpen(false);
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      "Are you sure you want to permanently delete your Planora account?\n\nThis action permanently deletes all your Planora tasks, custom lists, and preferences. It CANNOT be undone.\n\nNote: This affects only your Planora data and does NOT delete or alter your Google Account."
    );
    if (!confirmed) return;

    setIsDeleting(true);
    const result = await deleteAccount();
    setIsDeleting(false);

    if (result.success) {
      showToast("Planora account and data permanently deleted.");
      setSettingsModalOpen(false);
    } else {
      alert(result.error || "Failed to delete account. Please try again.");
    }
  };

  return (
    <AnimatePresence>
      <div 
        role="dialog" 
        aria-modal="true" 
        aria-label="Settings and Preferences"
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      >
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setSettingsModalOpen(false)}
          className="fixed inset-0 bg-neutral-900/40 backdrop-blur-xs dark:bg-black/60"
        />

        {/* Modal Dialog / Mobile Bottom Sheet */}
        <motion.div
          initial={{ opacity: 0, y: "100%" }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: "100%" }}
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
          className="relative z-10 w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border-t sm:border border-neutral-200 bg-white shadow-2xl overflow-hidden dark:border-neutral-800 dark:bg-neutral-900 pb-safe max-h-[88vh] flex flex-col"
        >
          {/* Mobile Drag Indicator */}
          <div className="flex sm:hidden justify-center pt-3 pb-1 shrink-0">
            <div className="h-1 w-10 rounded-full bg-neutral-300 dark:bg-neutral-700" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between border-b border-neutral-200/80 px-5 sm:px-6 py-3.5 sm:py-4 dark:border-neutral-800 shrink-0">
            <div className="flex items-center gap-2.5">
              <Settings className="h-5 w-5 text-neutral-700 dark:text-neutral-300" />
              <h2 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-neutral-100">
                Workspace Preferences
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSettingsModalOpen(false)}
              className="rounded-lg p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
              title="Close modal"
              aria-label="Close settings modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Content */}
          <div className="overflow-y-auto p-5 sm:p-6 space-y-5">
            {/* User Profile Overview */}
            <div className="flex items-center gap-3 rounded-2xl border border-neutral-200/80 bg-neutral-50/70 p-3.5 dark:border-neutral-800 dark:bg-neutral-800/40">
              {userAvatar ? (
                <Image
                  src={userAvatar}
                  alt={userName || "User Avatar"}
                  width={44}
                  height={44}
                  unoptimized
                  className="h-11 w-11 rounded-full object-cover shrink-0 border border-neutral-200 dark:border-neutral-700"
                />
              ) : (
                <div className="h-11 w-11 rounded-full bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 flex items-center justify-center font-bold text-sm shrink-0">
                  {initials}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-bold text-neutral-900 dark:text-neutral-100 truncate">
                    {userName || "Planora User"}
                  </h3>
                  {isDemo ? (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 shrink-0">
                      Local Demo
                    </span>
                  ) : (
                    <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[9px] font-bold text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 shrink-0">
                      Google Account
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-500 truncate">{userEmail || "No email attached"}</p>
              </div>
            </div>

            {/* Appearance Theme (Light / Dark / System) */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                Appearance & Theme
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    updatePreferences({ theme: "light" });
                    document.documentElement.classList.remove("dark");
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border p-2.5 text-xs font-semibold transition-all touch-target ${
                    preferences.theme === "light"
                      ? "border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900 shadow-xs"
                      : "border-neutral-200 hover:bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:text-neutral-300"
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  <span>Light</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    updatePreferences({ theme: "dark" });
                    document.documentElement.classList.add("dark");
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border p-2.5 text-xs font-semibold transition-all touch-target ${
                    preferences.theme === "dark"
                      ? "border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900 shadow-xs"
                      : "border-neutral-200 hover:bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:text-neutral-300"
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  <span>Dark</span>
                </button>

                <button
                  type="button"
                  onClick={() => updatePreferences({ theme: "system" })}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border p-2.5 text-xs font-semibold transition-all touch-target ${
                    preferences.theme === "system"
                      ? "border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900 shadow-xs"
                      : "border-neutral-200 hover:bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:text-neutral-300"
                  }`}
                >
                  <Laptop className="h-3.5 w-3.5" />
                  <span>System</span>
                </button>
              </div>
            </div>

            {/* Timezone Configuration */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                Timezone
              </label>
              <div className="relative">
                <select
                  aria-label="Select default timezone"
                  defaultValue="America/New_York"
                  className="w-full appearance-none rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-xs font-medium text-neutral-800 shadow-xs outline-none focus:border-neutral-900 dark:border-neutral-800 dark:bg-neutral-800 dark:text-neutral-200 dark:focus:border-neutral-100 cursor-pointer"
                >
                  {timezones.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz.replace("_", " ")}
                    </option>
                  ))}
                </select>
                <Globe className="pointer-events-none absolute right-3.5 top-3 h-3.5 w-3.5 text-neutral-400" />
              </div>
            </div>

            {/* Calendar & Week Configuration */}
            <div className="space-y-3 pt-2 border-t border-neutral-100 dark:border-neutral-800">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                Calendar & Schedule
              </label>

              {/* Start Week on Monday */}
              <label className="flex items-center justify-between rounded-xl border border-neutral-200/60 p-3 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50 cursor-pointer transition-colors">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                    Start week on Monday
                  </span>
                  <p className="text-[11px] text-neutral-500">
                    Align weekly calendar views to Monday rather than Sunday
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.weekStartMonday}
                  onChange={(e) => updatePreferences({ weekStartMonday: e.target.checked })}
                  className="h-4 w-4 rounded-sm border-neutral-300 text-neutral-900 focus:ring-0 cursor-pointer"
                />
              </label>

              {/* Compact Calendar Density */}
              <label className="flex items-center justify-between rounded-xl border border-neutral-200/60 p-3 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50 cursor-pointer transition-colors">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                    Compact calendar density
                  </span>
                  <p className="text-[11px] text-neutral-500">
                    Tighter hour-grid spacing for smaller laptop displays
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.compactCalendar}
                  onChange={(e) => updatePreferences({ compactCalendar: e.target.checked })}
                  className="h-4 w-4 rounded-sm border-neutral-300 text-neutral-900 focus:ring-0 cursor-pointer"
                />
              </label>

              {/* Interaction Sounds */}
              <label className="flex items-center justify-between rounded-xl border border-neutral-200/60 p-3 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50 cursor-pointer transition-colors">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                    Audio haptic feedback
                  </span>
                  <p className="text-[11px] text-neutral-500">
                    Subtle acoustic affirmation upon task completion
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.soundEnabled}
                  onChange={(e) => updatePreferences({ soundEnabled: e.target.checked })}
                  className="h-4 w-4 rounded-sm border-neutral-300 text-neutral-900 focus:ring-0 cursor-pointer"
                />
              </label>
            </div>

            {/* Mobile PWA & Standalone Display Info */}
            <div className="rounded-2xl border border-neutral-200/80 bg-neutral-50/70 p-4 space-y-2 dark:border-neutral-800 dark:bg-neutral-800/40">
              <div className="flex items-center gap-2 text-neutral-800 dark:text-neutral-200">
                <Smartphone className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h4 className="text-xs font-bold">iPhone PWA & Touch Architecture</h4>
              </div>
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                Planora supports standalone home screen installation with 44pt touch targets, bottom-safe viewports, and kinetic sheet gestures.
              </p>
            </div>

            {/* Smart Reminders & Web Push Notifications (Prompt 10) */}
            <div className="rounded-2xl border border-neutral-200/80 bg-neutral-50/70 p-4 space-y-3 dark:border-neutral-800 dark:bg-neutral-800/40">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-neutral-800 dark:text-neutral-200">
                  <Bell className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <h4 className="text-xs font-bold">Smart Reminders & Web Push</h4>
                </div>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    pushSubscriptionStatus === "granted"
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                      : pushSubscriptionStatus === "denied"
                      ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                      : "bg-neutral-200 text-neutral-700 dark:bg-neutral-700 dark:text-neutral-300"
                  }`}
                >
                  {pushSubscriptionStatus === "granted"
                    ? "Push Enabled"
                    : pushSubscriptionStatus === "denied"
                    ? "Push Denied"
                    : "Push Inactive"}
                </span>
              </div>

              <p className="text-[11px] text-neutral-500 leading-relaxed">
                Receive background reminder alerts before scheduled deadlines without needing an active browser tab. Timed tasks default to 24 hours prior; date-only items trigger at 09:00 AM on the previous day.
              </p>

              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                {pushSubscriptionStatus !== "granted" ? (
                  <button
                    type="button"
                    disabled={isEnablingPush || pushSubscriptionStatus === "denied"}
                    onClick={async () => {
                      setIsEnablingPush(true);
                      await subscribeToPushNotifications();
                      setIsEnablingPush(false);
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-indigo-600 bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    <span>{isEnablingPush ? "Requesting Permission..." : "Enable Browser Push"}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isEnablingPush}
                    onClick={async () => {
                      setIsEnablingPush(true);
                      await subscribeToPushNotifications();
                      setIsEnablingPush(false);
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 transition-colors cursor-pointer"
                  >
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Re-pair Push Subscription</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isSendingTest}
                  onClick={async () => {
                    setIsSendingTest(true);
                    await sendTestNotification();
                    setIsSendingTest(false);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 transition-colors cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5 text-neutral-400" />
                  <span>{isSendingTest ? "Sending..." : "Test Notification"}</span>
                </button>
              </div>

              <p className="text-[10px] text-neutral-400 dark:text-neutral-500 italic">
                * Browser push and Google notifications depend on OS permissions, network state, and provider delivery policies. No guaranteed audible alarms are promised.
              </p>
            </div>

            {/* Offline & PWA Readiness */}
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50/50 p-4 space-y-3 dark:border-neutral-800 dark:bg-neutral-900/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                    Offline & PWA Readiness
                  </span>
                </div>
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  isOnline 
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                    : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                }`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${isOnline ? "bg-emerald-500" : "bg-amber-500"}`} />
                  {isOnline ? "Online Connected" : "Offline Mode"}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-neutral-600 dark:text-neutral-400 pt-1">
                <span>Account Offline Outbox</span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                    {pendingOfflineMutations === 0 ? "All changes synced" : `${pendingOfflineMutations} pending`}
                  </span>
                  {pendingOfflineMutations > 0 && isOnline && (
                    <button
                      type="button"
                      onClick={() => reconcileOfflineMutations()}
                      className="px-2 py-0.5 text-[10px] font-bold bg-neutral-200 hover:bg-neutral-300 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 rounded cursor-pointer transition-colors"
                    >
                      Sync Now
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Google Calendar Synchronization */}
            <GoogleCalendarCard />

            {/* Maintenance & Account Actions */}
            <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-3">
              {isDemo && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Reset workspace to initial demo tasks and lists?")) {
                      resetToDemoData();
                      setSettingsModalOpen(false);
                    }
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 px-4 py-2.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800 transition-colors touch-target"
                >
                  <RotateCcw className="h-4 w-4 text-neutral-400" />
                  <span>Reset Demo Data</span>
                </button>
              )}

              {/* Sign Out Button */}
              <button
                type="button"
                id="btn-settings-sign-out"
                onClick={handleSignOut}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700 transition-colors touch-target cursor-pointer"
              >
                <LogOut className="h-4 w-4 text-neutral-400" />
                <span>{isDemo ? "Exit Demo Session" : "Sign Out of Planora"}</span>
              </button>

              {/* Explicit Planora Account Deletion (Danger Zone) */}
              <div className="rounded-2xl border border-red-200 bg-red-50/40 p-4 space-y-3 dark:border-red-900/40 dark:bg-red-950/20">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-bold text-red-900 dark:text-red-200">
                      Delete Planora Account & Data
                    </h4>
                    <p className="text-[11px] text-red-800/80 dark:text-red-300/80 mt-1 leading-relaxed">
                      Permanently destroys all your tasks, custom lists, subtasks, and preferences stored in Planora.
                      <span className="font-semibold block mt-0.5">
                        This operation affects only Planora and will NOT delete or modify your Google Account.
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  id="btn-settings-delete-account"
                  onClick={handleDeleteAccount}
                  disabled={isDeleting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-300 bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>{isDeleting ? "Deleting Account..." : "Permanently Delete Planora Account"}</span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
