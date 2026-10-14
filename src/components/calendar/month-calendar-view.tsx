"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { 
  getMonthMatrix, 
  format, 
  isToday, 
  isSameMonth, 
  addMonths, 
  subMonths,
  parseISO 
} from "@/lib/date-utils";
import { priorityConfig } from "../tasks/task-priority-badge";
import { TaskItem } from "../tasks/task-item";
import { TaskComposer } from "../tasks/task-composer";
import { calculateRescheduledSlot } from "@/domain/calendar-adapter";
import { getTasksForDate } from "@/domain/task-selectors";
import { 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  Clock,
  X
} from "lucide-react";

export const MonthCalendarView: React.FC = () => {
  const { 
    tasks, 
    preferences, 
    selectedDate,
    setSelectedDate, 
    setSelectedTaskId, 
    setActiveView,
    setCreateModalOpen,
    updateTask,
    showToast
  } = usePlanoraStore();

  const selectedDateObj = parseISO(selectedDate);
  const [currentMonth, setCurrentMonth] = useState(selectedDateObj);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [overflowModalDate, setOverflowModalDate] = useState<string | null>(null);

  const days = getMonthMatrix(currentMonth, preferences.weekStartMonday);

  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const resetToToday = () => {
    const today = new Date();
    setCurrentMonth(today);
    setSelectedDate(format(today, "yyyy-MM-dd"));
  };

  const weekHeadersDesktop = preferences.weekStartMonday
    ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const weekHeadersMobile = preferences.weekStartMonday
    ? ["M", "T", "W", "T", "F", "S", "S"]
    : ["S", "M", "T", "W", "T", "F", "S"];

  const handleDaySelect = (day: Date) => {
    const dateStr = format(day, "yyyy-MM-dd");
    setSelectedDate(dateStr);
  };

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData("text/plain", taskId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, dateStr: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverDate !== dateStr) {
      setDragOverDate(dateStr);
    }
  };

  const handleDragLeave = (dateStr: string) => {
    if (dragOverDate === dateStr) {
      setDragOverDate(null);
    }
  };

  const handleDrop = (e: React.DragEvent, targetDateStr: string) => {
    e.preventDefault();
    setDragOverDate(null);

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

    // Preserve duration or move date
    const slot = calculateRescheduledSlot(task, targetDateStr, task.dueTime);
    updateTask(taskId, {
      dueDate: slot.dueDate,
      dueTime: slot.dueTime,
      endDate: slot.endDate,
      endTime: slot.endTime,
      durationMinutes: slot.durationMinutes,
      crossesMidnight: slot.crossesMidnight,
    });

    // Reversible feedback with Undo action
    showToast(`Rescheduled to ${format(parseISO(targetDateStr), "MMMM d")}`, "Undo", () => {
      updateTask(taskId, previousSchedule);
    });
  };

  // Tasks for the currently selected date (displayed in mobile agenda)
  const selectedDateTasks = getTasksForDate(tasks, selectedDate);
  const overflowTasks = overflowModalDate ? getTasksForDate(tasks, overflowModalDate) : [];

  return (
    <div className="flex flex-col h-full px-3 py-3 sm:px-6 sm:py-5 space-y-4">
      {/* Navigation & View Switcher Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200/80 pb-3.5 dark:border-neutral-800">
        <div className="flex items-center justify-between sm:justify-start gap-2.5">
          <div className="flex items-center gap-2">
            <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 font-sans">
              {format(currentMonth, "MMMM yyyy")}
            </h1>
            <button
              type="button"
              onClick={resetToToday}
              className="rounded-lg border border-neutral-200 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800 transition-colors"
            >
              Today
            </button>
          </div>

          {/* Month Steppers */}
          <div className="flex items-center gap-1 rounded-xl border border-neutral-200 p-0.5 dark:border-neutral-800">
            <button
              type="button"
              onClick={prevMonth}
              className="rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800 touch-target flex items-center justify-center"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextMonth}
              className="rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800 touch-target flex items-center justify-center"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* View Mode Switcher Pill */}
        <div className="flex items-center justify-center rounded-xl border border-neutral-200/90 bg-neutral-50/60 p-1 dark:border-neutral-800 dark:bg-neutral-900/60 text-xs font-medium w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveView("calendar-month")}
            className="flex-1 sm:flex-none rounded-lg bg-white px-3 py-1.5 text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-100 font-semibold"
          >
            Month
          </button>
          <button
            type="button"
            onClick={() => setActiveView("calendar-week")}
            className="flex-1 sm:flex-none rounded-lg px-3 py-1.5 text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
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

      {/* MOBILE EXPERIENCE: Compact Calendar + Selected Day Agenda */}
      <div className="block md:hidden space-y-4">
        {/* Compact 7-Col Month Widget */}
        <div className="rounded-2xl border border-neutral-200/90 bg-white p-2.5 shadow-xs dark:border-neutral-800 dark:bg-neutral-900/90">
          <div className="grid grid-cols-7 text-center text-[11px] font-bold text-neutral-400 pb-2 border-b border-neutral-100 dark:border-neutral-800/80">
            {weekHeadersMobile.map((day, i) => (
              <div key={i}>{day}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-y-1 pt-1.5">
            {days.map((day) => {
              const dateStr = format(day, "yyyy-MM-dd");
              const isCurrentMonthDay = isSameMonth(day, currentMonth);
              const isCurrentDay = isToday(day);
              const isSelected = dateStr === selectedDate;

              const dayTasks = getTasksForDate(tasks, dateStr);
              const hasTasks = dayTasks.length > 0;

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => handleDaySelect(day)}
                  className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition-all touch-target ${
                    isSelected
                      ? "bg-neutral-900 text-white font-bold dark:bg-neutral-100 dark:text-neutral-950 shadow-xs"
                      : isCurrentDay
                      ? "bg-emerald-50 text-emerald-700 font-bold dark:bg-emerald-950/40 dark:text-emerald-300"
                      : isCurrentMonthDay
                      ? "text-neutral-800 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
                      : "text-neutral-300 dark:text-neutral-700"
                  }`}
                >
                  <span className="text-xs tabular-numbers font-medium">
                    {format(day, "d")}
                  </span>

                  <div className="flex items-center gap-0.5 h-1.5 mt-0.5">
                    {hasTasks && dayTasks.slice(0, 3).map((t, idx) => {
                      const cfg = priorityConfig[t.priority];
                      return (
                        <span
                          key={idx}
                          className={`h-1 w-1 rounded-full ${
                            isSelected ? "bg-white dark:bg-neutral-900" : cfg.dotColor
                          }`}
                        />
                      );
                    })}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected-Day Agenda Header & Tasks */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Selected Agenda
              </div>
              <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                {format(selectedDateObj, "EEEE, MMMM d")}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="flex items-center gap-1 rounded-xl bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-neutral-100 dark:text-neutral-950 shadow-xs press-scale"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>

          <TaskComposer
            defaultDate={selectedDate}
            placeholder={`Add task for ${format(selectedDateObj, "MMM d")}...`}
          />

          <div className="space-y-2">
            {selectedDateTasks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-neutral-200 p-8 text-center dark:border-neutral-800">
                <Clock className="h-5 w-5 mx-auto text-neutral-400 mb-2" />
                <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  No tasks scheduled for this day
                </p>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  Tap above to add a commitment or focus block.
                </p>
              </div>
            ) : (
              selectedDateTasks.map((task) => (
                <TaskItem key={task.id} task={task} showCategory />
              ))
            )}
          </div>
        </div>
      </div>

      {/* DESKTOP EXPERIENCE: Spacious 7-Column Grid with Drag & Drop */}
      <div className="hidden md:flex flex-1 flex-col rounded-2xl border border-neutral-200/90 bg-white overflow-hidden shadow-xs dark:border-neutral-800 dark:bg-neutral-900/60">
        <div className="grid grid-cols-7 border-b border-neutral-200/80 bg-neutral-50/70 text-center text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900/80 dark:text-neutral-400">
          {weekHeadersDesktop.map((day) => (
            <div key={day} className="py-2.5">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-neutral-200/60 dark:divide-neutral-800/60 flex-1">
          {days.map((day) => {
            const dateStr = format(day, "yyyy-MM-dd");
            const isCurrentMonthDay = isSameMonth(day, currentMonth);
            const isCurrentDay = isToday(day);
            const isTarget = dragOverDate === dateStr;

            const dayTasks = getTasksForDate(tasks, dateStr);
            const maxVisible = 3;
            const visibleTasks = dayTasks.slice(0, maxVisible);
            const overflowCount = dayTasks.length - maxVisible;

            return (
              <div
                key={dateStr}
                onClick={() => handleDaySelect(day)}
                onDragOver={(e) => handleDragOver(e, dateStr)}
                onDragLeave={() => handleDragLeave(dateStr)}
                onDrop={(e) => handleDrop(e, dateStr)}
                onDoubleClick={() => {
                  handleDaySelect(day);
                  setActiveView("calendar-day");
                }}
                className={`group relative flex min-h-[105px] flex-col p-1.5 transition-colors cursor-pointer ${
                  isTarget
                    ? "bg-emerald-50/70 dark:bg-emerald-950/40 ring-2 ring-emerald-500"
                    : !isCurrentMonthDay
                    ? "bg-neutral-50/40 text-neutral-400 dark:bg-neutral-950/20 dark:text-neutral-600"
                    : "bg-white hover:bg-neutral-50/60 dark:bg-neutral-900 dark:hover:bg-neutral-800/40"
                }`}
              >
                <div className="flex items-center justify-between px-1">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-numbers ${
                      isCurrentDay
                        ? "bg-emerald-600 font-bold text-white shadow-sm dark:bg-emerald-500"
                        : "text-neutral-700 dark:text-neutral-300"
                    }`}
                  >
                    {format(day, "d")}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedDate(dateStr);
                      setCreateModalOpen(true);
                    }}
                    className="opacity-0 group-hover:opacity-100 rounded-md p-0.5 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700 dark:hover:bg-neutral-700 transition-opacity"
                    title={`Add task for ${format(day, "MMM d")}`}
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>

                {/* Draggable Task Chips */}
                <div className="mt-1 flex flex-1 flex-col gap-1 overflow-hidden">
                  {visibleTasks.map((t) => {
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
                        className={`group/chip flex items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium transition-all cursor-grab active:cursor-grabbing ${
                          t.completed
                            ? "line-through opacity-50 bg-neutral-100 text-neutral-500 dark:bg-neutral-800"
                            : `${cfg.bgLight} ${cfg.textColor} ${cfg.bgDark} hover:shadow-xs`
                        }`}
                        title={`${t.dueTime ? t.dueTime + " - " : ""}${t.title} (drag to reschedule)`}
                      >
                        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${cfg.dotColor}`} />
                        {t.dueTime && (
                          <span className="text-[10px] opacity-75 font-mono">
                            {t.dueTime}
                          </span>
                        )}
                        <span className="truncate">{t.title}</span>
                      </div>
                    );
                  })}

                  {overflowCount > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOverflowModalDate(dateStr);
                      }}
                      className="mt-auto self-start text-[10px] font-semibold text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200 px-1"
                    >
                      +{overflowCount} more
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Overflow Modal for Day Cells with > 3 Items */}
      <AnimatePresence>
        {overflowModalDate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl dark:border-neutral-800 dark:bg-neutral-900 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-neutral-100 pb-3 dark:border-neutral-800">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                  Tasks for {format(parseISO(overflowModalDate), "EEEE, MMMM d")} ({overflowTasks.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setOverflowModalDate(null)}
                  className="p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-72 overflow-y-auto space-y-2">
                {overflowTasks.map((task) => (
                  <TaskItem key={task.id} task={task} showCategory />
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
