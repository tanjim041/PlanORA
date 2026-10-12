import { 
  format, 
  isToday, 
  isTomorrow, 
  isYesterday, 
  isPast, 
  parseISO, 
  startOfWeek, 
  endOfWeek, 
  startOfMonth, 
  endOfMonth, 
  eachDayOfInterval, 
  addDays, 
  subDays,
  addMonths,
  subMonths,
  isSameMonth,
  isSameDay
} from "date-fns";

export function getTodayDateString(): string {
  return format(new Date(), "yyyy-MM-dd");
}

export function formatFriendlyDate(dateStr?: string): string {
  if (!dateStr) return "No date";
  try {
    const date = parseISO(dateStr);
    if (isToday(date)) return "Today";
    if (isTomorrow(date)) return "Tomorrow";
    if (isYesterday(date)) return "Yesterday";
    return format(date, "MMM d, yyyy");
  } catch {
    return dateStr;
  }
}

export function formatShortDate(dateStr?: string): string {
  if (!dateStr) return "";
  try {
    const date = parseISO(dateStr);
    if (isToday(date)) return "Today";
    if (isTomorrow(date)) return "Tomorrow";
    return format(date, "EEE, MMM d");
  } catch {
    return dateStr;
  }
}

export function isDateOverdue(dateStr?: string): boolean {
  if (!dateStr) return false;
  try {
    const date = parseISO(dateStr);
    return isPast(date) && !isToday(date);
  } catch {
    return false;
  }
}

export function getMonthMatrix(currentMonth: Date, weekStartMonday = true): Date[] {
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: weekStartMonday ? 1 : 0 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: weekStartMonday ? 1 : 0 });

  return eachDayOfInterval({ start: startDate, end: endDate });
}

export function getWeekDays(referenceDate: Date, weekStartMonday = true): Date[] {
  const startDate = startOfWeek(referenceDate, { weekStartsOn: weekStartMonday ? 1 : 0 });
  const endDate = endOfWeek(referenceDate, { weekStartsOn: weekStartMonday ? 1 : 0 });
  return eachDayOfInterval({ start: startDate, end: endDate });
}

export {
  format,
  isToday,
  isTomorrow,
  isYesterday,
  isSameDay,
  isSameMonth,
  addDays,
  subDays,
  addMonths,
  subMonths,
  parseISO
};
