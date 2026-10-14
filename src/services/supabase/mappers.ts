import { Task, CustomList, ReminderChannel } from "@/domain/types";

export interface DatabaseTaskRow {
  id: string;
  user_id: string;
  list_id: string;
  title: string;
  description: string;
  completed: boolean;
  completed_at?: string | null;
  priority: "urgent" | "high" | "medium" | "low";
  is_important: boolean;
  in_my_day: boolean;
  start_date?: string | null;
  start_time?: string | null;
  due_date?: string | null;
  due_time?: string | null;
  end_date?: string | null;
  end_time?: string | null;
  is_all_day: boolean;
  crosses_midnight: boolean;
  timezone?: string | null;
  duration_minutes: number;
  recurrence: "none" | "daily" | "weekdays" | "weekly" | "monthly" | "yearly" | "custom";
  reminder_setting: string;
  is_recurring?: boolean | null;
  reminder_offset?: number | null;
  reminder_channel?: string | null;
  external_event_id?: string | null;
  synced_with_google?: boolean;
  synced_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DatabaseSubtaskRow {
  id: string;
  task_id: string;
  title: string;
  completed: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface DatabaseTaskListRow {
  id: string;
  user_id: string;
  name: string;
  color: string;
  icon?: string | null;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export function rowToTask(row: DatabaseTaskRow, subtasks: DatabaseSubtaskRow[] = []): Task {
  return {
    id: row.id,
    ownerId: row.user_id,
    listId: row.list_id,
    title: row.title,
    description: row.description || "",
    completed: row.completed,
    completedAt: row.completed_at || undefined,
    priority: row.priority,
    isImportant: row.is_important,
    inMyDay: row.in_my_day,
    startDate: row.start_date || undefined,
    startTime: row.start_time || undefined,
    dueDate: row.due_date || undefined,
    dueTime: row.due_time || undefined,
    endDate: row.end_date || undefined,
    endTime: row.end_time || undefined,
    isAllDay: row.is_all_day,
    crossesMidnight: row.crosses_midnight,
    timezone: row.timezone || undefined,
    durationMinutes: row.duration_minutes,
    repeat: row.recurrence,
    isRecurring: Boolean(row.is_recurring || (row.recurrence && row.recurrence !== "none")),
    reminder: (row.reminder_setting === "15m" || row.reminder_setting === "30m" || row.reminder_setting === "1h" || row.reminder_setting === "1d" || row.reminder_setting === "2d" || row.reminder_setting === "5m" || row.reminder_setting === "2h" || row.reminder_setting === "at-time" || row.reminder_setting === "custom" ? (row.reminder_setting as Task["reminder"]) : "none"),
    reminderOffset: row.reminder_offset ?? undefined,
    reminderChannel: (row.reminder_channel as ReminderChannel) || undefined,
    googleEventId: row.external_event_id || null,
    syncedWithGoogle: row.synced_with_google ?? false,
    syncedAt: row.synced_at ?? null,
    subtasks: subtasks
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((st) => ({
        id: st.id,
        title: st.title,
        completed: st.completed,
      })),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function taskToRow(task: Task, userId: string): DatabaseTaskRow {
  return {
    id: task.id,
    user_id: userId,
    list_id: task.listId,
    title: task.title,
    description: task.description || "",
    completed: task.completed,
    completed_at: task.completedAt || null,
    priority: task.priority,
    is_important: task.isImportant,
    in_my_day: task.inMyDay,
    start_date: task.startDate || null,
    start_time: task.startTime || null,
    due_date: task.dueDate || null,
    due_time: task.dueTime || null,
    end_date: task.endDate || null,
    end_time: task.endTime || null,
    is_all_day: !!task.isAllDay,
    crosses_midnight: !!task.crossesMidnight,
    timezone: task.timezone || null,
    duration_minutes: task.durationMinutes ?? 60,
    recurrence: task.repeat || "none",
    reminder_setting: task.reminder || "none",
    is_recurring: Boolean(task.isRecurring || (task.repeat && task.repeat !== "none")),
    reminder_offset: task.reminderOffset ?? null,
    reminder_channel: task.reminderChannel || null,
    external_event_id: task.googleEventId || null,
    created_at: task.createdAt || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export function rowToCustomList(row: DatabaseTaskListRow): CustomList {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    icon: row.icon || "folder",
  };
}

export function customListToRow(list: CustomList, userId: string, sortOrder: number = 0): DatabaseTaskListRow {
  return {
    id: list.id,
    user_id: userId,
    name: list.name,
    color: list.color,
    icon: list.icon || "folder",
    sort_order: sortOrder,
  };
}
