"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Keyboard, X } from "lucide-react";

interface ShortcutItem {
  keys: string[];
  description: string;
}

const SHORTCUT_GROUPS: { category: string; shortcuts: ShortcutItem[] }[] = [
  {
    category: "Navigation",
    shortcuts: [
      { keys: ["D"], description: "Navigate to My Day" },
      { keys: ["M"], description: "Open Month Calendar" },
      { keys: ["W"], description: "Open Week Schedule" },
      { keys: ["⌘", "K"], description: "Open Command Palette / Search" },
    ],
  },
  {
    category: "Task Actions",
    shortcuts: [
      { keys: ["C"], description: "Create New Task" },
      { keys: ["Enter"], description: "Save Task in Composer" },
      { keys: ["Esc"], description: "Close Active Sheet / Modal" },
    ],
  },
  {
    category: "Help & Settings",
    shortcuts: [
      { keys: ["?"], description: "Open Keyboard Shortcuts" },
    ],
  },
];

export const ShortcutsModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);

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

      if (e.key === "?" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 bg-neutral-900/40 backdrop-blur-xs dark:bg-black/60"
        />

        {/* Modal Content */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.16 }}
          className="relative z-10 w-full max-w-md rounded-2xl border border-neutral-200 bg-white shadow-2xl overflow-hidden dark:border-neutral-800 dark:bg-neutral-900 p-6 space-y-5"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3 dark:border-neutral-800">
            <div className="flex items-center gap-2">
              <Keyboard className="h-5 w-5 text-neutral-600 dark:text-neutral-400" />
              <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100 font-sans">
                Keyboard Shortcuts
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-lg p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Groups */}
          <div className="space-y-4 max-h-[60vh] overflow-y-auto">
            {SHORTCUT_GROUPS.map((group) => (
              <div key={group.category} className="space-y-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                  {group.category}
                </h3>
                <div className="space-y-1.5">
                  {group.shortcuts.map((sc) => (
                    <div
                      key={sc.description}
                      className="flex items-center justify-between text-xs py-1"
                    >
                      <span className="text-neutral-700 dark:text-neutral-300 font-medium">
                        {sc.description}
                      </span>
                      <div className="flex items-center gap-1">
                        {sc.keys.map((k) => (
                          <kbd
                            key={k}
                            className="inline-flex min-w-[22px] items-center justify-center rounded-md border border-neutral-200 bg-neutral-100 px-1.5 py-0.5 text-[11px] font-semibold text-neutral-800 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 shadow-xs"
                          >
                            {k}
                          </kbd>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-neutral-100 pt-3 text-center dark:border-neutral-800">
            <span className="text-[11px] text-neutral-400">
              Press <kbd className="font-semibold text-neutral-600 dark:text-neutral-300">?</kbd> anywhere to view this reference
            </span>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
