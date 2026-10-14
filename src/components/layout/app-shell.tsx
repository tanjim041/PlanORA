"use client";

import React, { useEffect } from "react";
import { usePlanoraStore } from "@/store/use-planora-store";
import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { MobileNav } from "./mobile-nav";
import { MobileFab } from "../tasks/mobile-fab";
import { Toast } from "../ui/toast";
import { MyDayView } from "../my-day/my-day-view";
import { TaskListView } from "../tasks/task-list-view";
import { MonthCalendarView } from "../calendar/month-calendar-view";
import { WeekCalendarView } from "../calendar/week-calendar-view";
import { DayScheduleView } from "../calendar/day-schedule-view";
import { SplitView } from "../calendar/split-view";
import { TaskDetailSheet } from "../tasks/task-detail-sheet";
import { CreateTaskModal } from "../tasks/create-task-modal";
import { CommandPalette } from "./command-palette";
import { NotificationCenter } from "../notifications/notification-center";
import { SettingsModal } from "../settings/settings-modal";
import { GoogleAuthModal } from "../auth/google-auth-modal";

export const AppShell: React.FC = () => {
  const {
    isAuthenticated,
    activeView,
    setActiveView,
    setCreateModalOpen,
    preferences,
  } = usePlanoraStore();

  // Apply saved theme class to document
  useEffect(() => {
    if (typeof document !== "undefined") {
      if (preferences.theme === "dark") {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    }
  }, [preferences.theme]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        return;
      }

      if (e.key.toLowerCase() === "c" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setCreateModalOpen(true);
      } else if (e.key.toLowerCase() === "d" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setActiveView("my-day");
      } else if (e.key.toLowerCase() === "m" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setActiveView("calendar-month");
      } else if (e.key.toLowerCase() === "w" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setActiveView("calendar-week");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setActiveView, setCreateModalOpen]);

  // Render active view
  const renderView = () => {
    switch (activeView) {
      case "my-day":
        return <MyDayView />;
      case "calendar-month":
        return <MonthCalendarView />;
      case "calendar-week":
        return <WeekCalendarView />;
      case "calendar-day":
        return <DayScheduleView />;
      case "split":
        return <SplitView />;
      default:
        return <TaskListView viewId={activeView} />;
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#FBFBF9] text-[#191C1A] dark:bg-[#111412] dark:text-[#F5F7F4] font-sans antialiased">
      {/* Google Auth Modal (when logged out) */}
      {!isAuthenticated && <GoogleAuthModal />}

      {/* Persistent Sidebar (Desktop) */}
      <Sidebar />

      {/* Main Workspace Frame */}
      <div className="flex flex-1 flex-col overflow-hidden min-w-0">
        <Header />

        {/* View Content Canvas with Safe Bottom Padding for Mobile Nav */}
        <main className="flex-1 overflow-y-auto pb-24 lg:pb-8">
          {renderView()}
        </main>
      </div>

      {/* Mobile Floating Action Button */}
      <MobileFab />

      {/* Global Undo Toast */}
      <Toast />

      {/* Task Details Sheet */}
      <TaskDetailSheet />

      {/* Global Modals & Command Palettes */}
      <CreateTaskModal />
      <CommandPalette />
      <NotificationCenter />
      <SettingsModal />

      {/* Mobile Bottom Navigation (5 tabs) */}
      <MobileNav />
    </div>
  );
};
