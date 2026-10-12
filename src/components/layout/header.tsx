"use client";

import React, { useState } from "react";
import { usePlanoraStore } from "@/store/use-planora-store";
import { format } from "date-fns";
import { 
  Search, 
  Plus, 
  Bell, 
  Sun, 
  Moon, 
  Menu, 
  RefreshCw, 
  Command, 
  LogOut, 
  Settings as SettingsIcon,
  CheckCircle2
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
    setAuthenticated,
    isMobileNavOpen,
    setMobileNavOpen,
  } = usePlanoraStore();

  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;
  const todayFormatted = format(new Date(), "EEEE, MMM d");

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-neutral-200/80 bg-white/90 px-4 backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-950/90 md:px-8">
      {/* Left: Mobile Menu + Date heading */}
      <div className="flex items-center gap-3">
        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMobileNavOpen(!isMobileNavOpen)}
          className="rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100 lg:hidden dark:text-neutral-400 dark:hover:bg-neutral-800"
          aria-label="Toggle navigation"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="hidden sm:block">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            Current Workspace
          </div>
          <div className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
            {todayFormatted}
          </div>
        </div>
      </div>

      {/* Center: Command Search Bar */}
      <div className="flex-1 max-w-md mx-4">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex w-full items-center justify-between rounded-xl border border-neutral-200/90 bg-neutral-50/70 px-3.5 py-1.5 text-xs text-neutral-400 hover:border-neutral-300 hover:bg-neutral-100/60 dark:border-neutral-800 dark:bg-neutral-900/60 dark:text-neutral-500 dark:hover:border-neutral-700 transition-all"
        >
          <div className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-neutral-400" />
            <span className="truncate">Search tasks, dates, tags...</span>
          </div>
          <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-neutral-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-neutral-500 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-400">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2 md:gap-3">
        {/* Fast Quick Add Button */}
        <button
          type="button"
          onClick={() => setCreateModalOpen(true)}
          className="flex items-center gap-1.5 rounded-xl bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200 transition-all press-scale"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">New Task</span>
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
            className="flex items-center gap-2 rounded-full ring-2 ring-neutral-200/80 transition-all hover:ring-neutral-400 dark:ring-neutral-700"
          >
            <img
              src={userAvatar}
              alt={userName}
              className="h-8 w-8 rounded-full object-cover"
            />
          </button>

          {/* Profile Dropdown Menu */}
          {isProfileOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-neutral-200 bg-white p-2 shadow-xl dark:border-neutral-800 dark:bg-neutral-900 z-50">
              <div className="border-b border-neutral-100 px-3 py-2 dark:border-neutral-800">
                <p className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                  {userName}
                </p>
                <p className="text-[11px] text-neutral-400 truncate">
                  {userEmail}
                </p>
              </div>

              <div className="py-1 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsProfileOpen(false);
                    setSettingsModalOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  <SettingsIcon className="h-3.5 w-3.5" />
                  <span>Preferences & Sync</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsProfileOpen(false);
                    setAuthenticated(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out (Preview Auth)</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
