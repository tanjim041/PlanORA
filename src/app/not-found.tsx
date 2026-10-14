import Link from "next/link";
import { Compass, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FBFBF9] px-4 text-center dark:bg-[#111412]">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200 mb-4 shadow-sm">
        <Compass className="h-8 w-8 stroke-[1.8]" />
      </div>

      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 font-sans">
        Page Not Found
      </h1>

      <p className="mt-2 max-w-sm text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
        The destination you navigated to does not exist or has been moved in Planora.
      </p>

      <div className="mt-6">
        <Link
          href="/my-day"
          className="inline-flex items-center gap-2 rounded-xl bg-neutral-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200 transition-all press-scale shadow-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Return to My Day</span>
        </Link>
      </div>
    </div>
  );
}
