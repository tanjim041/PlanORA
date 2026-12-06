import React from "react";
import { PriorityLevel } from "@/domain/types";
import { AlertCircle, Flame, ArrowUpRight, ArrowDown } from "lucide-react";

import { PRIORITY_CONFIG, PriorityMeta } from "@/domain/priority-config";

interface PriorityBadgeProps {
  priority: PriorityLevel;
  showLabel?: boolean;
  className?: string;
  size?: "sm" | "md";
}

const PRIORITY_ICONS: Record<PriorityLevel, React.ComponentType<{ className?: string }>> = {
  urgent: Flame,
  high: AlertCircle,
  medium: ArrowUpRight,
  low: ArrowDown,
};

export const priorityConfig: Record<
  PriorityLevel,
  PriorityMeta & {
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  urgent: { ...PRIORITY_CONFIG.urgent, icon: PRIORITY_ICONS.urgent },
  high: { ...PRIORITY_CONFIG.high, icon: PRIORITY_ICONS.high },
  medium: { ...PRIORITY_CONFIG.medium, icon: PRIORITY_ICONS.medium },
  low: { ...PRIORITY_CONFIG.low, icon: PRIORITY_ICONS.low },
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
