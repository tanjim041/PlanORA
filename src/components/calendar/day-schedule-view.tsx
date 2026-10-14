"use client";

import React, { useState, useEffect } from "react";
import { usePlanoraStore } from "@/store/use-planora-store";
import { formatShortDate, format, addDays, subDays, parseISO, isToday } from "@/lib/date-utils";
import { priorityConfig } from "../tasks/task-priority-badge";
import { TaskComposer } from "../tasks/task-composer";
import { calculateRescheduledSlot } from "@/domain/calendar-adapter";
import { getTasksForDate } from "@/domain/task-selectors";
import { 
  ChevronLeft, 
  ChevronRight, 
  Clock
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
    setActiveView,
    updateTask,
    openCreateTaskModal,
    showToast 
  } = usePlanoraStore();

  const currentDateObj = parseISO(selectedDate);
  const [dragOverHour, setDragOverHour] = useState<string | null>(null);
  const [currentMinutesRatio, setCurrentMinutesRatio] = useState<number>(0);

  // Real-time current time line
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const currentH = now.getHours();
      const currentM = now.getMinutes();
      if (currentH >= 7 && currentH <= 21) {
        const totalMinutesFrom7 = (currentH - 7) * 60 + currentM;
        const totalTimelineMinutes = 15 * 60; // 07:00 to 22:00
        setCurrentMinutesRatio((totalMinutesFrom7 / totalTimelineMinutes) * 100);
      } else {
        setCurrentMinutesRatio(-1);
      }
    };
    updateTime();
    const interval = setInterval(updateTime, 60000);
    return () => clearInterval(interval);
  }, []);

  const prevDay = () => {
    setSelectedDate(format(subDays(currentDateObj, 1), "yyyy-MM-dd"));
  };
  const nextDay = () => {
    setSelectedDate(format(addDays(currentDateObj, 1), "yyyy-MM-dd"));
  };
  const resetToToday = () => {
    setSelectedDate(format(new Date(), "yyyy-MM-dd"));
  };

  const dayTasks = getTasksForDate(tasks, selectedDate);

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData("text/plain", taskId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, hourStr: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverHour !== hourStr) setDragOverHour(hourStr);
  };

  const handleDragLeave = (hourStr: string) => {
    if (dragOverHour === hourStr) setDragOverHour(null);
  };

  const handleDrop = (e: React.DragEvent, hourStr: string) => {
    e.preventDefault();
    setDragOverHour(null);

    const taskId = e.dataTransfer.getData("text/plain");
    if (!taskId) return;

    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    const previousSchedule = {
      dueDate: task.dueDate,
      dueTime: task.dueTime,
      endDate: task.endDate,
      endTime: task.endTime,
      isAllDay: task.isAllDay,
      durationMinutes: task.durationMinutes,
      crossesMidnight: task.crossesMidnight,
    };

    const slot = calculateRescheduledSlot(task, selectedDate, hourStr);
    updateTask(taskId, {
      dueDate: selectedDate,
      dueTime: slot.dueTime,
      endDate: slot.endDate,
      endTime: slot.endTime,
      durationMinutes: slot.durationMinutes,
      isAllDay: false,
      crossesMidnight: slot.crossesMidnight,
    });

    showToast(`Rescheduled to ${hourStr}`, "Undo", () => {
      updateTask(taskId, previousSchedule);
    });
  };

  return (
    <div className="mx-auto max-w-4xl px-3 py-4 sm:px-6 sm:py-6 space-y-4 sm:space-y-6">
      {/* Date Header & Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200/80 pb-3.5 dark:border-neutral-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <Clock className="h-4 w-4" />
            <span>Day Agenda</span>
          </div>
          <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 font-sans">
            {format(currentDateObj, "EEEE, MMMM d, yyyy")}
          </h1>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2">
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
              className="rounded-lg bg-white px-2.5 py-1 text-neutral-900 shadow-sm dark:bg-neutral-800 dark:text-neutral-100 font-semibold"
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

          <div className="flex items-center gap-0.5 rounded-xl border border-neutral-200 p-0.5 dark:border-neutral-800">
            <button
              type="button"
              onClick={prevDay}
              className="rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800 touch-target flex items-center justify-center"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextDay}
              className="rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800 touch-target flex items-center justify-center"
              aria-label="Next day"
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
      <div className="relative rounded-2xl border border-neutral-200/90 bg-white p-3.5 sm:p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900/60 space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
          Chronological Schedule ({dayTasks.length} items)
        </h2>

        <div className="relative divide-y divide-neutral-100 dark:divide-neutral-800/80">
          {TIMELINE_HOURS.map((hour) => {
            const hourSlotTasks = dayTasks.filter((t) => {
              if (!t.dueTime) return false;
              const taskHour = t.dueTime.split(":")[0];
              const h = hour.split(":")[0];
              return taskHour === h;
            });
            const isTarget = dragOverHour === hour;

            return (
              <div
                key={hour}
                onDragOver={(e) => handleDragOver(e, hour)}
                onDragLeave={() => handleDragLeave(hour)}
                onDrop={(e) => handleDrop(e, hour)}
                onClick={(e) => {
                  if (e.target === e.currentTarget || (e.target as HTMLElement).tagName === "SPAN") {
                    openCreateTaskModal({ date: selectedDate, time: hour });
                  }
                }}
                className={`group flex items-start gap-2.5 sm:gap-4 py-2.5 min-h-[56px] rounded-lg px-2 transition-colors cursor-pointer ${
                  isTarget
                    ? "bg-emerald-50 dark:bg-emerald-950/40 ring-1 ring-emerald-500"
                    : "hover:bg-neutral-50/50 dark:hover:bg-neutral-800/20"
                }`}
              >
                <div className="w-12 sm:w-14 shrink-0 font-mono text-[11px] sm:text-xs font-semibold text-neutral-400 dark:text-neutral-500 pt-0.5">
                  {hour}
                </div>

                <div className="flex-1 space-y-1.5">
                  {hourSlotTasks.map((t) => {
                    const cfg = priorityConfig[t.priority];
                    return (
                      <div
                        key={t.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, t.id)}
                        onClick={() => setSelectedTaskId(t.id)}
                        className={`flex items-center justify-between rounded-xl border p-2.5 text-xs transition-all cursor-grab active:cursor-grabbing shadow-xs ${
                          t.completed
                            ? "line-through opacity-50 bg-neutral-100 border-neutral-200 text-neutral-500 dark:bg-neutral-800"
                            : `${cfg.bgLight} ${cfg.borderColor} ${cfg.textColor} ${cfg.bgDark}`
                        }`}
                        title={`${t.title} (drag to move slot)`}
                      >
                        <div className="flex items-center gap-2 font-medium truncate">
                          <span className={`h-2 w-2 rounded-full shrink-0 ${cfg.dotColor}`} />
                          <span className="truncate">{t.title}</span>
                        </div>
                        {t.endTime && (
                          <span className="font-mono text-[10px] opacity-75 shrink-0 pl-2">
                            {t.dueTime}–{t.endTime}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Kinetic Current Time Line (if viewing today) */}
          {currentMinutesRatio > 0 && isToday(currentDateObj) && (
            <div
              className="absolute left-14 right-0 pointer-events-none z-10 flex items-center"
              style={{ top: `${currentMinutesRatio}%` }}
            >
              <div className="h-2 w-2 rounded-full bg-rose-500 -ml-1 ring-2 ring-white dark:ring-neutral-900" />
              <div className="h-0.5 flex-1 bg-rose-500/80 shadow-xs" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
