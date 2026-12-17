"use client";

import React from "react";
import { usePlanoraStore } from "@/store/use-planora-store";
import { MonthCalendarView } from "./month-calendar-view";
import { WeekCalendarView } from "./week-calendar-view";
import { DayScheduleView } from "./day-schedule-view";

export const CalendarContainer: React.FC = () => {
  const { activeView } = usePlanoraStore();

  if (activeView === "calendar-week") {
    return <WeekCalendarView />;
  }
  if (activeView === "calendar-day") {
    return <DayScheduleView />;
  }
  return <MonthCalendarView />;
};
