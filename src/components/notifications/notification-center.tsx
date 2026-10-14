"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { 
  Bell, 
  Clock, 
  AlertCircle, 
  Calendar, 
  RefreshCw, 
  X,
  CheckCheck
} from "lucide-react";

export const NotificationCenter: React.FC = () => {
  const {
    notifications,
    isNotificationsOpen,
    setNotificationsOpen,
    markNotificationRead,
    markAllNotificationsRead,
    setSelectedTaskId,
  } = usePlanoraStore();

  if (!isNotificationsOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  const getIcon = (type: string) => {
    switch (type) {
      case "reminder":
        return <Clock className="h-4 w-4 text-blue-500" />;
      case "overdue":
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      case "deadline":
        return <Calendar className="h-4 w-4 text-amber-500" />;
      case "sync":
        return <RefreshCw className="h-4 w-4 text-emerald-500" />;
      default:
        return <Bell className="h-4 w-4 text-neutral-500" />;
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex justify-end">
        {/* Soft Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setNotificationsOpen(false)}
          className="fixed inset-0 bg-neutral-900/20 backdrop-blur-xs dark:bg-black/40"
        />

        {/* Flyout Drawer */}
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Notification Center"
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", stiffness: 350, damping: 32 }}
          className="relative z-10 flex h-full w-full max-w-sm flex-col border-l border-neutral-200 bg-white shadow-2xl dark:border-neutral-800 dark:bg-neutral-900"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-neutral-200/80 px-5 py-4 dark:border-neutral-800">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-neutral-700 dark:text-neutral-300" />
              <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                Notifications ({unreadCount} unread)
              </h2>
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="rounded-lg p-1.5 text-xs text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-800"
                  title="Mark all as read"
                >
                  <CheckCheck className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setNotificationsOpen(false)}
                className="rounded-lg p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {notifications.map((item) => (
              <div
                key={item.id}
                onClick={() => {
                  markNotificationRead(item.id);
                  if (item.taskId) {
                    setSelectedTaskId(item.taskId);
                    setNotificationsOpen(false);
                  }
                }}
                className={`group flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition-all ${
                  !item.read
                    ? "border-neutral-200 bg-neutral-50/80 dark:border-neutral-700 dark:bg-neutral-800/60"
                    : "border-transparent hover:bg-neutral-50 dark:hover:bg-neutral-800/40 opacity-70"
                }`}
              >
                <div className="mt-0.5 shrink-0">{getIcon(item.type)}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                      {item.title}
                    </h3>
                    <span className="text-[10px] text-neutral-400 font-mono">
                      {item.timestamp}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-300">
                    {item.message}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-neutral-100 p-3 text-center dark:border-neutral-800">
            <span className="text-[11px] text-neutral-400">
              Mock Notification Delivery Active
            </span>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
