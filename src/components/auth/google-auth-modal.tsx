"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { supabaseAuthService } from "@/services/supabase/supabase-auth-service";
import { 
  Sparkles, 
  ArrowRight, 
  ShieldCheck, 
  Check, 
  Calendar, 
  Clock, 
  AlertCircle,
  PlayCircle,
  Lock
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

export const GoogleAuthModal: React.FC = () => {
  const { setSession } = usePlanoraStore();
  const [isLoadingGoogle, setIsLoadingGoogle] = useState(false);
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const errorParam = searchParams.get("error");
    if (errorParam) {
      setErrorMessage(decodeURIComponent(errorParam));
    }
  }, [searchParams]);

  const handleGoogleSignIn = async () => {
    setIsLoadingGoogle(true);
    setErrorMessage(null);

    try {
      const result = await supabaseAuthService.signInWithGoogle();

      if (result.error) {
        setErrorMessage(result.error);
        setIsLoadingGoogle(false);
        return;
      }

      if (result.url) {
        window.location.href = result.url;
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to initiate Google sign-in. Please try again."
      );
      setIsLoadingGoogle(false);
    }
  };

  const handleDemoSignIn = async () => {
    setIsLoadingDemo(true);
    setErrorMessage(null);

    try {
      const session = await supabaseAuthService.signInWithDemo();
      setSession(session);
      router.push("/my-day");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to start demo workspace."
      );
    } finally {
      setIsLoadingDemo(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#FBFBF9] dark:bg-[#111412] px-4 overflow-y-auto py-8">
      {/* Background kinetic ambient mesh */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-40">
        <div className="absolute -top-[20%] -left-[10%] w-[600px] h-[600px] rounded-full bg-emerald-100/60 blur-[120px] dark:bg-emerald-950/20" />
        <div className="absolute -bottom-[20%] -right-[10%] w-[600px] h-[600px] rounded-full bg-amber-100/50 blur-[120px] dark:bg-amber-950/20" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-md rounded-3xl border border-neutral-200/90 bg-white/95 p-6 sm:p-8 shadow-2xl backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-900/95 text-center my-auto"
      >
        {/* Kinetic Brand Emblem */}
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-900 text-white shadow-md dark:bg-neutral-100 dark:text-neutral-900 mb-5">
          <motion.div
            animate={{ rotate: [0, 8, 0, -8, 0] }}
            transition={{ repeat: Infinity, duration: 6, ease: "easeInOut" }}
          >
            <Sparkles className="h-7 w-7" />
          </motion.div>
        </div>

        {/* Header */}
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 font-sans">
          PLANORA
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 font-medium leading-relaxed">
          One place for your tasks. One calendar for your life.
        </p>

        {/* Error / Cancellation Alert Banner */}
        <AnimatePresence>
          {errorMessage && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-4 rounded-xl border border-red-200 bg-red-50/90 p-3 text-left dark:border-red-900/40 dark:bg-red-950/30 overflow-hidden"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <div className="text-[12px] text-red-800 dark:text-red-300 leading-snug">
                  <p className="font-semibold">Sign-in Notice</p>
                  <p className="mt-0.5 text-red-700/90 dark:text-red-300/80">{errorMessage}</p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Core Capabilities */}
        <div className="my-5 flex flex-wrap justify-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
          <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 font-medium dark:bg-neutral-800">
            <Check className="h-3 w-3 text-emerald-600" />
            Task Management
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 font-medium dark:bg-neutral-800">
            <Calendar className="h-3 w-3 text-blue-600" />
            Calendar Scheduling
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 font-medium dark:bg-neutral-800">
            <Clock className="h-3 w-3 text-amber-600" />
            Daily Focus
          </span>
        </div>

        {/* Primary Action: Real Google OAuth */}
        <div className="space-y-3">
          <button
            type="button"
            id="btn-google-sign-in"
            onClick={handleGoogleSignIn}
            disabled={isLoadingGoogle || isLoadingDemo}
            className="group relative flex w-full items-center justify-center gap-3 rounded-2xl border border-neutral-300 bg-white px-5 py-3.5 text-xs sm:text-sm font-bold text-neutral-800 shadow-sm transition-all hover:border-neutral-400 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-700 press-scale cursor-pointer disabled:opacity-60"
          >
            {/* Google G SVG */}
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
              {isLoadingGoogle ? "Redirecting to Google..." : "Continue with Google"}
            </span>

            <ArrowRight className="h-4 w-4 text-neutral-400 group-hover:translate-x-0.5 transition-transform" />
          </button>

          {/* Secondary Action: Isolated Local Demo Mode */}
          <button
            type="button"
            id="btn-demo-workspace"
            onClick={handleDemoSignIn}
            disabled={isLoadingGoogle || isLoadingDemo}
            className="group flex w-full items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-neutral-50/70 px-4 py-2.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-800/40 dark:text-neutral-300 dark:hover:bg-neutral-800 transition-colors cursor-pointer disabled:opacity-60"
          >
            <PlayCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>
              {isLoadingDemo ? "Launching Demo..." : "Explore Demo Workspace (Offline Preview)"}
            </span>
          </button>
        </div>

        {/* Security & Scope Guarantee */}
        <div className="mt-5 rounded-2xl border border-neutral-200/80 bg-neutral-50/70 p-3.5 text-left dark:border-neutral-800 dark:bg-neutral-800/40 space-y-2">
          <div className="flex items-start gap-2">
            <Lock className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
              <span className="font-semibold text-neutral-900 dark:text-neutral-200">
                Identity Authentication Only:
              </span>{" "}
              Signing in verifies your email and profile. Google Calendar permissions remain completely separate and are never requested automatically.
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-neutral-500 border-t border-neutral-200/60 dark:border-neutral-700/60 pt-2">
            <ShieldCheck className="h-3.5 w-3.5 text-neutral-400" />
            <span>Protected by PostgreSQL Row Level Security (RLS)</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
