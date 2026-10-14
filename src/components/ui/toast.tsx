"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { RotateCcw, X, CheckCircle2 } from "lucide-react";

export const Toast: React.FC = () => {
  const { toast, clearToast } = usePlanoraStore();

  if (!toast) return null;

  return (
    <AnimatePresence>
      <div className="fixed bottom-20 lg:bottom-6 left-0 right-0 z-50 flex justify-center px-4 pointer-events-none">
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.95 }}
          transition={{ type: "spring", stiffness: 400, damping: 28 }}
          className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-neutral-800/90 bg-neutral-900/95 px-4 py-3 text-white shadow-2xl backdrop-blur-md dark:border-neutral-700/80 dark:bg-neutral-800/95 max-w-sm w-full"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span className="flex-1 text-xs font-medium text-neutral-200 truncate">
            {toast.message}
          </span>

          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={() => {
                toast.onAction?.();
                clearToast();
              }}
              className="flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-white/25 transition-colors press-scale"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{toast.actionLabel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={clearToast}
            className="rounded-lg p-1 text-neutral-400 hover:text-white transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
