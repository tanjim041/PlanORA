"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { 
  getMonthMatrix, 
  format, 
  isToday, 
  isSameMonth, 
  isSameDay, 
  addMonths, 
  subMonths 
} from "@/lib/date-utils";
import { priorityConfig } from "../tasks/task-priority-badge";
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  Plus, 
  Clock,
  Sparkles
} from "lucide-react";

export const MonthCalendarView: React.FC = () => {
  const { 
    tasks, 
    preferences, 
    setSelectedTaskId, 
    setSelectedDate, 
    setActiveView,
    setCreateModalOpen 
  } = usePlanoraStore();

  const [currentMonth, setCurrentMonth] = useState(new Date());

  const days = getMonthMatrix(currentMonth, preferences.weekStartMonday);

  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const resetToToday = () => setCurrentMonth(new Date());

  const weekHeaders = preferences.weekStartMonday
    ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const handleDayClick = (day: Date) => {
    const dateStr = format(day, "yyyy-MM-dd");
    setSelectedDate(dateStr);
  };

  const handleDayDoubleClick = (day: Date) => {
    const dateStr = format(day, "yyyy-MM-dd");
    setSelectedDate(dateStr);
    setActiveView("calendar-day");
  };

  return (
    <div className="flex flex-col h-full px-4 py-4 md:px-8 space-y-4">
      {/* Month Navigation & Control Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200/80 pb-4 dark:border-neutral-800">
        <div className="flex items-center gap-3">
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 font-sans">
            {format(currentMonth, "MMMM yyyy")}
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
          {/* Quick Day/Week/Month Switcher */}
          <div className="flex items-center rounded-xl border border-neutral-200/90 bg-neutral-50/60 p-1 dark:border-neutral-800 dark:bg-neutral-900/60 text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveView("calendar-month")}
              className="rounded-lg bg-white px-2.5 py-1 text-neutral-900 shadow-sm dark:bg-neutral-800 dark:text-neutral-100"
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

          {/* Month Chevron Nav */}
          <div className="flex items-center gap-1 rounded-xl border border-neutral-200 p-1 dark:border-neutral-800">
            <button
              type="button"
              onClick={prevMonth}
              className="rounded-lg p-1 text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
              title="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextMonth}
              className="rounded-lg p-1 text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
              title="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 7-Column Calendar Grid Container */}
      <div className="flex-1 rounded-2xl border border-neutral-200/90 bg-white overflow-hidden shadow-sm dark:border-neutral-800 dark:bg-neutral-900/60">
        {/* Day of Week Headers */}
        <div className="grid grid-cols-7 border-b border-neutral-200/80 bg-neutral-50/70 text-center text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900/80 dark:text-neutral-400">
          {weekHeaders.map((day) => (
            <div key={day} className="py-2.5">
              {day}
            </div>
          ))}
        </div>

        {/* Month Day Cells */}
        <div className="grid grid-cols-7 divide-x divide-y divide-neutral-200/60 dark:divide-neutral-800/60">
          {days.map((day, idx) => {
            const dateStr = format(day, "yyyy-MM-dd");
            const isCurrentMonthDay = isSameMonth(day, currentMonth);
            const isCurrentDay = isToday(day);

            // Filter tasks scheduled on this day
            const dayTasks = tasks.filter((t) => t.dueDate === dateStr);
            const maxVisible = 3;
            const visibleTasks = dayTasks.slice(0, maxVisible);
            const overflowCount = dayTasks.length - maxVisible;

            return (
              <div
                key={dateStr}
                onClick={() => handleDayClick(day)}
                onDoubleClick={() => handleDayDoubleClick(day)}
                className={`group relative flex min-h-[95px] md:min-h-[115px] flex-col p-1.5 transition-colors cursor-pointer ${
                  !isCurrentMonthDay
                    ? "bg-neutral-50/40 text-neutral-400 dark:bg-neutral-950/20 dark:text-neutral-600"
                    : "bg-white hover:bg-neutral-50/60 dark:bg-neutral-900 dark:hover:bg-neutral-800/40"
                }`}
              >
                {/* Day Header row */}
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

                  {/* Quick Add Button (appears on cell hover) */}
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

                {/* Task Chips Container */}
                <div className="mt-1 flex flex-1 flex-col gap-1 overflow-hidden">
                  {visibleTasks.map((t) => {
                    const cfg = priorityConfig[t.priority];
                    return (
                      <div
                        key={t.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTaskId(t.id);
                        }}
                        className={`group/chip flex items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium transition-all ${
                          t.completed
                            ? "line-through opacity-50 bg-neutral-100 text-neutral-500 dark:bg-neutral-800"
                            : `${cfg.bgLight} ${cfg.textColor} ${cfg.bgDark} hover:shadow-xs`
                        }`}
                        title={`${t.dueTime ? t.dueTime + " - " : ""}${t.title}`}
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

                  {/* Overflow badge */}
                  {overflowCount > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDayDoubleClick(day);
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
    </div>
  );
};
