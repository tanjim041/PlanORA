"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { TaskItem } from "../tasks/task-item";
import { TaskComposer } from "../tasks/task-composer";
import { getTodayDateString, isDateOverdue } from "@/lib/date-utils";
import { format } from "date-fns";
import { 
  Sun, 
  Sparkles, 
  AlertTriangle, 
  ChevronDown, 
  ChevronRight,
  ArrowRight
} from "lucide-react";

import { sortTasksRecommended, getTasksForDate } from "@/domain/task-selectors";

export const MyDayView: React.FC = () => {
  const { tasks, updateTask, rescheduleTask } = usePlanoraStore();
  const [showCompleted, setShowCompleted] = useState(false);

  const todayStr = getTodayDateString();
  const todayFormatted = format(new Date(), "EEEE, MMMM d");

  // Tasks scheduled for today (including recurring occurrences) or explicitly in My Day
  const todayDateTasks = getTasksForDate(tasks, todayStr);
  const todayDateTaskIds = new Set(todayDateTasks.map((t) => t.id));
  const rawMyDayTasks = [
    ...todayDateTasks.filter((t) => !t.completed),
    ...tasks.filter((t) => !todayDateTaskIds.has(t.id) && t.inMyDay && !t.isRecurring && !t.completed),
  ];
  const myDayTasks = sortTasksRecommended(rawMyDayTasks);

  // Overdue tasks that are not yet marked in My Day
  const rawOverdueTasks = tasks.filter(
    (t) => !t.completed && isDateOverdue(t.dueDate) && !t.inMyDay
  );
  const overdueTasks = sortTasksRecommended(rawOverdueTasks);

  // Completed tasks for today (including independently completed occurrences)
  const completedTodayTasks = [
    ...todayDateTasks.filter((t) => t.completed),
    ...tasks.filter(
      (t) =>
        !todayDateTaskIds.has(t.id) &&
        !t.isRecurring &&
        t.completed &&
        (t.inMyDay || t.completedAt?.startsWith(todayStr))
    ),
  ];

  const totalTodayCount = myDayTasks.length + completedTodayTasks.length;
  const progressPercent =
    totalTodayCount > 0
      ? Math.round((completedTodayTasks.length / totalTodayCount) * 100)
      : 0;

  const handleMoveAllOverdueToToday = () => {
    overdueTasks.forEach((t) => {
      rescheduleTask(t.id, todayStr);
      updateTask(t.id, { inMyDay: true });
    });
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 md:px-8 space-y-6">
      {/* Editorial Header */}
      <div className="border-b border-neutral-200/80 pb-5 dark:border-neutral-800">
        <div className="flex flex-col md:flex-row md:items-baseline md:justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              <Sun className="h-4 w-4" />
              <span>Daily Focus Agenda</span>
            </div>
            <h1 className="mt-1 text-2xl md:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 font-sans">
              {todayFormatted}
            </h1>
          </div>

          <p className="text-xs md:text-sm text-neutral-500 dark:text-neutral-400 italic">
            &ldquo;Clarity precedes mastery. Focus on what moves the needle.&rdquo;
          </p>
        </div>

        {/* Daily Progress Gauge */}
        {totalTodayCount > 0 && (
          <div className="mt-4 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
              <motion.div
                className="h-full bg-emerald-600 dark:bg-emerald-500"
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 0.5, ease: "easeOut" }}
              />
            </div>
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              {completedTodayTasks.length} of {totalTodayCount} completed ({progressPercent}%)
            </span>
          </div>
        )}
      </div>

      {/* Overdue Attention Callout (if any overdue tasks exist) */}
      {overdueTasks.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-4 dark:border-amber-900/50 dark:bg-amber-950/20"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <h2 className="text-xs font-bold text-amber-900 dark:text-amber-300">
                  {overdueTasks.length} Overdue {overdueTasks.length === 1 ? "Item" : "Items"} Pending
                </h2>
                <p className="text-xs text-amber-700/90 dark:text-amber-400/80">
                  Tasks from prior days that require your attention.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleMoveAllOverdueToToday}
              className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-amber-700 transition-colors dark:bg-amber-500 dark:text-neutral-950 dark:hover:bg-amber-400 press-scale"
            >
              <span>Move all to Today</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="mt-3 space-y-2">
            {overdueTasks.slice(0, 3).map((task) => (
              <TaskItem key={task.id} task={task} showCategory />
            ))}
            {overdueTasks.length > 3 && (
              <p className="text-center text-xs text-amber-700 dark:text-amber-400 pt-1">
                + {overdueTasks.length - 3} more overdue items
              </p>
            )}
          </div>
        </motion.div>
      )}

      {/* Fast Task Composer for My Day */}
      <div>
        <TaskComposer
          defaultInMyDay={true}
          defaultDate={todayStr}
          placeholder="Add a task for today... (Press Enter to save)"
        />
      </div>

      {/* Active Tasks in My Day */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            Today&apos;s Plan ({myDayTasks.length})
          </h2>
        </div>

        {myDayTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 py-12 text-center dark:border-neutral-800">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 mb-3">
              <Sparkles className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Your day is peaceful and clear
            </h3>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 max-w-sm">
              No tasks scheduled for today yet. Add one above or pull items from your Inbox to plan your day with intention.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <AnimatePresence>
              {myDayTasks.map((task) => (
                <TaskItem key={task.id} task={task} showCategory />
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Completed Section (Collapsible) */}
      {completedTodayTasks.length > 0 && (
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setShowCompleted(!showCompleted)}
            className="flex items-center gap-2 text-xs font-semibold text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200 transition-colors"
          >
            {showCompleted ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
            <span>Completed Today ({completedTodayTasks.length})</span>
          </button>

          <AnimatePresence>
            {showCompleted && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="mt-3 space-y-2 overflow-hidden"
              >
                {completedTodayTasks.map((task) => (
                  <TaskItem key={task.id} task={task} showCategory />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};
