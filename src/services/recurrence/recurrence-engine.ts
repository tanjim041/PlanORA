import { Task, RecurrenceRule, TaskOccurrence } from "@/domain/types";
import { 
  addDays, 
  addWeeks, 
  addMonths, 
  addYears, 
  format, 
  parseISO, 
  getDay, 
  getDaysInMonth, 
  setDate, 
  isBefore, 
  isAfter, 
  isSameDay 
} from "date-fns";
import { generateUUID } from "@/lib/uuid";

export const DEFAULT_HORIZON_DAYS = 90;
export const MAX_GENERATED_OCCURRENCES = 120;

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Recurrence Engine for Planora.
 * Produces bounded occurrence windows with independent completion,
 * month-end clipping, leap-year handling, and custom intervals.
 */
export class RecurrenceEngine {
  /**
   * Generates a bounded list of task occurrences within a date range.
   */
  static generateOccurrences(
    task: Task,
    windowStart: Date,
    windowEnd: Date,
    maxLimit: number = MAX_GENERATED_OCCURRENCES
  ): TaskOccurrence[] {
    if (!task.dueDate) return [];

    const rule = task.recurrenceRule || this.inferRuleFromRepeat(task.repeat);
    if (!rule || rule.frequency === "custom" && !rule.interval) {
      return [];
    }

    const baseDueDate = parseISO(task.dueDate);
    const existingMap = new Map<string, TaskOccurrence>();
    (task.occurrences || []).forEach((occ) => {
      existingMap.set(occ.occurrenceDate, occ);
    });

    const occurrences: TaskOccurrence[] = [];
    const interval = Math.max(1, rule.interval || 1);
    let countSoFar = 0;

    // Determine series start
    let currentDate = baseDueDate;
    const targetDayOfMonth = baseDueDate.getDate();

    // Iterate up to bounded horizon or maxLimit
    const safetyMax = 500;
    let iterations = 0;

    while (iterations < safetyMax && occurrences.length < maxLimit) {
      iterations++;

      // Check end conditions
      if (rule.endType === "after_count" && rule.endCount && countSoFar >= rule.endCount) {
        break;
      }

      if (rule.endType === "on_date" && rule.endDate) {
        const endBoundary = parseISO(rule.endDate);
        if (isAfter(currentDate, endBoundary) && !isSameDay(currentDate, endBoundary)) {
          break;
        }
      }

      if (isAfter(currentDate, windowEnd)) {
        break;
      }

      const dateStr = format(currentDate, "yyyy-MM-dd");

      // Check if candidate date falls within the requested query window
      const inWindow = 
        (isAfter(currentDate, windowStart) || isSameDay(currentDate, windowStart)) &&
        (isBefore(currentDate, windowEnd) || isSameDay(currentDate, windowEnd));

      if (inWindow) {
        const existing = existingMap.get(dateStr);
        if (existing) {
          if (!existing.skipped) {
            occurrences.push(existing);
          }
        } else {
          // Virtual or newly generated occurrence
          occurrences.push({
            id: generateUUID(),
            taskId: task.id,
            occurrenceDate: dateStr,
            dueTime: task.dueTime,
            completed: false,
            createdAt: new Date().toISOString(),
          });
        }
      }

      countSoFar++;

      // Advance currentDate based on frequency
      currentDate = this.nextDate(currentDate, rule, interval, targetDayOfMonth);
    }

    return occurrences;
  }

