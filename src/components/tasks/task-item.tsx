"use client";

import React, { useState } from "react";
import { motion, useMotionValue, useTransform } from "framer-motion";
import { Task } from "@/domain/types";
import { usePlanoraStore } from "@/store/use-planora-store";
import { TaskPriorityBadge } from "./task-priority-badge";
import { formatFriendlyDate, isDateOverdue, getTodayDateString } from "@/lib/date-utils";
import { fireTactileCelebration } from "@/lib/confetti";
import { addDays, format } from "date-fns";
import { 
  Check, 
  Star, 
  Sun, 
  Calendar as CalendarIcon, 
  Clock, 
  CheckSquare, 
  Trash2, 
  Copy, 
  RotateCcw,
  RefreshCw 
} from "lucide-react";

interface TaskItemProps {
  task: Task;
  showCategory?: boolean;
}

export const TaskItem: React.FC<TaskItemProps> = ({ task, showCategory = false }) => {
  const {
    toggleTaskCompleted,
    restoreTask,
    toggleTaskImportant,
    toggleTaskMyDay,
    deleteTask,
    duplicateTask,
    rescheduleTask,
    setSelectedTaskId,
    customLists,
  } = usePlanoraStore();

  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);

  // Motion value for horizontal swipe gestures
  const x = useMotionValue(0);

  // Background visual indicators based on swipe distance
  const completeBgOpacity = useTransform(x, [0, 60], [0, 1]);
  const rescheduleBgOpacity = useTransform(x, [-60, 0], [1, 0]);

  const isOverdue = !task.completed && isDateOverdue(task.dueDate);
  const list = customLists.find((l) => l.id === task.listId);

  const completedSubtasksCount = task.subtasks.filter((s) => s.completed).length;
  const totalSubtasksCount = task.subtasks.length;

  const handleToggleComplete = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    toggleTaskCompleted(task.id);
    if (!task.completed) {
      fireTactileCelebration();
    }
  };

  const handleDragEnd = (_: unknown, info: { offset: { x: number } }) => {
    // Swipe Right threshold (+65px): Complete Task
    if (info.offset.x > 65) {
      handleToggleComplete();
    }
    // Swipe Left threshold (-65px): Open Quick Reschedule
    else if (info.offset.x < -65) {
      setIsRescheduleOpen(true);
    }
  };

  const handleQuickReschedule = (targetDate: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    rescheduleTask(task.id, targetDate);
    setIsRescheduleOpen(false);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl touch-pan-y" role="listitem">
      {/* Underlying Swipe Feedback Action Layers */}
      {/* Right Swipe: Complete (Emerald) */}
      <motion.div
        style={{ opacity: completeBgOpacity }}
        className="absolute inset-0 flex items-center justify-start rounded-2xl bg-emerald-600 px-5 text-white dark:bg-emerald-500 pointer-events-none"
      >
        <div className="flex items-center gap-2 text-xs font-bold tracking-wide">
          <Check className="h-5 w-5 stroke-[3]" />
          <span>Complete</span>
        </div>
      </motion.div>

      {/* Left Swipe: Reschedule (Amber) */}
      <motion.div
        style={{ opacity: rescheduleBgOpacity }}
        className="absolute inset-0 flex items-center justify-end rounded-2xl bg-amber-600 px-5 text-white dark:bg-amber-500 pointer-events-none"
      >
        <div className="flex items-center gap-2 text-xs font-bold tracking-wide">
          <span>Reschedule</span>
          <CalendarIcon className="h-5 w-5" />
        </div>
      </motion.div>

      {/* Main Draggable Foreground Card */}
      <motion.div
        layout
        style={{ x }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.35}
        onDragEnd={handleDragEnd}
        onClick={() => setSelectedTaskId(task.id)}
        className={`group relative flex items-start gap-3 rounded-2xl border p-3.5 transition-colors cursor-pointer select-none ${
          task.completed
            ? "border-neutral-200/60 bg-neutral-50/60 text-neutral-400 dark:border-neutral-800/40 dark:bg-neutral-900/30 dark:text-neutral-500"
            : "border-neutral-200/90 bg-white shadow-xs hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-900/90 dark:hover:border-neutral-700"
        }`}
      >
        {/* Tactile Circular Checkbox (44px touch area for mobile ergonomics) */}
        <div className="flex items-center justify-center -m-1 p-1">
          <button
            type="button"
            onClick={handleToggleComplete}
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-all touch-target ${
              task.completed
                ? "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500"
                : "border-neutral-300 hover:border-emerald-600 dark:border-neutral-700 dark:hover:border-emerald-500"
            }`}
            aria-label={task.completed ? "Mark incomplete" : "Mark complete"}
          >
            {task.completed && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 500, damping: 25 }}
              >
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </motion.div>
            )}
          </button>
        </div>

        {/* Task Details Info */}
        <div className="flex-1 min-w-0 pr-1">
          <div className="flex items-baseline gap-2">
            <span
              className={`text-sm font-medium leading-snug break-words transition-all ${
                task.completed
                  ? "line-through text-neutral-400 dark:text-neutral-500"
                  : "text-neutral-900 dark:text-neutral-100"
              }`}
            >
              {task.title}
            </span>
          </div>

          {/* Description Preview */}
          {task.description && !task.completed && (
            <p className="mt-1 line-clamp-1 text-xs text-neutral-500 dark:text-neutral-400">
              {task.description}
            </p>
          )}

          {/* Metadata Row */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 md:gap-2 text-xs">
            <TaskPriorityBadge priority={task.priority} size="sm" />

            {task.dueDate && (
              <span
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-[11px] ${
                  isOverdue
                    ? "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400"
                    : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400"
                }`}
              >
                <CalendarIcon className="h-3 w-3" />
                <span>{formatFriendlyDate(task.dueDate)}</span>
              </span>
            )}

            {task.dueTime && !task.isAllDay && (
              <span className="inline-flex items-center gap-1 rounded-md bg-neutral-100 px-1.5 py-0.5 text-[11px] text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
                <Clock className="h-3 w-3" />
                <span>{task.dueTime}</span>
              </span>
            )}

            {task.isAllDay && (
              <span className="inline-flex items-center rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10px] text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
                All-Day
              </span>
            )}

            {totalSubtasksCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-neutral-100 px-1.5 py-0.5 text-[11px] text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
                <CheckSquare className="h-3 w-3" />
                <span>{completedSubtasksCount}/{totalSubtasksCount}</span>
              </span>
            )}

            {(task.syncedWithGoogle || task.googleEventId) && (
              <span 
                className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
                title="Synchronized with Google Calendar"
              >
                <RefreshCw className="h-2.5 w-2.5 text-blue-500" />
                <span>Synced</span>
              </span>
            )}

            {showCategory && list && (
              <span
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: `${list.color}15`,
                  color: list.color,
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: list.color }}
                />
                {list.name}
              </span>
            )}

            {task.completed && task.completedAt && (
              <span className="text-[11px] text-neutral-400 dark:text-neutral-500 italic">
                Completed {formatFriendlyDate(task.completedAt)}
              </span>
            )}
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex shrink-0 items-center gap-0.5">
          {/* Restore action if completed */}
          {task.completed ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                restoreTask(task.id);
              }}
              className="rounded-xl p-2 text-neutral-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors touch-target"
              title="Restore task"
              aria-label="Restore task"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          ) : (
            <>
              {/* My Day Toggle */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleTaskMyDay(task.id);
                }}
                className={`rounded-xl p-2 transition-colors touch-target ${
                  task.inMyDay
                    ? "text-amber-500 dark:text-amber-400"
                    : "text-neutral-300 hover:text-neutral-500 dark:text-neutral-600 dark:hover:text-neutral-400"
                }`}
                title={task.inMyDay ? "Remove from My Day" : "Add to My Day"}
                aria-label={task.inMyDay ? "Remove from My Day" : "Add to My Day"}
              >
                <Sun className="h-4 w-4" />
              </button>

              {/* Star Important Toggle */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleTaskImportant(task.id);
                }}
                className={`rounded-xl p-2 transition-colors touch-target ${
                  task.isImportant
                    ? "text-amber-500 fill-amber-500 dark:text-amber-400 dark:fill-amber-400"
                    : "text-neutral-300 hover:text-neutral-500 dark:text-neutral-600 dark:hover:text-neutral-400"
                }`}
                title={task.isImportant ? "Remove from Important" : "Mark Important"}
                aria-label={task.isImportant ? "Remove from Important" : "Mark Important"}
              >
                <Star className={`h-4 w-4 ${task.isImportant ? "fill-current" : ""}`} />
              </button>
            </>
          )}

          {/* Duplicate Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              duplicateTask(task.id);
            }}
            className="hidden sm:inline-flex rounded-xl p-2 text-neutral-300 hover:text-neutral-700 dark:text-neutral-600 dark:hover:text-neutral-200 transition-colors opacity-0 group-hover:opacity-100"
            title="Duplicate task"
            aria-label="Duplicate task"
          >
            <Copy className="h-4 w-4" />
          </button>

          {/* Delete Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              deleteTask(task.id);
            }}
            className="hidden md:inline-flex rounded-xl p-2 text-neutral-300 hover:text-red-500 dark:text-neutral-600 dark:hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
            title="Delete task"
            aria-label="Delete task"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </motion.div>

      {/* Quick Reschedule Inline Picker */}
      {isRescheduleOpen && (
        <div className="flex flex-wrap items-center gap-2 border-t border-neutral-100 bg-neutral-50/90 p-2.5 dark:border-neutral-800 dark:bg-neutral-900/90 text-xs">
          <span className="text-[11px] font-semibold text-neutral-500">Reschedule:</span>
          <button
            type="button"
            onClick={(e) => handleQuickReschedule(getTodayDateString(), e)}
            className="rounded-lg bg-white px-2.5 py-1 font-semibold text-neutral-800 shadow-xs dark:bg-neutral-800 dark:text-neutral-100 press-scale"
          >
            Today
          </button>
          <button
            type="button"
            onClick={(e) => handleQuickReschedule(format(addDays(new Date(), 1), "yyyy-MM-dd"), e)}
            className="rounded-lg bg-white px-2.5 py-1 font-semibold text-neutral-800 shadow-xs dark:bg-neutral-800 dark:text-neutral-100 press-scale"
          >
            Tomorrow
          </button>
          <button
            type="button"
            onClick={(e) => handleQuickReschedule(format(addDays(new Date(), 7), "yyyy-MM-dd"), e)}
            className="rounded-lg bg-white px-2.5 py-1 font-semibold text-neutral-800 shadow-xs dark:bg-neutral-800 dark:text-neutral-100 press-scale"
          >
            Next Week
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsRescheduleOpen(false);
            }}
            className="ml-auto text-neutral-400 hover:text-neutral-600 text-xs"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
};
