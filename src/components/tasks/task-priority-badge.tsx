import React from "react";
import { PriorityLevel } from "@/types/task";
import { AlertCircle, Flame, ArrowUpRight, ArrowDown } from "lucide-react";

interface PriorityBadgeProps {
  priority: PriorityLevel;
  showLabel?: boolean;
  className?: string;
  size?: "sm" | "md";
}

export const priorityConfig: Record<
  PriorityLevel,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    textColor: string;
    bgLight: string;
    bgDark: string;
    borderColor: string;
    dotColor: string;
  }
> = {
  urgent: {
    label: "Urgent",
    icon: Flame,
    textColor: "text-red-700 dark:text-red-300",
    bgLight: "bg-red-50",
    bgDark: "dark:bg-red-950/40",
    borderColor: "border-red-200 dark:border-red-900/60",
    dotColor: "bg-red-600 dark:bg-red-400",
  },
  high: {
    label: "High",
    icon: AlertCircle,
    textColor: "text-amber-700 dark:text-amber-300",
    bgLight: "bg-amber-50",
    bgDark: "dark:bg-amber-950/40",
    borderColor: "border-amber-200 dark:border-amber-900/60",
    dotColor: "bg-amber-600 dark:bg-amber-400",
  },
  medium: {
    label: "Medium",
    icon: ArrowUpRight,
    textColor: "text-blue-700 dark:text-blue-300",
    bgLight: "bg-blue-50",
    bgDark: "dark:bg-blue-950/40",
    borderColor: "border-blue-200 dark:border-blue-900/60",
    dotColor: "bg-blue-600 dark:bg-blue-400",
  },
  low: {
    label: "Low",
    icon: ArrowDown,
    textColor: "text-emerald-700 dark:text-emerald-300",
    bgLight: "bg-emerald-50",
    bgDark: "dark:bg-emerald-950/40",
    borderColor: "border-emerald-200 dark:border-emerald-900/60",
    dotColor: "bg-emerald-600 dark:bg-emerald-400",
  },
};

export const TaskPriorityBadge: React.FC<PriorityBadgeProps> = ({
  priority,
  showLabel = true,
  className = "",
  size = "sm",
}) => {
  const config = priorityConfig[priority];
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-medium transition-colors ${
        config.textColor
      } ${config.bgLight} ${config.bgDark} ${config.borderColor} ${
        size === "sm" ? "text-[11px]" : "text-xs"
      } ${className}`}
      title={`Priority: ${config.label}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dotColor}`} />
      <Icon className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} />
      {showLabel && <span>{config.label}</span>}
    </span>
  );
};