  /**
   * Calculates the next occurrence date with edge case protections:
   * - Month-end clipping (e.g. Jan 31 -> Feb 28 -> Mar 31)
   * - Leap day clipping (Feb 29 -> Feb 28 on non-leap years)
   * - Weekday skipping
   */
  private static nextDate(
    current: Date,
    rule: RecurrenceRule,
    interval: number,
    targetDayOfMonth: number
  ): Date {
    switch (rule.frequency) {
      case "daily": {
        return addDays(current, interval);
      }

      case "weekdays": {
        let next = addDays(current, 1);
        while (getDay(next) === 0 || getDay(next) === 6) {
          next = addDays(next, 1);
        }
        return next;
      }

      case "weekly": {
        if (rule.daysOfWeek && rule.daysOfWeek.length > 0) {
          // Sort days of week: e.g. [1, 3, 5] (Mon, Wed, Fri)
          const sortedDays = [...rule.daysOfWeek].sort((a, b) => a - b);
          const currentDayOfWeek = getDay(current);
          const nextDayIndex = sortedDays.find((d) => d > currentDayOfWeek);

          if (nextDayIndex !== undefined) {
            return addDays(current, nextDayIndex - currentDayOfWeek);
          } else {
            // Roll over to first day of next interval week
            const firstDay = sortedDays[0];
            const daysToSunday = 7 - currentDayOfWeek;
            const nextWeek = addWeeks(current, interval - 1);
            return addDays(nextWeek, daysToSunday + firstDay);
          }
        }
        return addWeeks(current, interval);
      }

      case "monthly": {
        const nextMonthDate = addMonths(current, interval);
        const daysInNextMonth = getDaysInMonth(nextMonthDate);
        // Clip to month length (e.g. 31st -> 28th/30th)
        const clippedDay = Math.min(targetDayOfMonth, daysInNextMonth);
        return setDate(nextMonthDate, clippedDay);
      }

      case "yearly": {
        const nextYearDate = addYears(current, interval);
        const daysInNextMonth = getDaysInMonth(nextYearDate);
        // Leap year handling: if original was Feb 29 and next year has 28 days
        const clippedDay = Math.min(targetDayOfMonth, daysInNextMonth);
        return setDate(nextYearDate, clippedDay);
      }

      case "custom": {
        return addDays(current, interval);
      }

      default:
        return addDays(current, interval);
    }
  }

  /**
   * Infers a RecurrenceRule from legacy RepeatOption string.
   */
  static inferRuleFromRepeat(repeat?: string): RecurrenceRule | null {
    if (!repeat || repeat === "none") return null;

    switch (repeat) {
      case "daily":
        return { frequency: "daily", interval: 1, endType: "never" };
      case "weekdays":
        return { frequency: "weekdays", interval: 1, endType: "never" };
      case "weekly":
        return { frequency: "weekly", interval: 1, endType: "never" };
      case "monthly":
        return { frequency: "monthly", interval: 1, endType: "never" };
      case "yearly":
        return { frequency: "yearly", interval: 1, endType: "never" };
      default:
        return null;
    }
  }

  /**
   * Returns human-readable description for recurrence rules.
   */
  static formatRecurrenceDescription(rule?: RecurrenceRule | null): string {
    if (!rule) return "Never";

    const interval = rule.interval || 1;

    let base = "";
    switch (rule.frequency) {
      case "daily":
        base = interval === 1 ? "Daily" : `Every ${interval} days`;
        break;
      case "weekdays":
        base = "Every weekday (Mon–Fri)";
        break;
      case "weekly": {
        if (rule.daysOfWeek && rule.daysOfWeek.length > 0) {
          const days = rule.daysOfWeek.map((d) => DAY_NAMES[d]).join(", ");
          base = interval === 1 ? `Weekly on ${days}` : `Every ${interval} weeks on ${days}`;
        } else {
          base = interval === 1 ? "Weekly" : `Every ${interval} weeks`;
        }
        break;
      }
      case "monthly":
        base = interval === 1 ? "Monthly" : `Every ${interval} months`;
        break;
      case "yearly":
        base = interval === 1 ? "Yearly" : `Every ${interval} years`;
        break;
      case "custom":
        base = `Every ${interval} days`;
        break;
      default:
        base = "Repeats";
    }

    if (rule.endType === "on_date" && rule.endDate) {
      base += `, until ${rule.endDate}`;
    } else if (rule.endType === "after_count" && rule.endCount) {
      base += `, ${rule.endCount} times`;
    }

    return base;
  }
}
