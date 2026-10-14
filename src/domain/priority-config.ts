import { PriorityLevel } from "./types";

export interface PriorityMeta {
  label: string;
  textColor: string;
  bgLight: string;
  bgDark: string;
  borderColor: string;
  dotColor: string;
}

export const PRIORITY_CONFIG: Record<PriorityLevel, PriorityMeta> = {
  urgent: {
    label: "Urgent",
    textColor: "text-red-700 dark:text-red-300",
    bgLight: "bg-red-50",
    bgDark: "dark:bg-red-950/40",
    borderColor: "border-red-200 dark:border-red-900/60",
    dotColor: "bg-red-600 dark:bg-red-400",
  },
  high: {
    label: "High",
    textColor: "text-amber-700 dark:text-amber-300",
    bgLight: "bg-amber-50",
    bgDark: "dark:bg-amber-950/40",
    borderColor: "border-amber-200 dark:border-amber-900/60",
    dotColor: "bg-amber-600 dark:bg-amber-400",
  },
  medium: {
    label: "Medium",
    textColor: "text-blue-700 dark:text-blue-300",
    bgLight: "bg-blue-50",
    bgDark: "dark:bg-blue-950/40",
    borderColor: "border-blue-200 dark:border-blue-900/60",
    dotColor: "bg-blue-600 dark:bg-blue-400",
  },
  low: {
    label: "Low",
    textColor: "text-emerald-700 dark:text-emerald-300",
    bgLight: "bg-emerald-50",
    bgDark: "dark:bg-emerald-950/40",
    borderColor: "border-emerald-200 dark:border-emerald-900/60",
    dotColor: "bg-emerald-600 dark:bg-emerald-400",
  },
};
