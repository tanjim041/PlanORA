"use client";

import React, { useState } from "react";
import { usePlanoraStore } from "@/store/use-planora-store";
import { 
  getWeekDays, 
  format, 
  isToday, 
  addDays, 
  subDays 
} from "@/lib/date-utils";
import { priorityConfig } from "../tasks/task-priority-badge";
import { 
  ChevronLeft, 
  ChevronRight, 
  Clock, 
  Plus 
} from "lucide-react";

const HOURS = [
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
  "20:00",
];

export const WeekCalendarView: React.FC = () => {
  const { 
    tasks, 
    preferences, 
    setSelectedTaskId, 
    setSelectedDate, 
    setActiveView,
    setCreateModalOpen,
    addTask 
  } = usePlanoraStore();

  const [referenceDate, setReferenceDate] = useState(new Date());

  const weekDays = getWeekDays(referenceDate, preferences.weekStartMonday);

  const prevWeek = () => setReferenceDate(subDays(referenceDate, 7));
  const nextWeek = () => setReferenceDate(addDays(referenceDate, 7));
  const resetToToday = () => setReferenceDate(new Date());

  const handleSlotClick = (dateStr: string, hourStr: string) => {
    setSelectedDate(dateStr);
    addTask({
      title: `Scheduled Focus (${hourStr})`,
      completed: false,
      priority: "medium",
      listId: "work",
      dueDate: dateStr,
      dueTime: hourStr,
      endTime: `${parseInt(hourStr.split(":")[0]) + 1}:00`,
      isImportant: false,
      inMyDay: dateStr === format(new Date(), "yyyy-MM-dd"),
      subtasks: [],
      syncedWithGoogle: preferences.autoSyncGoogle,
    });
  };

  return (
    <div className="flex flex-col h-full px-4 py-4 md:px-8 space-y-4">
      {/* Navigation Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200/80 pb-4 dark:border-neutral-800">
        <div className="flex items-center gap-3">
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 font-sans">
            {format(weekDays[0], "MMM d")} – {format(weekDays[6], "MMM d, yyyy")}
          </h1>
          <button
            type="button"
            onClick={resetToToday}
            className="rounded-lg border border-neutral-200 px-2.5 py-1 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800 transition-colors"
          >
            Today
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Quick View Switcher */}
          <div className="flex items-center rounded-xl border border-neutral-200/90 bg-neutral-50/60 p-1 dark:border-neutral-800 dark:bg-neutral-900/60 text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveView("calendar-month")}
              className="rounded-lg px-2.5 py-1 text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setActiveView("calendar-week")}
              className="rounded-lg bg-white px-2.5 py-1 text-neutral-900 shadow-sm dark:bg-neutral-800 dark:text-neutral-100"
            >
              Week
            </button>
            <button
              type="button"
              onClick={() => setActiveView("calendar-day")}
              className="rounded-lg px-2.5 py-1 text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
            >
              Day
            </button>
            <button
              type="button"
              onClick={() => setActiveView("split")}
              className="rounded-lg px-2.5 py-1 text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
            >
              Split View
            </button>
          </div>

          {/* Chevrons */}
          <div className="flex items-center gap-1 rounded-xl border border-neutral-200 p-1 dark:border-neutral-800">
            <button
              type="button"
              onClick={prevWeek}
              className="rounded-lg p-1 text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextWeek}
              className="rounded-lg p-1 text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Week Grid Container */}
      <div className="flex-1 overflow-x-auto rounded-2xl border border-neutral-200/90 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900/60">
        <div className="min-w-[700px]">
          {/* Header Row with Day Names & Dates */}
          <div className="grid grid-cols-8 border-b border-neutral-200/80 bg-neutral-50/70 text-center text-xs dark:border-neutral-800 dark:bg-neutral-900/80">
            <div className="p-3 text-[11px] font-semibold text-neutral-400 border-r border-neutral-200/60 dark:border-neutral-800/60">
              Time
            </div>
            {weekDays.map((day) => {
              const current = isToday(day);
              return (
                <div
                  key={day.toISOString()}
                  className={`p-2.5 border-r border-neutral-200/60 dark:border-neutral-800/60 last:border-r-0 ${
                    current ? "bg-emerald-50/50 dark:bg-emerald-950/20" : ""
                  }`}
                >
                  <div className="text-[11px] font-semibold uppercase text-neutral-500 dark:text-neutral-400">
                    {format(day, "EEE")}
                  </div>
                  <div
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold mt-0.5 ${
                      current
                        ? "bg-emerald-600 text-white dark:bg-emerald-500"
                        : "text-neutral-800 dark:text-neutral-200"
                    }`}
                  >
                    {format(day, "d")}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Hourly Rows */}
          <div className="divide-y divide-neutral-200/60 dark:divide-neutral-800/60">
            {HOURS.map((hour) => {
              return (
                <div key={hour} className="grid grid-cols-8 min-h-[58px]">
                  {/* Hour label */}
                  <div className="p-2 text-right text-[11px] font-medium font-mono text-neutral-400 border-r border-neutral-200/60 dark:border-neutral-800/60">
                    {hour}
                  </div>

                  {/* 7 Columns for the 7 Days */}
                  {weekDays.map((day) => {
                    const dateStr = format(day, "yyyy-MM-dd");
                    // Tasks that fall into this hour
                    const slotTasks = tasks.filter((t) => {
                      if (t.dueDate !== dateStr) return false;
                      if (!t.dueTime) return false;
                      const taskHour = t.dueTime.split(":")[0];
                      const currentHour = hour.split(":")[0];
                      return taskHour === currentHour;
                    });

                    return (
                      <div
                        key={`${dateStr}-${hour}`}
                        onClick={() => handleSlotClick(dateStr, hour)}
                        className="group relative p-1 border-r border-neutral-200/60 dark:border-neutral-800/60 last:border-r-0 hover:bg-neutral-50/70 dark:hover:bg-neutral-800/30 transition-colors cursor-pointer"
                      >
                        {/* Tasks positioned in this slot */}
                        {slotTasks.map((t) => {
                          const cfg = priorityConfig[t.priority];
                          return (
                            <div
                              key={t.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedTaskId(t.id);
                              }}
                              className={`rounded-lg border p-1.5 text-[11px] font-medium transition-all ${cfg.bgLight} ${cfg.textColor} ${cfg.borderColor} ${cfg.bgDark} hover:shadow-xs`}
                            >
                              <div className="flex items-center gap-1 font-semibold">
                                <span className={`h-1.5 w-1.5 rounded-full ${cfg.dotColor}`} />
                                <span className="font-mono text-[10px]">
                                  {t.dueTime}
                                  {t.endTime ? `-${t.endTime}` : ""}
                                </span>
                              </div>
                              <div className="truncate mt-0.5">{t.title}</div>
                            </div>
                          );
                        })}

                        {/* Hover plus to quick add */}
                        {slotTasks.length === 0 && (
                          <div className="hidden group-hover:flex items-center justify-center h-full text-neutral-300 dark:text-neutral-600">
                            <Plus className="h-3.5 w-3.5" />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
