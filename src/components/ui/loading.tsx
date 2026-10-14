import React from "react";

interface LoadingProps {
  label?: string;
  className?: string;
}

export const LoadingSpinner: React.FC<LoadingProps> = ({
  label = "Loading workspace...",
  className = "",
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center p-8 space-y-3 ${className}`}
    >
      <div className="relative h-7 w-7">
        <div className="absolute inset-0 rounded-full border-2 border-neutral-200 dark:border-neutral-800" />
        <div className="absolute inset-0 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin dark:border-emerald-400 dark:border-t-transparent" />
      </div>
      <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
        {label}
      </span>
    </div>
  );
};

export const TaskSkeleton: React.FC = () => {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-neutral-200/60 bg-white/60 p-3.5 animate-pulse dark:border-neutral-800/60 dark:bg-neutral-900/40">
      <div className="h-5 w-5 rounded-full bg-neutral-200 dark:bg-neutral-800" />
      <div className="flex-1 space-y-2">
        <div className="h-4 w-3/5 rounded-md bg-neutral-200 dark:bg-neutral-800" />
        <div className="h-3 w-1/4 rounded-md bg-neutral-100 dark:bg-neutral-800/60" />
      </div>
    </div>
  );
};
