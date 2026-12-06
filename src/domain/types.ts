export type PriorityLevel = 'urgent' | 'high' | 'medium' | 'low';

export type TaskListCategory = 
  | 'my-day' 
  | 'inbox' 
  | 'upcoming' 
  | 'important' 
  | 'completed' 
  | 'all'
  | 'calendar-month'
  | 'calendar-week'
  | 'calendar-day'
  | 'split'
  | string;

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
  completedAt?: string;
  order?: number;
}

export type ReminderTiming = 'none' | 'at-time' | '5m' | '15m' | '30m' | '1h' | '2h' | '1d' | '2d' | 'custom';
export type RepeatOption = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly' | 'custom';
export type ReminderChannel = 'in_app' | 'push' | 'both';

export type RecurrenceFrequency = 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly' | 'custom';
export type RecurrenceEndType = 'never' | 'on_date' | 'after_count';

export interface RecurrenceRule {
  id?: string;
  taskId?: string;
  frequency: RecurrenceFrequency;
  interval?: number; // e.g. every 2 weeks (default 1)
  daysOfWeek?: number[]; // [0..6] (0 = Sunday, 1 = Monday, etc.)
  dayOfMonth?: number; // 1..31 or -1 for last day
  monthOfYear?: number; // 1..12
  endType: RecurrenceEndType;
  endDate?: string; // YYYY-MM-DD
  endCount?: number;
}

export interface TaskOccurrence {
  id: string;
  taskId: string;
  userId?: string;
  occurrenceDate: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  completed: boolean;
  completedAt?: string;
  skipped?: boolean;
  titleOverride?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ScheduledReminderJob {
  id: string;
  taskId: string;
  occurrenceId?: string | null;
  userId: string;
  remindAt: string; // ISO 8601
  offsetMinutes: number;
  channel: ReminderChannel;
  status: 'pending' | 'processing' | 'delivered' | 'failed' | 'cancelled';
  attempts: number;
  lastError?: string | null;
  deliveredAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PushSubscriptionRecord {
  id: string;
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string;
  createdAt: string;
}

export interface Task {
  id: string;
  ownerId?: string;
  title: string;
  description?: string;
  completed: boolean;
  completedAt?: string;
  priority: PriorityLevel;
  listId: string;
  
  // Date semantics: distinguish undated, date-only, timed schedules, due dates, scheduled start times
  isAllDay?: boolean;
  dueDate?: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  startDate?: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endDate?: string; // YYYY-MM-DD
  endTime?: string; // HH:mm
  crossesMidnight?: boolean;
  timezone?: string;
  
  durationMinutes?: number;
  isImportant: boolean;
  inMyDay: boolean;
  subtasks: Subtask[];
  reminder?: ReminderTiming;
  reminderOffset?: number; // in minutes before due date/time
  reminderChannel?: ReminderChannel;
  repeat?: RepeatOption;
  isRecurring?: boolean;
  recurrenceRule?: RecurrenceRule | null;
  occurrences?: TaskOccurrence[];
  
  // Google integration metadata
  googleEventId?: string | null;
  syncedWithGoogle?: boolean;
  syncedAt?: string | null;
  
  createdAt: string;
  updatedAt?: string;
  color?: string;
}

export interface CustomList {
  id: string;
  name: string;
  icon?: string;
  color: string;
  createdAt?: string;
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

export interface UserSession {
  isAuthenticated: boolean;
  userEmail: string;
  userName: string;
  userAvatar: string;
  isDemo: boolean;
  userId?: string;
}

export type TaskSortOption = 'recommended' | 'dueDate' | 'priority' | 'title' | 'createdAt';
export type TaskFilterDateOption = 'all' | 'overdue' | 'today' | 'upcoming' | 'undated';

export interface TaskFilterOptions {
  searchQuery?: string;
  listId?: string;
  priority?: PriorityLevel | 'all';
  dateFilter?: TaskFilterDateOption;
  showCompleted?: boolean;
  sortBy?: TaskSortOption;
}

export type CalendarSyncStatus = 'connected' | 'syncing' | 'needs_attention' | 'disconnected';

export interface GoogleCalendarConnection {
  calendarSelected?: boolean;
  id: string;
  userId: string;
  calendarId: string;
  calendarName: string;
  status: CalendarSyncStatus;
  errorMessage?: string;
  lastSyncedAt?: string;
  twoWayEnabled: boolean;
  nextSyncToken?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface GoogleCalendarEventLink {
  id: string;
  userId: string;
  taskId: string;
  googleEventId: string;
  calendarId: string;
  etag?: string;
  syncHash?: string;
  status: 'synced' | 'pending' | 'error';
  errorMessage?: string;
  lastSyncedAt: string;
}

export interface GoogleCalendarSyncJob {
  id: string;
  userId: string;
  taskId?: string;
  action: 'create' | 'update' | 'delete' | 'reconcile_inbound';
  payload?: Record<string, unknown>;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  attempts: number;
  lastError?: string;
  nextAttemptAt: string;
}

export interface GoogleCalendarSummary {
  id: string;
  summary: string;
  primary?: boolean;
  accessRole: string;
  backgroundColor?: string;
}

