import { Task, Subtask, PriorityLevel, TaskSortOption, TaskFilterOptions } from "@/domain/types";
import { format, addDays, parseISO } from "date-fns";
import { generateUUID } from "@/lib/uuid";
import { RecurrenceEngine } from "@/services/recurrence/recurrence-engine";

/**
 * Checks if a task is overdue relative to a given reference date (defaults to today).
 */
export function isTaskOverdue(task: Task, referenceDate: Date = new Date()): boolean {
  if (task.completed) return false;
  if (!task.dueDate) return false;
  
  const todayStr = format(referenceDate, "yyyy-MM-dd");
  return task.dueDate < todayStr;
}

/**
 * Gets the nearest relevant date string for a task (dueDate takes precedence over startDate).
 */
export function getNearestRelevantDate(task: Task): string | null {
  return task.dueDate || task.startDate || null;
}

/**
 * Gets priority score for sorting: urgent = 4, high = 3, medium = 2, low = 1.
 */
export function getPriorityWeight(priority: PriorityLevel): number {
  switch (priority) {
    case "urgent": return 4;
    case "high": return 3;
    case "medium": return 2;
    case "low": return 1;
    default: return 0;
  }
}

/**
 * Calculates sorting bucket score according to Prompt 3 Recommended Hierarchy:
 * 1. Overdue Urgent (Rank 1)
 * 2. Other Overdue (Rank 2)
 * 3. Upcoming Urgent (Rank 3)
 * 4. Upcoming High (Rank 4)
 * 5. Medium (Rank 5)
 * 6. Low (Rank 6)
 */
export function getRecommendedSortTier(task: Task, referenceDate: Date = new Date()): number {
  const overdue = isTaskOverdue(task, referenceDate);
  
  if (overdue && task.priority === "urgent") return 1;
  if (overdue) return 2;
  if (task.priority === "urgent") return 3;
  if (task.priority === "high") return 4;
  if (task.priority === "medium") return 5;
  return 6; // Low
}

/**
 * Primary Recommended Task Sorter:
 * 1. Overdue Urgent
 * 2. Other overdue
 * 3. Upcoming Urgent
 * 4. Upcoming High
 * 5. Medium
 * 6. Low
 * Within each tier:
 * - Dated items come first, sorted by nearest relevant date ascending, then time ascending
 * - Undated items follow, sorted by createdAt descending
 * - Stable tie-breaker: ID
 */
export function sortTasksRecommended(tasks: Task[], referenceDate: Date = new Date()): Task[] {
  return [...tasks].sort((a, b) => {
    // 1. Check completion: Active tasks first, completed tasks last
    if (a.completed !== b.completed) {
      return a.completed ? 1 : -1;
    }

    // 2. Sort tiers
    const tierA = getRecommendedSortTier(a, referenceDate);
    const tierB = getRecommendedSortTier(b, referenceDate);
    if (tierA !== tierB) {
      return tierA - tierB;
    }

    // 3. Within same tier: Dated tasks before Undated tasks
    const dateA = getNearestRelevantDate(a);
    const dateB = getNearestRelevantDate(b);

    if (dateA && !dateB) return -1;
    if (!dateA && dateB) return 1;

    // Both are dated: compare dates chronologically
    if (dateA && dateB) {
      if (dateA !== dateB) {
        return dateA.localeCompare(dateB);
      }
      // Same date: compare time
      const timeA = a.dueTime || a.startTime || "23:59";
      const timeB = b.dueTime || b.startTime || "23:59";
      if (timeA !== timeB) {
        return timeA.localeCompare(timeB);
      }
    }

    // Both undated or identical dates: newest createdAt first
    if (a.createdAt !== b.createdAt) {
      return b.createdAt.localeCompare(a.createdAt);
    }

    // Stable tie-breaker by ID
    return a.id.localeCompare(b.id);
  });
}

/**
 * Alternative Sort functions for user preference
 */
