"use client";

import React, { useState } from "react";
import { usePlanoraStore } from "@/store/use-planora-store";
import { TaskComposer } from "../tasks/task-composer";
import { MonthCalendarView } from "./month-calendar-view";
import { WeekCalendarView } from "./week-calendar-view";
import { getTodayDateString } from "@/lib/date-utils";
import { priorityConfig } from "../tasks/task-priority-badge";
import { Columns2, GripVertical } from "lucide-react";

export const SplitView: React.FC = () => {
  const { tasks, setActiveView, setSelectedTaskId } = usePlanoraStore();
  const [calendarSubMode, setCalendarSubMode] = useState<"month" | "week">("week");
  const [taskFilter, setTaskFilter] = useState<"today" | "inbox" | "all">("today");

  const todayStr = getTodayDateString();

  const filteredTasks = tasks.filter((t) => {
    if (t.completed) return false;
    if (taskFilter === "today") return t.inMyDay || t.dueDate === todayStr;
    if (taskFilter === "inbox") return t.listId === "inbox";
    return true;
  });

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData("text/plain", taskId);
    e.dataTransfer.effectAllowed = "move";
  };

  return (
    <div className="flex flex-col h-full px-3 py-3 sm:px-6 sm:py-5 space-y-4">
      {/* Split View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200/80 pb-3.5 dark:border-neutral-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <Columns2 className="h-4 w-4" />
            <span>Unified Command Center</span>
          </div>
          <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 font-sans">
            Split View (Drag Tasks to Schedule)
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
                  ? "bg-white text-neutral-900 shadow-sm dark:bg-neutral-800 dark:text-neutral-100 font-semibold"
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
                  ? "bg-white text-neutral-900 shadow-sm dark:bg-neutral-800 dark:text-neutral-100 font-semibold"
                  : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"
              }`}
            >
              Week Time Grid
            </button>
          </div>

          {/* Quick Exit to Full Month */}
          <button
            type="button"
            onClick={() => setActiveView("calendar-month")}
            className="rounded-lg border border-neutral-200 px-2.5 py-1 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            Full View
          </button>
        </div>
      </div>

      {/* Dual Pane Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 min-h-0">
        {/* Left Pane: Draggable Task Triage List (5 cols) */}
        <div className="lg:col-span-5 flex flex-col space-y-3 overflow-y-auto pr-1">
          {/* Filter Pill */}
          <div className="flex items-center gap-1 rounded-xl border border-neutral-200/80 bg-neutral-50/50 p-1 dark:border-neutral-800 dark:bg-neutral-900/50 text-xs font-medium">
            <button
              type="button"
              onClick={() => setTaskFilter("today")}
              className={`flex-1 rounded-lg py-1 transition-colors text-center ${
                taskFilter === "today"
                  ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-100 font-bold"
                  : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              Today&apos;s Focus
            </button>
            <button
              type="button"
              onClick={() => setTaskFilter("inbox")}
              className={`flex-1 rounded-lg py-1 transition-colors text-center ${
                taskFilter === "inbox"
                  ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-100 font-bold"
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
                  ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-100 font-bold"
                  : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              All Active
            </button>
          </div>

          <TaskComposer
            defaultInMyDay={taskFilter === "today"}
            defaultDate={taskFilter === "today" ? todayStr : undefined}
            placeholder="Add task to schedule..."
          />

          {/* Draggable Task Cards list */}
          <div className="space-y-2 flex-1">
            {filteredTasks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-neutral-200 p-8 text-center text-xs text-neutral-400 dark:border-neutral-800">
                No tasks in this list. Drag items from other lists or add above.
              </div>
            ) : (
              filteredTasks.map((task) => {
                const cfg = priorityConfig[task.priority];
                return (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, task.id)}
                    onClick={() => setSelectedTaskId(task.id)}
                    className="group relative flex items-center gap-2 rounded-2xl border border-neutral-200/90 bg-white p-3 shadow-xs hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-900/90 dark:hover:border-neutral-700 cursor-grab active:cursor-grabbing transition-all"
                  >
                    <GripVertical className="h-4 w-4 text-neutral-300 group-hover:text-neutral-500 dark:text-neutral-600 dark:group-hover:text-neutral-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full shrink-0 ${cfg.dotColor}`} />
                        <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                          {task.title}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[10px] text-neutral-400">
                        <span className="capitalize">{task.priority}</span>
                        {task.dueDate && <span>• Due {task.dueDate}</span>}
                        {task.dueTime && <span>at {task.dueTime}</span>}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Pane: Embedded Calendar Drop Surface (7 cols) */}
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
