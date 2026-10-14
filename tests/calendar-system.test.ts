import { describe, it, expect } from "vitest";
import { 
  taskToCalendarEvent, 
  calculateTaskDuration, 
  calculateRescheduledSlot 
} from "@/domain/calendar-adapter";
import { Task } from "@/domain/types";

describe("Calendar Adapter & Date Semantics", () => {
  const baseTask: Task = {
    id: "task-timed-1",
    title: "Quarterly Strategy Sync",
    completed: false,
    priority: "high",
    listId: "work",
    isImportant: true,
    inMyDay: true,
    subtasks: [],
    createdAt: "2026-10-10T10:00:00Z",
  };

  it("returns null for undated tasks so they do not fabricate timed appointments", () => {
    const undatedTask: Task = { ...baseTask, dueDate: undefined, startDate: undefined };
    const event = taskToCalendarEvent(undatedTask);
    expect(event).toBeNull();
  });

  it("correctly identifies all-day / date-only tasks", () => {
    const dateOnlyTask: Task = { 
      ...baseTask, 
      dueDate: "2026-10-15", 
      isAllDay: true, 
      dueTime: undefined 
    };
    const event = taskToCalendarEvent(dateOnlyTask);
    expect(event).not.toBeNull();
    expect(event?.isAllDay).toBe(true);
    expect(event?.startTime).toBeUndefined();
    expect(event?.startDate).toBe("2026-10-15");
  });

  it("calculates accurate duration for timed tasks", () => {
    const timedTask: Task = {
      ...baseTask,
      dueDate: "2026-10-15",
      dueTime: "09:30",
      endTime: "11:00",
      durationMinutes: 90,
      isAllDay: false,
    };
    const duration = calculateTaskDuration(timedTask);
    expect(duration).toBe(90);
  });

  it("preserves duration when moving a timed task to a new slot", () => {
    const timedTask: Task = {
      ...baseTask,
      dueDate: "2026-10-15",
      dueTime: "10:00",
      endTime: "11:30", // 90 minutes
      durationMinutes: 90,
      isAllDay: false,
    };

    // Moving to tomorrow at 14:00
    const rescheduled = calculateRescheduledSlot(timedTask, "2026-10-16", "14:00");
    expect(rescheduled.dueDate).toBe("2026-10-16");
    expect(rescheduled.dueTime).toBe("14:00");
    expect(rescheduled.endTime).toBe("15:30"); // 14:00 + 90 min = 15:30
    expect(rescheduled.durationMinutes).toBe(90);
  });

  it("handles overnight cross-midnight duration calculation", () => {
    const overnightTask: Task = {
      ...baseTask,
      dueDate: "2026-10-15",
      dueTime: "23:00",
      endTime: "02:00",
      crossesMidnight: true,
      isAllDay: false,
    };
    const duration = calculateTaskDuration(overnightTask);
    expect(duration).toBe(180); // 3 hours = 180 min
  });

  it("reschedules overnight tasks across midnight with correct next-day endDate", () => {
    const lateNightTask: Task = {
      ...baseTask,
      dueDate: "2026-10-15",
      dueTime: "22:00",
      endTime: "00:00",
      durationMinutes: 120, // 2 hours
      isAllDay: false,
    };
    // Reschedule to 23:30, 2-hour duration crosses midnight into 01:30 next day
    const rescheduled = calculateRescheduledSlot(lateNightTask, "2026-10-15", "23:30");
    expect(rescheduled.dueDate).toBe("2026-10-15");
    expect(rescheduled.dueTime).toBe("23:30");
    expect(rescheduled.endTime).toBe("01:30");
    expect(rescheduled.endDate).toBe("2026-10-16");
    expect(rescheduled.crossesMidnight).toBe(true);
    expect(rescheduled.isAllDay).toBe(false);
  });

  it("correctly converts an all-day task to a timed slot when scheduled with start time", () => {
    const allDayTask: Task = {
      ...baseTask,
      dueDate: "2026-10-15",
      isAllDay: true,
      dueTime: undefined,
      endTime: undefined,
      durationMinutes: 60,
    };
    const rescheduled = calculateRescheduledSlot(allDayTask, "2026-10-15", "10:00");
    expect(rescheduled.isAllDay).toBe(false);
    expect(rescheduled.dueDate).toBe("2026-10-15");
    expect(rescheduled.dueTime).toBe("10:00");
    expect(rescheduled.endTime).toBe("11:00");
    expect(rescheduled.durationMinutes).toBe(60);
  });
});

