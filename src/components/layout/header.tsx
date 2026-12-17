"use client";

import React, { useState } from "react";
import Image from "next/image";
import { usePlanoraStore } from "@/store/use-planora-store";
import { format } from "date-fns";
import { 
  Search, 
  Plus, 
  Bell, 
  Sun, 
  Moon, 
  LogOut, 
  Settings as SettingsIcon
} from "lucide-react";

export const Header: React.FC = () => {
  const {
    notifications,
    isNotificationsOpen,
    setNotificationsOpen,
    setCreateModalOpen,
    setCommandPaletteOpen,
    setSettingsModalOpen,
    preferences,
    toggleTheme,
    userName,
    userEmail,
    userAvatar,
    isDemo,
    signOut,
  } = usePlanoraStore();

  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;
  const todayFormatted = format(new Date(), "EEEE, MMM d");

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-neutral-200/80 bg-white/90 px-4 backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-950/90 md:px-8">
      {/* Left: Mobile Brand & Date */}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900">
            <span className="text-xs font-bold font-serif">P</span>
          </div>
          <div>
            <div className="text-[11px] font-bold text-neutral-900 dark:text-neutral-100 sm:hidden">
              Planora
            </div>
            <div className="hidden sm:block">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                Workspace
              </div>
              <div className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                {todayFormatted}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Center: Command Search Bar */}
      <div className="flex-1 max-w-xs sm:max-w-sm md:max-w-md mx-2 sm:mx-4">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex w-full items-center justify-between rounded-xl border border-neutral-200/90 bg-neutral-50/70 px-2.5 sm:px-3.5 py-1.5 text-xs text-neutral-400 hover:border-neutral-300 hover:bg-neutral-100/60 dark:border-neutral-800 dark:bg-neutral-900/60 dark:text-neutral-500 dark:hover:border-neutral-700 transition-all touch-target"
        >
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Search className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
            <span className="truncate text-[11px] sm:text-xs">Search...</span>
          </div>
          <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-neutral-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-neutral-500 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-400">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2 md:gap-3">
        {/* Fast Quick Add Button (Desktop / Tablet; mobile uses MobileFab) */}
        <button
          type="button"
          onClick={() => setCreateModalOpen(true)}
          className="hidden md:flex items-center gap-1.5 rounded-xl bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200 transition-all press-scale"
        >
          <Plus className="h-4 w-4" />
          <span>New Task</span>
        </button>

        {/* Notifications Bell */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setNotificationsOpen(!isNotificationsOpen)}
            className="relative rounded-xl p-2 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-800 transition-colors"
            title="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-2 w-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-neutral-900" />
            )}
          </button>
        </div>

        {/* Theme Switcher */}
        <button
          type="button"
          onClick={toggleTheme}
          className="rounded-xl p-2 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-800 transition-colors"
          title="Toggle theme"
        >
          {preferences.theme === "dark" ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-neutral-600" />
          )}
        </button>

        {/* Profile Avatar & Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            className="flex items-center gap-2 rounded-full ring-2 ring-neutral-200/80 transition-all hover:ring-neutral-400 dark:ring-neutral-700 cursor-pointer"
            aria-label="Open profile menu"
          >
            {userAvatar ? (
              <Image
                src={userAvatar}
                alt={userName || "User Avatar"}
                width={32}
                height={32}
                unoptimized
                className="h-8 w-8 rounded-full object-cover"
              />
            ) : (
              <div className="h-8 w-8 rounded-full bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 flex items-center justify-center font-bold text-xs">
                {userName ? userName.slice(0, 2).toUpperCase() : "PL"}
              </div>
            )}
          </button>

          {/* Profile Dropdown Menu */}
          {isProfileOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-neutral-200 bg-white p-2 shadow-xl dark:border-neutral-800 dark:bg-neutral-900 z-50">
              <div className="border-b border-neutral-100 px-3 py-2 dark:border-neutral-800">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-neutral-900 dark:text-neutral-100 truncate">
                    {userName || "Planora User"}
                  </p>
                  <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full ${
                    isDemo 
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                      : "bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300"
                  }`}>
                    {isDemo ? "Demo" : "Google"}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-400 truncate mt-0.5">
                  {userEmail || "No email"}
                </p>
              </div>

              <div className="py-1 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsProfileOpen(false);
                    setSettingsModalOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:text-neutral-300 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  <SettingsIcon className="h-3.5 w-3.5" />
                  <span>Preferences & Settings</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    setIsProfileOpen(false);
                    await signOut();
                    if (typeof window !== "undefined") {
                      window.location.href = "/login";
                    }
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{isDemo ? "Exit Demo Session" : "Sign Out"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
