import React from "react";
import { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  className = "",
}) => {
  return (
    <div
      role="status"
      className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 bg-white/50 p-8 sm:p-12 text-center dark:border-neutral-800 dark:bg-neutral-900/30 ${className}`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400 mb-3.5">
        <Icon className="h-6 w-6 stroke-[1.8]" />
      </div>

      <h3 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-neutral-100 font-sans">
        {title}
      </h3>

      <p className="mt-1 max-w-sm text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">
        {description}
      </p>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-950 dark:hover:bg-neutral-200 transition-all press-scale shadow-xs"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
