"use client";

import React, { useEffect } from "react";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";
import Link from "next/link";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Workspace route error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FBFBF9] px-4 text-center dark:bg-[#111412]">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400 mb-4 shadow-sm">
        <AlertTriangle className="h-8 w-8 stroke-[1.8]" />
      </div>

      <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 font-sans">
        Something unexpected occurred
      </h1>

      <p className="mt-2 max-w-md text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
        A transient workspace rendering error occurred. You can attempt to reload the view or return to My Day.
      </p>

      <div className="mt-6 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex items-center gap-2 rounded-xl bg-neutral-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200 transition-all press-scale shadow-sm"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Try Again</span>
        </button>

        <Link
          href="/my-day"
          className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700 transition-all press-scale shadow-xs"
        >
          <Home className="h-4 w-4" />
          <span>Go to My Day</span>
        </Link>
      </div>
    </div>
  );
}
