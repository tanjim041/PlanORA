"use client";

import React from "react";
import { usePlanoraStore } from "@/store/use-planora-store";
import { formatShortDate, format, addDays, subDays, parseISO, isToday } from "@/lib/date-utils";
import { priorityConfig } from "../tasks/task-priority-badge";
import { TaskComposer } from "../tasks/task-composer";
import { 
  ChevronLeft, 
  ChevronRight, 
  Clock, 
  Calendar as CalendarIcon,
  CheckCircle2,
  Plus
} from "lucide-react";

const TIMELINE_HOURS = Array.from({ length: 15 }, (_, i) => {
  const h = i + 7;
  return `${h.toString().padStart(2, "0")}:00`;
});

export const DayScheduleView: React.FC = () => {
  const { 
    tasks, 
    selectedDate, 
    setSelectedDate, 
    setSelectedTaskId,
    setActiveView 
  } = usePlanoraStore();

  const currentDateObj = parseISO(selectedDate);

  const prevDay = () => {
    setSelectedDate(format(subDays(currentDateObj, 1), "yyyy-MM-dd"));
  };
  const nextDay = () => {
    setSelectedDate(format(addDays(currentDateObj, 1), "yyyy-MM-dd"));
  };
  const resetToToday = () => {
    setSelectedDate(format(new Date(), "yyyy-MM-dd"));
  };

  const dayTasks = tasks.filter((t) => t.dueDate === selectedDate);
  const activeTasks = dayTasks.filter((t) => !t.completed);
  const completedTasks = dayTasks.filter((t) => t.completed);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 md:px-8 space-y-6">
      {/* Date Header & Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200/80 pb-4 dark:border-neutral-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <Clock className="h-4 w-4" />
            <span>Day Agenda</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 font-sans">
            {format(currentDateObj, "EEEE, MMMM d, yyyy")}
          </h1>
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
              className="rounded-lg px-2.5 py-1 text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
            >
              Week
            </button>
            <button
              type="button"
              onClick={() => setActiveView("calendar-day")}
              className="rounded-lg bg-white px-2.5 py-1 text-neutral-900 shadow-sm dark:bg-neutral-800 dark:text-neutral-100"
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

          <button
            type="button"
            onClick={resetToToday}
            className="rounded-lg border border-neutral-200 px-2.5 py-1 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800 transition-colors"
          >
            Today
          </button>

          <div className="flex items-center gap-1 rounded-xl border border-neutral-200 p-1 dark:border-neutral-800">
            <button
              type="button"
              onClick={prevDay}
              className="rounded-lg p-1 text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextDay}
              className="rounded-lg p-1 text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Task Composer for this Day */}
      <TaskComposer
        defaultDate={selectedDate}
        placeholder={`Add task for ${formatShortDate(selectedDate)}...`}
      />

      {/* Hourly Timeline Grid */}
      <div className="rounded-2xl border border-neutral-200/90 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900/60 space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
          Chronological Schedule ({dayTasks.length} items)
        </h2>

        <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
          {TIMELINE_HOURS.map((hour) => {
            const hourSlotTasks = dayTasks.filter((t) => {
              if (!t.dueTime) return false;
              const taskHour = t.dueTime.split(":")[0];
              const h = hour.split(":")[0];
              return taskHour === h;
            });

            return (
              <div
                key={hour}
                className="group flex items-start gap-4 py-3 min-h-[55px] hover:bg-neutral-50/50 dark:hover:bg-neutral-800/20 rounded-lg px-2 transition-colors"
              >
                <div className="w-14 shrink-0 font-mono text-xs font-semibold text-neutral-400 dark:text-neutral-500 pt-0.5">
                  {hour}
                </div>

                <div className="flex-1 space-y-2">
                  {hourSlotTasks.map((t) => {
                    const cfg = priorityConfig[t.priority];
                    return (
                      <div
                        key={t.id}
                        onClick={() => setSelectedTaskId(t.id)}
                        className={`flex items-center justify-between rounded-xl border p-3 cursor-pointer transition-all ${
                          cfg.bgLight
                        } ${cfg.borderColor} ${cfg.bgDark} hover:shadow-xs`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className={`h-2 w-2 rounded-full ${cfg.dotColor}`} />
                          <span
                            className={`text-xs font-semibold ${cfg.textColor} ${
                              t.completed ? "line-through opacity-60" : ""
                            }`}
                          >
                            {t.title}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 dark:text-neutral-400">
                          <span>
                            {t.dueTime}
                            {t.endTime ? ` - ${t.endTime}` : ""}
                          </span>
                          {t.durationMinutes && (
                            <span className="rounded-md bg-white/60 dark:bg-neutral-800/60 px-1.5 py-0.5 text-[10px]">
                              {t.durationMinutes}m
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {hourSlotTasks.length === 0 && (
                    <div className="h-6 flex items-center text-xs text-neutral-300 dark:text-neutral-700 opacity-0 group-hover:opacity-100 transition-opacity">
                      <span>— Open focus slot</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
