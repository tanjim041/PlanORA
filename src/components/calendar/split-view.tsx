"use client";

import React, { useState } from "react";
import { usePlanoraStore } from "@/store/use-planora-store";
import { TaskItem } from "../tasks/task-item";
import { TaskComposer } from "../tasks/task-composer";
import { MonthCalendarView } from "./month-calendar-view";
import { WeekCalendarView } from "./week-calendar-view";
import { getTodayDateString } from "@/lib/date-utils";
import { 
  Columns2, 
  Calendar, 
  ListTodo, 
  Sun, 
  Inbox, 
  ArrowRight 
} from "lucide-react";

export const SplitView: React.FC = () => {
  const { tasks, setActiveView } = usePlanoraStore();
  const [calendarSubMode, setCalendarSubMode] = useState<"month" | "week">("month");
  const [taskFilter, setTaskFilter] = useState<"today" | "inbox" | "all">("today");

  const todayStr = getTodayDateString();

  const filteredTasks = tasks.filter((t) => {
    if (t.completed) return false;
    if (taskFilter === "today") return t.inMyDay || t.dueDate === todayStr;
    if (taskFilter === "inbox") return t.listId === "inbox";
    return true;
  });

  return (
    <div className="flex flex-col h-full px-4 py-4 md:px-8 space-y-4">
      {/* Split View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200/80 pb-4 dark:border-neutral-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <Columns2 className="h-4 w-4" />
            <span>Unified Command Center</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 font-sans">
            Split View (Tasks & Calendar)
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {/* Submode toggle */}
          <div className="flex items-center rounded-xl border border-neutral-200/90 bg-neutral-50/60 p-1 dark:border-neutral-800 dark:bg-neutral-900/60 text-xs font-medium">
            <button
              type="button"
              onClick={() => setCalendarSubMode("month")}
              className={`rounded-lg px-2.5 py-1 transition-colors ${
                calendarSubMode === "month"
                  ? "bg-white text-neutral-900 shadow-sm dark:bg-neutral-800 dark:text-neutral-100"
                  : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"
              }`}
            >
              Month Grid
            </button>
            <button
              type="button"
              onClick={() => setCalendarSubMode("week")}
              className={`rounded-lg px-2.5 py-1 transition-colors ${
                calendarSubMode === "week"
                  ? "bg-white text-neutral-900 shadow-sm dark:bg-neutral-800 dark:text-neutral-100"
                  : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"
              }`}
            >
              Week Time Grid
            </button>
          </div>
        </div>
      </div>

      {/* Dual Pane Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 min-h-0">
        {/* Left Pane: Task Triage (5 cols) */}
        <div className="lg:col-span-5 flex flex-col space-y-4 overflow-y-auto pr-1">
          {/* Quick Filter Pill */}
          <div className="flex items-center gap-1.5 rounded-xl border border-neutral-200/80 bg-neutral-50/50 p-1 dark:border-neutral-800 dark:bg-neutral-900/50 text-xs font-medium">
            <button
              type="button"
              onClick={() => setTaskFilter("today")}
              className={`flex-1 rounded-lg py-1 transition-colors text-center ${
                taskFilter === "today"
                  ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-100"
                  : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              Today's Focus
            </button>
            <button
              type="button"
              onClick={() => setTaskFilter("inbox")}
              className={`flex-1 rounded-lg py-1 transition-colors text-center ${
                taskFilter === "inbox"
                  ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-100"
                  : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              Inbox
            </button>
            <button
              type="button"
              onClick={() => setTaskFilter("all")}
              className={`flex-1 rounded-lg py-1 transition-colors text-center ${
                taskFilter === "all"
                  ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-100"
                  : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              All Active
            </button>
          </div>

          {/* Quick Task Composer */}
          <TaskComposer
            defaultInMyDay={taskFilter === "today"}
            defaultDate={taskFilter === "today" ? todayStr : undefined}
            placeholder="Add task to schedule..."
          />

          {/* Tasks List */}
          <div className="space-y-2 flex-1">
            {filteredTasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-200 p-8 text-center text-xs text-neutral-400 dark:border-neutral-800">
                No tasks in this view.
              </div>
            ) : (
              filteredTasks.map((task) => (
                <TaskItem key={task.id} task={task} showCategory />
              ))
            )}
          </div>
        </div>

        {/* Right Pane: Embedded Calendar (7 cols) */}
        <div className="lg:col-span-7 rounded-2xl border border-neutral-200/90 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900/60 overflow-hidden">
          {calendarSubMode === "month" ? (
            <MonthCalendarView />
          ) : (
            <WeekCalendarView />
          )}
        </div>
      </div>
    </div>
  );
};
