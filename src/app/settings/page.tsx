"use client";

import React, { useState } from "react";
import Image from "next/image";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { usePlanoraStore } from "@/store/use-planora-store";
import { 
  Settings, 
  Moon, 
  Sun, 
  Laptop, 
  RotateCcw, 
  Smartphone, 
  Globe, 
  LogOut, 
  Trash2, 
  AlertTriangle 
} from "lucide-react";
import { useRouter } from "next/navigation";
import { GoogleCalendarCard } from "@/components/settings/google-calendar-card";

export default function SettingsRoutePage() {
  const {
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
  } = usePlanoraStore();

  const [isDeleting, setIsDeleting] = useState(false);
  const router = useRouter();

  const timezones = [
    "America/New_York",
    "America/Chicago",
    "America/Los_Angeles",
    "Europe/London",
    "Europe/Paris",
    "Asia/Tokyo",
    "Asia/Dhaka",
    "UTC",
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
    router.push("/login");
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
      router.push("/login");
    } else {
      alert(result.error || "Failed to delete account. Please try again.");
    }
  };

  return (
    <WorkspaceShell activeRouteId="settings">
      <div className="mx-auto max-w-2xl px-4 py-6 md:px-8 space-y-6">
        {/* Header */}
        <div className="border-b border-neutral-200/80 pb-4 dark:border-neutral-800">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            <Settings className="h-4 w-4" />
            <span>Preferences</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 font-sans">
            Workspace Settings
          </h1>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            Configure appearance, calendar behavior, audio feedback, and account preferences.
          </p>
        </div>

        {/* User Profile Overview */}
        <div className="flex items-center gap-4 rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-xs dark:border-neutral-800 dark:bg-neutral-900">
          {userAvatar ? (
            <Image
              src={userAvatar}
              alt={userName || "User Avatar"}
              width={48}
              height={48}
              unoptimized
              className="h-12 w-12 rounded-full object-cover shrink-0 border border-neutral-200 dark:border-neutral-700"
            />
          ) : (
            <div className="h-12 w-12 rounded-full bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 flex items-center justify-center font-bold text-sm shrink-0">
              {initials}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 truncate">
                {userName || "Planora User"}
              </h2>
              {isDemo ? (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 shrink-0">
                  Local Demo
                </span>
              ) : (
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[9px] font-bold text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 shrink-0">
                  Google Verified
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-500 truncate mt-0.5">
              {userEmail || "No email attached"}
            </p>
          </div>
        </div>

        {/* Appearance Theme */}
        <div className="space-y-3 rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-neutral-900">
          <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            Appearance & Theme
          </label>
          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => {
                updatePreferences({ theme: "light" });
                document.documentElement.classList.remove("dark");
              }}
              className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold transition-all touch-target cursor-pointer ${
                preferences.theme === "light"
                  ? "border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900 shadow-xs"
                  : "border-neutral-200 hover:bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:text-neutral-300"
              }`}
            >
              <Sun className="h-4 w-4" />
              <span>Light</span>
            </button>

            <button
              type="button"
              onClick={() => {
                updatePreferences({ theme: "dark" });
                document.documentElement.classList.add("dark");
              }}
              className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold transition-all touch-target cursor-pointer ${
                preferences.theme === "dark"
                  ? "border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900 shadow-xs"
                  : "border-neutral-200 hover:bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:text-neutral-300"
              }`}
            >
              <Moon className="h-4 w-4" />
              <span>Dark</span>
            </button>

            <button
              type="button"
              onClick={() => updatePreferences({ theme: "system" })}
              className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold transition-all touch-target cursor-pointer ${
                preferences.theme === "system"
                  ? "border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900 shadow-xs"
                  : "border-neutral-200 hover:bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:text-neutral-300"
              }`}
            >
              <Laptop className="h-4 w-4" />
              <span>System</span>
            </button>
          </div>
        </div>

        {/* Timezone Configuration */}
        <div className="space-y-3 rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-neutral-900">
          <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            Default Timezone
          </label>
          <div className="relative">
            <select
              aria-label="Select default timezone"
              defaultValue="America/New_York"
              className="w-full appearance-none rounded-xl border border-neutral-200 bg-white px-4 py-3 text-xs font-medium text-neutral-800 shadow-xs outline-none focus:border-neutral-900 dark:border-neutral-800 dark:bg-neutral-800 dark:text-neutral-200 dark:focus:border-neutral-100 cursor-pointer"
            >
              {timezones.map((tz) => (
                <option key={tz} value={tz}>
                  {tz.replace("_", " ")}
                </option>
              ))}
            </select>
            <Globe className="pointer-events-none absolute right-4 top-3.5 h-4 w-4 text-neutral-400" />
          </div>
        </div>

        {/* Calendar & Week Configuration */}
        <div className="space-y-4 rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-neutral-900">
          <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            Calendar & Scheduling Options
          </label>

          <label className="flex items-center justify-between rounded-xl border border-neutral-200/60 p-3 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50 cursor-pointer transition-colors">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                Start week on Monday
              </span>
              <p className="text-[11px] text-neutral-500">
                Align calendar views to Monday instead of Sunday
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.weekStartMonday}
              onChange={(e) => updatePreferences({ weekStartMonday: e.target.checked })}
              className="h-4 w-4 rounded-sm border-neutral-300 text-neutral-900 focus:ring-0 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-neutral-200/60 p-3 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50 cursor-pointer transition-colors">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                Compact calendar grid
              </span>
              <p className="text-[11px] text-neutral-500">
                Reduce grid height for dense overview
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.compactCalendar}
              onChange={(e) => updatePreferences({ compactCalendar: e.target.checked })}
              className="h-4 w-4 rounded-sm border-neutral-300 text-neutral-900 focus:ring-0 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-neutral-200/60 p-3 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50 cursor-pointer transition-colors">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                Audio completion feedback
              </span>
              <p className="text-[11px] text-neutral-500">
                Play subtle chime upon completing tasks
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

        {/* Mobile PWA & Touch Info */}
        <div className="rounded-2xl border border-neutral-200/80 bg-neutral-50/70 p-5 space-y-2 dark:border-neutral-800 dark:bg-neutral-800/40">
          <div className="flex items-center gap-2 text-neutral-800 dark:text-neutral-200">
            <Smartphone className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h4 className="text-xs font-bold">iPhone PWA & Touch Architecture</h4>
          </div>
          <p className="text-xs text-neutral-500 leading-relaxed">
            Planora supports standalone iOS home-screen installation with safe-area spacing and kinetic gesture sheets.
          </p>
        </div>

        {/* Google Calendar Synchronization */}
        <GoogleCalendarCard />

        {/* Maintenance & Account Actions */}
        <div className="space-y-3 pt-2">
          {isDemo && (
            <button
              type="button"
              onClick={() => {
                if (confirm("Reset workspace to initial demo tasks and lists?")) {
                  resetToDemoData();
                  showToast("Workspace reset to initial demo data");
                }
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700 transition-colors touch-target shadow-xs cursor-pointer"
            >
              <RotateCcw className="h-4 w-4 text-neutral-400" />
              <span>Reset Demo Workspace Data</span>
            </button>
          )}

          {/* Sign Out Button */}
          <button
            type="button"
            id="btn-settings-route-sign-out"
            onClick={handleSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-3 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700 transition-colors touch-target shadow-xs cursor-pointer"
          >
            <LogOut className="h-4 w-4 text-neutral-400" />
            <span>{isDemo ? "Exit Demo Session" : "Sign Out of Planora"}</span>
          </button>

          {/* Account Deletion (Danger Zone) */}
          <div className="rounded-2xl border border-red-200 bg-red-50/40 p-5 space-y-3 dark:border-red-900/40 dark:bg-red-950/20">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-red-900 dark:text-red-200">
                  Delete Planora Account & Data
                </h4>
                <p className="text-xs text-red-800/80 dark:text-red-300/80 mt-1 leading-relaxed">
                  Permanently destroys all your tasks, custom lists, and preferences stored in Planora.
                  <span className="font-semibold block mt-0.5">
                    This operation affects only Planora and will NOT delete or modify your Google Account.
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              id="btn-settings-route-delete-account"
              onClick={handleDeleteAccount}
              disabled={isDeleting}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-300 bg-red-600 px-4 py-3 text-xs font-bold text-white shadow-xs hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" />
              <span>{isDeleting ? "Deleting Account..." : "Permanently Delete Planora Account"}</span>
            </button>
          </div>
        </div>
      </div>
    </WorkspaceShell>
  );
}