export function sortTasks(tasks: Task[], sortBy: TaskSortOption = "recommended", referenceDate: Date = new Date()): Task[] {
  switch (sortBy) {
    case "recommended":
      return sortTasksRecommended(tasks, referenceDate);

    case "dueDate":
      return [...tasks].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const dateA = getNearestRelevantDate(a);
        const dateB = getNearestRelevantDate(b);
        if (dateA && !dateB) return -1;
        if (!dateA && dateB) return 1;
        if (dateA && dateB && dateA !== dateB) return dateA.localeCompare(dateB);
        return b.createdAt.localeCompare(a.createdAt);
      });

    case "priority":
      return [...tasks].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const weightA = getPriorityWeight(a.priority);
        const weightB = getPriorityWeight(b.priority);
        if (weightA !== weightB) return weightB - weightA;
        return b.createdAt.localeCompare(a.createdAt);
      });

    case "title":
      return [...tasks].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.title.localeCompare(b.title);
      });

    case "createdAt":
      return [...tasks].sort((a, b) => {
        return b.createdAt.localeCompare(a.createdAt);
      });

    default:
      return sortTasksRecommended(tasks, referenceDate);
  }
}

/**
 * Multi-factor Task Filter:
 * - Search query (title + description)
 * - List ID
 * - Priority
 * - Date Filter (all, overdue, today, upcoming, undated)
 * - Show completed
 */
export function filterTasks(tasks: Task[], options: TaskFilterOptions, referenceDate: Date = new Date()): Task[] {
  const todayStr = format(referenceDate, "yyyy-MM-dd");

  return tasks.filter((task) => {
    // 1. Completed filter
    if (options.showCompleted === false && task.completed) {
      return false;
    }

    // 2. Search query filter
    if (options.searchQuery && options.searchQuery.trim()) {
      const q = options.searchQuery.trim().toLowerCase();
      const titleMatch = task.title.toLowerCase().includes(q);
      const descMatch = task.description ? task.description.toLowerCase().includes(q) : false;
      if (!titleMatch && !descMatch) return false;
    }

    // 3. List ID filter
    if (options.listId && options.listId !== "all") {
      if (task.listId !== options.listId) return false;
    }

    // 4. Priority filter
    if (options.priority && options.priority !== "all") {
      if (task.priority !== options.priority) return false;
    }

    // 5. Date Filter
    if (options.dateFilter && options.dateFilter !== "all") {
      const nearestDate = getNearestRelevantDate(task);
      const isOverdue = isTaskOverdue(task, referenceDate);

      switch (options.dateFilter) {
        case "overdue":
          if (!isOverdue) return false;
          break;
        case "today":
          if (nearestDate !== todayStr && !task.inMyDay) return false;
          break;
        case "upcoming":
          if (!nearestDate || nearestDate <= todayStr) return false;
          break;
        case "undated":
          if (nearestDate) return false;
          break;
      }
    }

    return true;
  });
}

export interface UpcomingGroup {
  id: string;
  title: string;
  subtitle?: string;
  tasks: Task[];
}

/**
 * Chronological Grouping for Upcoming View
 */
