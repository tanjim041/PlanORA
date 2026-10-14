"use client";

import React from "react";
import { motion } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { Plus } from "lucide-react";

export const MobileFab: React.FC = () => {
  const { setCreateModalOpen } = usePlanoraStore();

  return (
    <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] right-4 z-30 lg:hidden pointer-events-none">
      <motion.button
        type="button"
        onClick={() => setCreateModalOpen(true)}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.92 }}
        transition={{ type: "spring", stiffness: 450, damping: 25 }}
        aria-label="Create new task"
        className="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full bg-neutral-900 text-white shadow-xl dark:bg-neutral-100 dark:text-neutral-950 focus:outline-none focus:ring-4 focus:ring-neutral-400/30"
      >
        <Plus className="h-6 w-6 stroke-[2.5]" />
      </motion.button>
    </div>
  );
};
