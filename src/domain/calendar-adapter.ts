import { Task, PriorityLevel } from "@/domain/types";
import { parseISO, addDays, format } from "date-fns";

export interface CalendarEvent {
  id: string;
  taskId: string;
  title: string;
  startDate: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endDate?: string;   // YYYY-MM-DD
  endTime?: string;   // HH:mm
  isAllDay: boolean;
  priority: PriorityLevel;
  listId: string;
  completed: boolean;
  durationMinutes: number;
  color?: string;
}

/**
 * Priority color styling mapping for calendar event pills
 */
export const EVENT_PRIORITY_COLORS: Record<PriorityLevel, {
  bg: string;
  border: string;
  text: string;
  dot: string;
}> = {
  urgent: {
    bg: "bg-red-50 dark:bg-red-950/40",
    border: "border-red-200 dark:border-red-800",
    text: "text-red-700 dark:text-red-300",
    dot: "bg-red-600 dark:bg-red-400",
  },
  high: {
    bg: "bg-amber-50 dark:bg-amber-950/40",
    border: "border-amber-200 dark:border-amber-800",
    text: "text-amber-700 dark:text-amber-300",
    dot: "bg-amber-600 dark:bg-amber-400",
  },
  medium: {
    bg: "bg-blue-50 dark:bg-blue-950/40",
    border: "border-blue-200 dark:border-blue-800",
    text: "text-blue-700 dark:text-blue-300",
    dot: "bg-blue-600 dark:bg-blue-400",
  },
  low: {
    bg: "bg-emerald-50 dark:bg-emerald-950/40",
    border: "border-emerald-200 dark:border-emerald-800",
    text: "text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-600 dark:bg-emerald-400",
  },
};

/**
 * Calculates duration in minutes from task start & end times or defaults to durationMinutes or 60m.
 */
export function calculateTaskDuration(task: Task): number {
  if (task.durationMinutes && task.durationMinutes > 0) {
    return task.durationMinutes;
  }

  if (task.dueTime && task.endTime) {
    const [startH, startM] = task.dueTime.split(":").map(Number);
    const [endH, endM] = task.endTime.split(":").map(Number);
    const totalStart = startH * 60 + startM;
    let totalEnd = endH * 60 + endM;
    if (totalEnd < totalStart || task.crossesMidnight) {
      totalEnd += 24 * 60; // overnight
    }
    const diff = totalEnd - totalStart;
    if (diff > 0) return diff;
  }

  return 60; // Default 1 hour block
}

/**
 * Converts a domain Task to a CalendarEvent adapter representation.
 * Returns null if task is undated (Prompt 4 rule: Undated tasks do not appear as events until scheduled).
 */
export function taskToCalendarEvent(task: Task): CalendarEvent | null {
  const dateStr = task.dueDate || task.startDate;
  if (!dateStr) return null; // Undated tasks do not render on calendar

  const isAllDay = !!task.isAllDay || (!task.dueTime && !task.startTime);
  const duration = calculateTaskDuration(task);

  return {
    id: `event-${task.id}`,
    taskId: task.id,
    title: task.title,
    startDate: dateStr,
    startTime: isAllDay ? undefined : task.dueTime || task.startTime,
    endDate: task.endDate || dateStr,
    endTime: isAllDay ? undefined : task.endTime,
    isAllDay,
    priority: task.priority,
    listId: task.listId,
    completed: task.completed,
    durationMinutes: duration,
    color: task.color,
  };
}

/**
 * Calculates updated start and end times when moving a timed task to a new slot,
 * strictly preserving the original task duration, handling overnight schedules,
 * and converting all-day tasks to timed slots when a start time is provided.
 */
export function calculateRescheduledSlot(
  originalTask: Task,
  newDate: string,
  newStartTime?: string
): { 
  dueDate: string; 
  dueTime?: string; 
  endDate?: string; 
  endTime?: string; 
  durationMinutes: number; 
  isAllDay: boolean; 
  crossesMidnight?: boolean; 
} {
  const duration = calculateTaskDuration(originalTask);

  if (!newStartTime) {
    return {
      dueDate: newDate,
      dueTime: undefined,
      endDate: newDate,
      endTime: undefined,
      durationMinutes: duration,
      isAllDay: true,
      crossesMidnight: false,
    };
  }

  const [h, m] = newStartTime.split(":").map(Number);
  const totalMinutes = h * 60 + m + duration;
  const daysToAdd = Math.floor(totalMinutes / (24 * 60));
  const endH = Math.floor(totalMinutes / 60) % 24;
  const endM = totalMinutes % 60;

  const endTimeStr = `${endH.toString().padStart(2, "0")}:${endM.toString().padStart(2, "0")}`;

  let endDate = newDate;
  if (daysToAdd > 0) {
    try {
      const parsed = parseISO(newDate);
      const nextDate = addDays(parsed, daysToAdd);
      endDate = format(nextDate, "yyyy-MM-dd");
    } catch {
      endDate = newDate;
    }
  }

  return {
    dueDate: newDate,
    dueTime: newStartTime,
    endDate,
    endTime: endTimeStr,
    durationMinutes: duration,
    isAllDay: false,
    crossesMidnight: daysToAdd > 0,
  };
}