export function groupTasksUpcoming(tasks: Task[], referenceDate: Date = new Date()): UpcomingGroup[] {
  const todayStr = format(referenceDate, "yyyy-MM-dd");
  const tomorrowStr = format(addDays(referenceDate, 1), "yyyy-MM-dd");
  const in7DaysStr = format(addDays(referenceDate, 7), "yyyy-MM-dd");
  const in14DaysStr = format(addDays(referenceDate, 14), "yyyy-MM-dd");

  const overdue: Task[] = [];
  const todayGroup: Task[] = [];
  const tomorrowGroup: Task[] = [];
  const thisWeekGroup: Task[] = [];
  const nextWeekGroup: Task[] = [];
  const laterGroup: Task[] = [];
  const undatedGroup: Task[] = [];

  tasks.forEach((task) => {
    const d = getNearestRelevantDate(task);
    if (!d) {
      undatedGroup.push(task);
      return;
    }

    if (d < todayStr && !task.completed) {
      overdue.push(task);
    } else if (d === todayStr) {
      todayGroup.push(task);
    } else if (d === tomorrowStr) {
      tomorrowGroup.push(task);
    } else if (d <= in7DaysStr) {
      thisWeekGroup.push(task);
    } else if (d <= in14DaysStr) {
      nextWeekGroup.push(task);
    } else {
      laterGroup.push(task);
    }
  });

  const groups: UpcomingGroup[] = [];

  if (overdue.length > 0) {
    groups.push({
      id: "overdue",
      title: "Overdue",
      subtitle: `${overdue.length} ${overdue.length === 1 ? "task" : "tasks"} need immediate attention`,
      tasks: sortTasksRecommended(overdue, referenceDate),
    });
  }

  if (todayGroup.length > 0) {
    groups.push({
      id: "today",
      title: "Today",
      subtitle: format(referenceDate, "EEEE, MMMM d"),
      tasks: sortTasksRecommended(todayGroup, referenceDate),
    });
  }

  if (tomorrowGroup.length > 0) {
    groups.push({
      id: "tomorrow",
      title: "Tomorrow",
      subtitle: format(addDays(referenceDate, 1), "EEEE, MMMM d"),
      tasks: sortTasksRecommended(tomorrowGroup, referenceDate),
    });
  }

  if (thisWeekGroup.length > 0) {
    groups.push({
      id: "this-week",
      title: "Later this week",
      subtitle: "Within the next 7 days",
      tasks: sortTasksRecommended(thisWeekGroup, referenceDate),
    });
  }

  if (nextWeekGroup.length > 0) {
    groups.push({
      id: "next-week",
      title: "Next week",
      subtitle: "Upcoming plans",
      tasks: sortTasksRecommended(nextWeekGroup, referenceDate),
    });
  }

  if (laterGroup.length > 0) {
    groups.push({
      id: "later",
      title: "Later",
      subtitle: "Future scheduled deliverables",
      tasks: sortTasksRecommended(laterGroup, referenceDate),
    });
  }

  if (undatedGroup.length > 0) {
    groups.push({
      id: "undated",
      title: "No Date",
      subtitle: "Unscheduled tasks",
      tasks: sortTasksRecommended(undatedGroup, referenceDate),
    });
  }

  return groups;
}

/**
 * Creates a duplicate of a task according to Prompt 3 rules:
 * - New unique ID
 * - NOT completed (completed = false, completedAt = undefined)
 * - NOT inherited external event ID (googleEventId = null, syncedWithGoogle = false, syncedAt = null)
 * - Deep-clones subtasks with new IDs and completed = false
 * - Suffix "(Copy)" to title
 */
export function duplicateTask(task: Task): Task {
  const newTaskId = generateUUID();
  const now = new Date().toISOString();

  const clonedSubtasks: Subtask[] = task.subtasks.map((st, index) => ({
    id: generateUUID(),
    title: st.title,
    completed: false,
    order: index,
  }));

  return {
    ...task,
    id: newTaskId,
    title: `${task.title} (Copy)`,
    completed: false,
    completedAt: undefined,
    googleEventId: null,
    syncedWithGoogle: false,
    syncedAt: null,
    subtasks: clonedSubtasks,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Returns all tasks scheduled for a specific date, expanding recurring series
 * and applying per-occurrence completion/skip states.
 */
export function getTasksForDate(tasks: Task[], targetDateStr: string): Task[] {
  const result: Task[] = [];
  const targetDate = parseISO(targetDateStr);

  for (const task of tasks) {
    if (!task.isRecurring && (!task.repeat || task.repeat === "none")) {
      // Non-recurring task
      if (task.dueDate === targetDateStr || task.startDate === targetDateStr) {
        result.push(task);
      }
    } else {
      // Recurring task
      // Check if an occurrence is explicitly recorded
      const recordedOcc = task.occurrences?.find((o) => o.occurrenceDate === targetDateStr);
      if (recordedOcc) {
        if (!recordedOcc.skipped) {
          result.push({
            ...task,
            dueDate: targetDateStr,
            dueTime: recordedOcc.dueTime || task.dueTime,
            completed: recordedOcc.completed,
            completedAt: recordedOcc.completedAt,
          });
        }
      } else {
        // Generate occurrences within a 1-day window around targetDate
        const occurrences = RecurrenceEngine.generateOccurrences(
          task,
          targetDate,
          targetDate,
          1
        );
        if (occurrences.length > 0) {
          const occ = occurrences[0];
          result.push({
            ...task,
            dueDate: targetDateStr,
            dueTime: occ.dueTime || task.dueTime,
            completed: occ.completed,
            completedAt: occ.completedAt,
          });
        }
      }
    }
  }

  return result;
}
