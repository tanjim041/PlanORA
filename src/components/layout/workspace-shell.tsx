"use client";

import React, { useEffect } from "react";
import { usePlanoraStore } from "@/store/use-planora-store";
import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { MobileNav } from "./mobile-nav";
import { MobileFab } from "../tasks/mobile-fab";
import { Toast } from "../ui/toast";
import { TaskDetailSheet } from "../tasks/task-detail-sheet";
import { CreateTaskModal } from "../tasks/create-task-modal";
import { CommandPalette } from "./command-palette";
import { NotificationCenter } from "../notifications/notification-center";
import { SettingsModal } from "../settings/settings-modal";
import { ShortcutsModal } from "../ui/shortcuts-modal";
import { GoogleAuthModal } from "../auth/google-auth-modal";
import { useRouter } from "next/navigation";
import { supabaseAuthService } from "@/services/supabase/supabase-auth-service";

interface WorkspaceShellProps {
  children: React.ReactNode;
  activeRouteId?: string;
}

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  children,
  activeRouteId,
}) => {
  const {
    isAuthenticated,
    setActiveView,
    setCreateModalOpen,
    preferences,
    initFromStorage,
  } = usePlanoraStore();

  const router = useRouter();

  // Safely hydrate from storage and sync real-time session
  useEffect(() => {
    initFromStorage();
    const unsubscribe = supabaseAuthService.onSessionChange((session) => {
      usePlanoraStore.getState().setSession(session);
    });
    return () => {
      unsubscribe();
    };
  }, [initFromStorage]);

  // Sync active view from route if provided
  useEffect(() => {
    if (activeRouteId) {
      setActiveView(activeRouteId);
    }
  }, [activeRouteId, setActiveView]);

  // Apply theme class to document & dynamically track OS appearance changes
  useEffect(() => {
    if (typeof document === "undefined") return;

    if (preferences.theme === "dark") {
      document.documentElement.classList.add("dark");
    } else if (preferences.theme === "light") {
      document.documentElement.classList.remove("dark");
    } else {
      const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      const applySystemTheme = (e: MediaQueryList | MediaQueryListEvent) => {
        if (e.matches) {
          document.documentElement.classList.add("dark");
        } else {
          document.documentElement.classList.remove("dark");
        }
      };

      applySystemTheme(mediaQuery);

      mediaQuery.addEventListener("change", applySystemTheme);
      return () => {
        mediaQuery.removeEventListener("change", applySystemTheme);
      };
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
        router.push("/my-day");
      } else if (e.key.toLowerCase() === "m" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        router.push("/calendar");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [router, setCreateModalOpen]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#FBFBF9] text-[#191C1A] dark:bg-[#111412] dark:text-[#F5F7F4] font-sans antialiased">
      {/* Skip to Main Content Link for Screen Readers & Keyboard Users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-neutral-900 focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-white dark:focus:bg-neutral-100 dark:focus:text-neutral-950 focus:shadow-xl focus:outline-none"
      >
        Skip to main content
      </a>

      {/* Google Auth Modal (when not authenticated in demo session) */}
      {!isAuthenticated && <GoogleAuthModal />}

      {/* Desktop Persistent Sidebar */}
      <Sidebar />

      {/* Main Workspace Frame */}
      <div className="flex flex-1 flex-col overflow-hidden min-w-0">
        <Header />

        {/* View Content Canvas with Safe Bottom Padding */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 overflow-y-auto pb-24 lg:pb-8 focus:outline-none"
        >
          {children}
        </main>
      </div>

      {/* Mobile Floating Action Button */}
      <MobileFab />

      {/* Global Undo Toast */}
      <Toast />

      {/* Task Details Sheet */}
      <TaskDetailSheet />

      {/* Modals & Command Palettes */}
      <CreateTaskModal />
      <CommandPalette />
      <NotificationCenter />
      <SettingsModal />
      <ShortcutsModal />

      {/* Mobile Bottom Navigation */}
      <MobileNav />
    </div>
  );
};
