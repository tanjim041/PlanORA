import { z } from "zod";

export const PriorityLevelSchema = z.enum(["urgent", "high", "medium", "low"]);
export type PriorityLevel = z.infer<typeof PriorityLevelSchema>;

export const ReminderTimingSchema = z.enum(["none", "at-time", "15m", "30m", "1h", "1d"]);
export type ReminderTiming = z.infer<typeof ReminderTimingSchema>;

export const RepeatOptionSchema = z.enum(["none", "daily", "weekdays", "weekly", "monthly"]);
export type RepeatOption = z.infer<typeof RepeatOptionSchema>;

export const SubtaskSchema = z.object({
  id: z.string(),
  title: z.string().min(1, "Subtask title is required").trim(),
  completed: z.boolean().default(false),
  completedAt: z.string().optional(),
  order: z.number().default(0),
});
export type Subtask = z.infer<typeof SubtaskSchema>;

export const TaskSchema = z.object({
  id: z.string(),
  ownerId: z.string().default("demo-user"),
  title: z.string().trim().min(1, "Task title is required"),
  description: z.string().optional(),
  completed: z.boolean().default(false),
  completedAt: z.string().optional(),
  priority: PriorityLevelSchema.default("medium"),
  listId: z.string().default("inbox"),
  
  // Date semantics
  isAllDay: z.boolean().default(false),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid due date format").optional(),
  dueTime: z.string().regex(/^\d{2}:\d{2}$/, "Invalid time format").optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid start date format").optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Invalid start time format").optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid end date format").optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Invalid end time format").optional(),
  crossesMidnight: z.boolean().default(false),
  timezone: z.string().default("UTC"),
  
  durationMinutes: z.number().int().nonnegative().optional(),
  isImportant: z.boolean().default(false),
  inMyDay: z.boolean().default(false),
  
  subtasks: z.array(SubtaskSchema).default([]),
  reminder: ReminderTimingSchema.default("none"),
  repeat: RepeatOptionSchema.default("none"),
  
  // Nullable future integration metadata
  googleEventId: z.string().nullable().optional(),
  syncedWithGoogle: z.boolean().default(false),
  syncedAt: z.string().nullable().optional(),
  
  createdAt: z.string(),
  updatedAt: z.string().optional(),
  color: z.string().optional(),
}).refine((data) => {
  // Validate date ordering if both are present
  if (data.startDate && data.endDate) {
    if (data.endDate < data.startDate) return false;
  }
  return true;
}, {
  message: "End date cannot be earlier than start date",
  path: ["endDate"],
}).refine((data) => {
  // Validate time ordering on same day unless cross-midnight is flagged
  const sameDay = (data.startDate && data.endDate && data.startDate === data.endDate) || (!data.startDate && !data.endDate);
  if (sameDay && data.startTime && data.endTime && !data.crossesMidnight) {
    if (data.endTime < data.startTime) return false;
  }
  return true;
}, {
  message: "End time cannot be earlier than start time unless marked as crossing midnight",
  path: ["endTime"],
});

export type Task = z.infer<typeof TaskSchema>;

export const TaskFormInputSchema = z.object({
  title: z.string().trim().min(1, "Task title is required"),
  description: z.string().optional(),
  priority: PriorityLevelSchema.default("medium"),
  listId: z.string().default("inbox"),
  isAllDay: z.boolean().default(false),
  dueDate: z.string().optional(),
  dueTime: z.string().optional(),
  startDate: z.string().optional(),
  startTime: z.string().optional(),
  endDate: z.string().optional(),
  endTime: z.string().optional(),
  crossesMidnight: z.boolean().default(false),
  durationMinutes: z.number().int().nonnegative().optional(),
  inMyDay: z.boolean().default(false),
  isImportant: z.boolean().default(false),
  reminder: ReminderTimingSchema.default("none"),
  repeat: RepeatOptionSchema.default("none"),
}).refine((data) => {
  if (data.startDate && data.endDate && data.endDate < data.startDate) {
    return false;
  }
  return true;
}, {
  message: "End date cannot precede start date",
  path: ["endDate"],
}).refine((data) => {
  const sameDay = (data.startDate && data.endDate && data.startDate === data.endDate) || (!data.startDate && !data.endDate);
  if (sameDay && data.startTime && data.endTime && !data.crossesMidnight) {
    if (data.endTime < data.startTime) return false;
  }
  return true;
}, {
  message: "End time cannot precede start time unless crossing midnight",
  path: ["endTime"],
});

export type TaskFormInput = z.infer<typeof TaskFormInputSchema>;

export const CustomListSchema = z.object({
  id: z.string(),
  name: z.string().min(1, "List name is required").trim(),
  color: z.string().default("#3B82F6"),
  icon: z.string().optional(),
  createdAt: z.string().optional(),
});
export type CustomList = z.infer<typeof CustomListSchema>;

export const UserPreferencesSchema = z.object({
  theme: z.enum(["light", "dark", "system"]).default("system"),
  weekStartMonday: z.boolean().default(true),
  defaultPriority: PriorityLevelSchema.default("medium"),
  defaultReminder: ReminderTimingSchema.default("none"),
  googleCalendarConnected: z.boolean().default(false),
  autoSyncGoogle: z.boolean().default(false),
  soundEnabled: z.boolean().default(true),
  compactCalendar: z.boolean().default(false),
});
export type UserPreferences = z.infer<typeof UserPreferencesSchema>;
