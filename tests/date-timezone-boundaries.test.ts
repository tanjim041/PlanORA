import { describe, it, expect } from "vitest";
import { 
  formatShortDate, 
  getTodayDateString, 
  parseISO, 
  addDays, 
  subDays,
  getWeekDays,
  getMonthMatrix
} from "@/lib/date-utils";
import { calculateRescheduledSlot, calculateTaskDuration } from "@/domain/calendar-adapter";
import { Task } from "@/domain/types";

describe("Date & Timezone Boundary Scenarios", () => {
  it("formats dates reliably in ISO YYYY-MM-DD", () => {
    const today = getTodayDateString();
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("handles month rollover arithmetic safely", () => {
    const endOfMonth = parseISO("2026-10-31");
    const nextDay = addDays(endOfMonth, 1);
    expect(nextDay.getMonth()).toBe(10); // 10 is November in JS 0-indexed months
    expect(nextDay.getDate()).toBe(1);
  });

  it("handles leap year rollover safely", () => {
    const feb28Leap = parseISO("2028-02-28");
    const feb29 = addDays(feb28Leap, 1);
    expect(feb29.getDate()).toBe(29);
    const mar1 = addDays(feb29, 1);
    expect(mar1.getMonth()).toBe(2); // March
    expect(mar1.getDate()).toBe(1);
  });

  it("respects Monday vs Sunday week start boundaries", () => {
    const wednesday = parseISO("2026-10-14"); // A Wednesday

    // Week starting Monday
    const monWeek = getWeekDays(wednesday, true);
    expect(monWeek.length).toBe(7);
    expect(monWeek[0].getDay()).toBe(1); // Monday

    // Week starting Sunday
    const sunWeek = getWeekDays(wednesday, false);
    expect(sunWeek.length).toBe(7);
    expect(sunWeek[0].getDay()).toBe(0); // Sunday
  });

  it("accurately handles cross-midnight task rescheduling", () => {
    const overnightTask: Task = {
      id: "overnight-1",
      title: "Night Shift Operations",
      completed: false,
      priority: "high",
      listId: "work",
      startDate: "2026-10-13",
      dueDate: "2026-10-13",
      dueTime: "22:00",
      endTime: "02:00",
      crossesMidnight: true,
      isImportant: false,
      inMyDay: false,
      subtasks: [],
      createdAt: "2026-10-13T00:00:00Z",
    };

    // Duration should be 4 hours = 240 minutes
    const duration = calculateTaskDuration(overnightTask);
    expect(duration).toBe(240);

    // Reschedule slot to start at 23:00
    const slot = calculateRescheduledSlot(overnightTask, "2026-10-14", "23:00");
    expect(slot.dueTime).toBe("23:00");
    expect(slot.endTime).toBe("03:00");
    expect(slot.durationMinutes).toBe(240);
  });
});
