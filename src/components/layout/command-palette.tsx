"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { 
  Search, 
  Sun, 
  Inbox, 
  Calendar, 
  Plus, 
  Moon, 
  X,
  Columns2
} from "lucide-react";

export const CommandPalette: React.FC = () => {
  const {
    isCommandPaletteOpen,
    setCommandPaletteOpen,
    tasks,
    setActiveView,
    setSelectedTaskId,
    setCreateModalOpen,
    toggleTheme,
  } = usePlanoraStore();

  const [search, setSearch] = useState("");

  // Keyboard shortcut listener for Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen(!isCommandPaletteOpen);
      } else if (e.key === "Escape" && isCommandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isCommandPaletteOpen, setCommandPaletteOpen]);

  if (!isCommandPaletteOpen) return null;

  const filteredTasks = tasks.filter((t) =>
    t.title.toLowerCase().includes(search.toLowerCase())
  );

  const commandActions = [
    {
      id: "new-task",
      label: "Create New Task",
      icon: Plus,
      action: () => {
        setCommandPaletteOpen(false);
        setCreateModalOpen(true);
      },
    },
    {
      id: "view-my-day",
      label: "Go to My Day",
      icon: Sun,
      action: () => {
        setActiveView("my-day");
        setCommandPaletteOpen(false);
      },
    },
    {
      id: "view-inbox",
      label: "Go to Inbox",
      icon: Inbox,
      action: () => {
        setActiveView("inbox");
        setCommandPaletteOpen(false);
      },
    },
    {
      id: "view-month",
      label: "Open Month Calendar",
      icon: Calendar,
      action: () => {
        setActiveView("calendar-month");
        setCommandPaletteOpen(false);
      },
    },
    {
      id: "view-split",
      label: "Open Split View (Tasks + Calendar)",
      icon: Columns2,
      action: () => {
        setActiveView("split");
        setCommandPaletteOpen(false);
      },
    },
    {
      id: "toggle-dark",
      label: "Toggle Dark / Light Theme",
      icon: Moon,
      action: () => {
        toggleTheme();
        setCommandPaletteOpen(false);
      },
    },
  ];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setCommandPaletteOpen(false)}
          className="fixed inset-0 bg-neutral-900/40 backdrop-blur-xs dark:bg-black/60"
        />

        {/* Modal Window */}
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Command Palette"
          initial={{ opacity: 0, scale: 0.95, y: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: -10 }}
          transition={{ duration: 0.15 }}
          className="relative z-10 w-full max-w-lg rounded-2xl border border-neutral-200 bg-white shadow-2xl overflow-hidden dark:border-neutral-800 dark:bg-neutral-900"
        >
          {/* Search Input Bar */}
          <div className="flex items-center gap-3 border-b border-neutral-100 px-4 py-3 dark:border-neutral-800">
            <Search className="h-4 w-4 text-neutral-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Type a command or search tasks..."
              aria-label="Search tasks and commands"
              autoFocus
              className="flex-1 bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none dark:text-neutral-100 font-medium"
            />
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(false)}
              aria-label="Close command palette"
              className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto p-2 space-y-3">
            {/* Quick Actions */}
            <div>
              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                Navigation & Actions
              </div>
              <div className="space-y-0.5">
                {commandActions.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.action}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800 text-left transition-colors"
                    >
                      <Icon className="h-4 w-4 text-neutral-500" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Matching Tasks */}
            {search.trim() && (
              <div>
                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                  Matching Tasks ({filteredTasks.length})
                </div>
                <div className="space-y-0.5">
                  {filteredTasks.slice(0, 5).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setSelectedTaskId(t.id);
                        setCommandPaletteOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800 text-left"
                    >
                      <span className="truncate">{t.title}</span>
                      <span className="text-[10px] text-neutral-400 font-mono">
                        {t.priority}
                      </span>
                    </button>
                  ))}
                  {filteredTasks.length === 0 && (
                    <div className="px-3 py-2 text-xs text-neutral-400">
                      No matching tasks found.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
