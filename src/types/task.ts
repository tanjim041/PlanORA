export type PriorityLevel = 'urgent' | 'high' | 'medium' | 'low';

export type TaskListCategory = 
  | 'my-day' 
  | 'inbox' 
  | 'upcoming' 
  | 'important' 
  | 'completed' 
  | 'calendar-month'
  | 'calendar-week'
  | 'calendar-day'
  | 'split'
  | string;

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export type ReminderTiming = 'none' | 'at-time' | '15m' | '30m' | '1h' | '1d';
export type RepeatOption = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export interface Task {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  completedAt?: string;
  priority: PriorityLevel;
  listId: string; // e.g. 'inbox', 'work', 'personal', 'deep-work'
  dueDate?: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  endTime?: string; // HH:mm
  durationMinutes?: number;
  isImportant: boolean;
  inMyDay: boolean;
  subtasks: Subtask[];
  reminder?: ReminderTiming;
  repeat?: RepeatOption;
  syncedWithGoogle?: boolean;
  createdAt: string;
  color?: string;
}

export interface CustomList {
  id: string;
  name: string;
  icon?: string;
  color: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  type: 'reminder' | 'deadline' | 'overdue' | 'sync';
  read: boolean;
  taskId?: string;
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  weekStartMonday: boolean;
  defaultPriority: PriorityLevel;
  defaultReminder: ReminderTiming;
  googleCalendarConnected: boolean;
  autoSyncGoogle: boolean;
  soundEnabled: boolean;
  compactCalendar: boolean;
}
