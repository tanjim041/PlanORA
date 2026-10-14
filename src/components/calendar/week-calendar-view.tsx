"use client";

import React, { useState, useEffect } from "react";
import { usePlanoraStore } from "@/store/use-planora-store";
import { 
  getWeekDays, 
  format, 
  isToday, 
  addDays, 
  subDays,
  parseISO 
} from "@/lib/date-utils";
import { priorityConfig } from "../tasks/task-priority-badge";
import { calculateRescheduledSlot } from "@/domain/calendar-adapter";
import { getTasksForDate } from "@/domain/task-selectors";
import { 
  ChevronLeft, 
  ChevronRight, 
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
    updateTask,
    openCreateTaskModal,
    showToast 
  } = usePlanoraStore();

  const [referenceDate, setReferenceDate] = useState(new Date());
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);
  const [currentMinutesRatio, setCurrentMinutesRatio] = useState<number>(0);

  // Calculate real-time current time line position
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const currentH = now.getHours();
      const currentM = now.getMinutes();
      if (currentH >= 8 && currentH <= 20) {
        const totalMinutesFrom8 = (currentH - 8) * 60 + currentM;
        const totalDayMinutes = 13 * 60; // 08:00 to 21:00
        setCurrentMinutesRatio((totalMinutesFrom8 / totalDayMinutes) * 100);
      } else {
        setCurrentMinutesRatio(-1);
      }
    };
    updateTime();
    const interval = setInterval(updateTime, 60000);
    return () => clearInterval(interval);
  }, []);

  const weekDays = getWeekDays(referenceDate, preferences.weekStartMonday);

  const prevWeek = () => setReferenceDate(subDays(referenceDate, 7));
  const nextWeek = () => setReferenceDate(addDays(referenceDate, 7));
  const resetToToday = () => setReferenceDate(new Date());

  const handleSlotClick = (dateStr: string, hourStr: string) => {
    setSelectedDate(dateStr);
    openCreateTaskModal({ date: dateStr, time: hourStr });
  };

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData("text/plain", taskId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, slotId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverSlot !== slotId) {
      setDragOverSlot(slotId);
    }
  };

  const handleDragLeave = (slotId: string) => {
    if (dragOverSlot === slotId) {
      setDragOverSlot(null);
    }
  };

  const handleDrop = (e: React.DragEvent, targetDateStr: string, hourStr: string) => {
    e.preventDefault();
    setDragOverSlot(null);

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

    const slot = calculateRescheduledSlot(task, targetDateStr, hourStr);
    updateTask(taskId, {
      dueDate: slot.dueDate,
      dueTime: slot.dueTime,
      endDate: slot.endDate,
      endTime: slot.endTime,
      durationMinutes: slot.durationMinutes,
      isAllDay: false,
      crossesMidnight: slot.crossesMidnight,
    });

    showToast(
      `Scheduled for ${format(parseISO(targetDateStr), "MMM d")} at ${hourStr}`,
      "Undo",
      () => {
        updateTask(taskId, previousSchedule);
      }
    );
  };

  return (
    <div className="flex flex-col h-full px-3 py-3 sm:px-6 sm:py-5 space-y-4">
      {/* Navigation Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200/80 pb-3.5 dark:border-neutral-800">
        <div className="flex items-center justify-between sm:justify-start gap-2.5">
          <div className="flex items-center gap-2">
            <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 font-sans">
              {format(weekDays[0], "MMM d")} – {format(weekDays[6], "MMM d, yyyy")}
            </h1>
            <button
              type="button"
              onClick={resetToToday}
              className="rounded-lg border border-neutral-200 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800 transition-colors"
            >
              Today
            </button>
          </div>

          <div className="flex items-center gap-0.5 rounded-xl border border-neutral-200 p-0.5 dark:border-neutral-800">
            <button
              type="button"
              onClick={prevWeek}
              className="rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800 touch-target flex items-center justify-center"
              aria-label="Previous week"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextWeek}
              className="rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800 touch-target flex items-center justify-center"
              aria-label="Next week"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* View Switcher */}
        <div className="flex items-center justify-center rounded-xl border border-neutral-200/90 bg-neutral-50/60 p-1 dark:border-neutral-800 dark:bg-neutral-900/60 text-xs font-medium w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveView("calendar-month")}
            className="flex-1 sm:flex-none rounded-lg px-3 py-1.5 text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
          >
            Month
          </button>
          <button
            type="button"
            onClick={() => setActiveView("calendar-week")}
            className="flex-1 sm:flex-none rounded-lg bg-white px-3 py-1.5 text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-100 font-semibold"
          >
            Week
          </button>
          <button
            type="button"
            onClick={() => setActiveView("calendar-day")}
            className="flex-1 sm:flex-none rounded-lg px-3 py-1.5 text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
          >
            Day
          </button>
          <button
            type="button"
            onClick={() => setActiveView("split")}
            className="hidden sm:inline-block rounded-lg px-3 py-1.5 text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
          >
            Split View
          </button>
        </div>
      </div>

      {/* Week Grid Container with smooth horizontal swipe scroll */}
      <div className="flex-1 overflow-x-auto rounded-2xl border border-neutral-200/90 bg-white shadow-xs dark:border-neutral-800 dark:bg-neutral-900/60 touch-pan-x">
        <div className="min-w-[720px] relative">
          {/* Header Row */}
          <div className="grid grid-cols-8 border-b border-neutral-200/80 bg-neutral-50/70 text-center text-xs dark:border-neutral-800 dark:bg-neutral-900/80">
            <div className="p-2.5 text-[11px] font-semibold text-neutral-400 border-r border-neutral-200/60 dark:border-neutral-800/60">
              Time
            </div>
            {weekDays.map((day) => {
              const isCurrDay = isToday(day);
              return (
                <div
                  key={day.toISOString()}
                  className={`p-2.5 border-r border-neutral-200/60 dark:border-neutral-800/60 ${
                    isCurrDay ? "bg-emerald-50/50 dark:bg-emerald-950/20" : ""
                  }`}
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    {format(day, "EEE")}
                  </div>
                  <div
                    className={`mt-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold tabular-numbers ${
                      isCurrDay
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

          {/* Hourly Timeline Grid */}
          <div className="relative divide-y divide-neutral-100 dark:divide-neutral-800/70">
            {HOURS.map((hour) => {
              const hourPrefix = hour.split(":")[0];

              return (
                <div key={hour} className="grid grid-cols-8 min-h-[58px]">
                  {/* Hour Legend */}
                  <div className="border-r border-neutral-200/60 p-2 text-right font-mono text-[11px] font-semibold text-neutral-400 dark:border-neutral-800/60 dark:text-neutral-500 select-none">
                    {hour}
                  </div>

                  {/* Day Slots */}
                  {weekDays.map((day) => {
                    const dateStr = format(day, "yyyy-MM-dd");
                    const slotId = `${dateStr}-${hourPrefix}`;
                    const isTarget = dragOverSlot === slotId;
                    const isCurrDay = isToday(day);

                    const slotTasks = getTasksForDate(tasks, dateStr).filter((t) => {
                      if (!t.dueTime) return false;
                      return t.dueTime.startsWith(hourPrefix);
                    });

                    return (
                      <div
                        key={slotId}
                        onDragOver={(e) => handleDragOver(e, slotId)}
                        onDragLeave={() => handleDragLeave(slotId)}
                        onDrop={(e) => handleDrop(e, dateStr, hour)}
                        onClick={() => handleSlotClick(dateStr, hour)}
                        className={`group relative border-r border-neutral-200/60 p-1 transition-colors cursor-pointer dark:border-neutral-800/60 ${
                          isTarget
                            ? "bg-emerald-50 dark:bg-emerald-950/40 ring-1 ring-inset ring-emerald-500"
                            : isCurrDay
                            ? "bg-emerald-50/10 hover:bg-emerald-50/30 dark:hover:bg-emerald-950/20"
                            : "hover:bg-neutral-50/80 dark:hover:bg-neutral-800/30"
                        }`}
                      >
                        {/* Hover Quick Add Indicator */}
                        <div className="absolute right-1 top-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Plus className="h-3 w-3 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200" />
                        </div>

                        {/* Task Blocks */}
                        <div className="space-y-1">
                          {slotTasks.map((t) => {
                            const cfg = priorityConfig[t.priority];
                            return (
                              <div
                                key={t.id}
                                draggable
                                onDragStart={(e) => handleDragStart(e, t.id)}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedTaskId(t.id);
                                }}
                                className={`flex flex-col rounded-lg border p-1 text-[11px] leading-tight transition-all cursor-grab active:cursor-grabbing shadow-xs ${
                                  t.completed
                                    ? "line-through opacity-50 bg-neutral-100 border-neutral-200 text-neutral-500 dark:bg-neutral-800"
                                    : `${cfg.bgLight} ${cfg.borderColor} ${cfg.textColor} ${cfg.bgDark}`
                                }`}
                                title={`${t.title} (${t.dueTime}${t.endTime ? " - " + t.endTime : ""})`}
                              >
                                <div className="flex items-center gap-1 font-semibold truncate">
                                  <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${cfg.dotColor}`} />
                                  <span className="truncate">{t.title}</span>
                                </div>
                                {t.endTime && (
                                  <span className="font-mono text-[9px] opacity-75 pl-2.5">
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
                </div>
              );
            })}

            {/* Kinetic Current Time Indicator Line (if current week includes today) */}
            {currentMinutesRatio > 0 && weekDays.some((d) => isToday(d)) && (
              <div
                className="absolute left-[12.5%] right-0 pointer-events-none z-10 flex items-center"
                style={{ top: `${currentMinutesRatio}%` }}
              >
                <div className="h-2 w-2 rounded-full bg-rose-500 -ml-1 ring-2 ring-white dark:ring-neutral-900" />
                <div className="h-0.5 flex-1 bg-rose-500/80 shadow-xs" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
