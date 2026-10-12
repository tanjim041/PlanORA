"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { Sparkles, ArrowRight, ShieldCheck, Check, Calendar, Clock } from "lucide-react";

export const GoogleAuthModal: React.FC = () => {
  const { setAuthenticated } = usePlanoraStore();
  const [isLoading, setIsLoading] = useState(false);

  const handleSignIn = () => {
    setIsLoading(true);
    setTimeout(() => {
      setAuthenticated(true);
      setIsLoading(false);
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#FBFBF9] dark:bg-[#111412] px-4">
      {/* Background kinetic ambient mesh */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-40">
        <div className="absolute -top-[20%] -left-[10%] w-[600px] h-[600px] rounded-full bg-emerald-100/60 blur-[120px] dark:bg-emerald-950/20" />
        <div className="absolute -bottom-[20%] -right-[10%] w-[600px] h-[600px] rounded-full bg-amber-100/50 blur-[120px] dark:bg-amber-950/20" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-md rounded-3xl border border-neutral-200/80 bg-white/90 p-8 shadow-xl backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-900/90 text-center"
      >
        {/* Kinetic Brand Emblem */}
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-900 text-white shadow-md dark:bg-neutral-100 dark:text-neutral-900 mb-6">
          <motion.div
            animate={{ rotate: [0, 10, 0, -10, 0] }}
            transition={{ repeat: Infinity, duration: 6, ease: "easeInOut" }}
          >
            <Sparkles className="h-7 w-7" />
          </motion.div>
        </div>

        {/* Header */}
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 font-sans">
          PLANORA
        </h1>
        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 font-medium leading-relaxed">
          Beautifully simple planning, effortlessly connected.
        </p>

        {/* Feature Highlights Pills */}
        <div className="my-6 flex flex-wrap justify-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
          <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-3 py-1 font-medium dark:bg-neutral-800">
            <Check className="h-3 w-3 text-emerald-600" />
            Task Management
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-3 py-1 font-medium dark:bg-neutral-800">
            <Calendar className="h-3 w-3 text-blue-600" />
            Calendar Scheduling
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-3 py-1 font-medium dark:bg-neutral-800">
            <Clock className="h-3 w-3 text-amber-600" />
            Daily Focus
          </span>
        </div>

        {/* Google Sign In Button */}
        <button
          type="button"
          onClick={handleSignIn}
          disabled={isLoading}
          className="group relative flex w-full items-center justify-center gap-3 rounded-2xl border border-neutral-300 bg-white px-5 py-3.5 text-sm font-semibold text-neutral-800 shadow-sm transition-all hover:border-neutral-400 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-700 press-scale cursor-pointer"
        >
          {/* Official Google G SVG */}
          <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.03 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
            />
          </svg>

          <span>
            {isLoading ? "Signing into Planora..." : "Continue with Google"}
          </span>

          <ArrowRight className="h-4 w-4 text-neutral-400 group-hover:translate-x-0.5 transition-transform" />
        </button>

        {/* Privacy Note */}
        <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-neutral-400 dark:text-neutral-500">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Local mock auth enabled for design review. No tracking.</span>
        </div>
      </motion.div>
    </div>
  );
};
