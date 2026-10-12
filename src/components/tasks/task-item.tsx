"use client";

import React from "react";
import { motion } from "framer-motion";
import { Task } from "@/types/task";
import { usePlanoraStore } from "@/store/use-planora-store";
import { TaskPriorityBadge } from "./task-priority-badge";
import { formatFriendlyDate, isDateOverdue } from "@/lib/date-utils";
import { fireTactileCelebration } from "@/lib/confetti";
import { 
  Check, 
  Star, 
  Sun, 
  Calendar as CalendarIcon, 
  Clock, 
  CheckSquare, 
  Trash2, 
  RefreshCw
} from "lucide-react";

interface TaskItemProps {
  task: Task;
  showCategory?: boolean;
}

export const TaskItem: React.FC<TaskItemProps> = ({ task, showCategory = false }) => {
  const {
    toggleTaskCompleted,
    toggleTaskImportant,
    toggleTaskMyDay,
    deleteTask,
    setSelectedTaskId,
    customLists,
  } = usePlanoraStore();

  const isOverdue = !task.completed && isDateOverdue(task.dueDate);
  const list = customLists.find((l) => l.id === task.listId);

  const completedSubtasksCount = task.subtasks.filter((s) => s.completed).length;
  const totalSubtasksCount = task.subtasks.length;

  const handleToggleComplete = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleTaskCompleted(task.id);
    if (!task.completed && (task.priority === "urgent" || task.inMyDay)) {
      fireTactileCelebration();
    }
  };

  const handleToggleImportant = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleTaskImportant(task.id);
  };

  const handleToggleMyDay = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleTaskMyDay(task.id);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    deleteTask(task.id);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ type: "spring", stiffness: 450, damping: 35 }}
      onClick={() => setSelectedTaskId(task.id)}
      className={`group relative flex items-start gap-3 rounded-xl border p-3.5 transition-all duration-150 cursor-pointer ${
        task.completed
          ? "border-neutral-200/60 bg-neutral-50/50 text-neutral-400 dark:border-neutral-800/40 dark:bg-neutral-900/30 dark:text-neutral-500"
          : "border-neutral-200/80 bg-white hover:border-neutral-300 hover:shadow-sm dark:border-neutral-800/80 dark:bg-neutral-900/90 dark:hover:border-neutral-700"
      }`}
    >
      {/* Tactile Circular Checkbox */}
      <button
        type="button"
        onClick={handleToggleComplete}
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all duration-150 ${
          task.completed
            ? "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500"
            : "border-neutral-300 hover:border-emerald-600 dark:border-neutral-700 dark:hover:border-emerald-500"
        }`}
        aria-label={task.completed ? "Mark as incomplete" : "Mark as complete"}
      >
        {task.completed && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 25 }}
          >
            <Check className="h-3 w-3 stroke-[3]" />
          </motion.div>
        )}
      </button>

      {/* Main Content Info */}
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

        {/* Task Description Preview if present */}
        {task.description && !task.completed && (
          <p className="mt-1 line-clamp-1 text-xs text-neutral-500 dark:text-neutral-400">
            {task.description}
          </p>
        )}

        {/* Task Metadata Row */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
          {/* Priority Badge */}
          <TaskPriorityBadge priority={task.priority} size="sm" />

          {/* Due Date Indicator */}
          {task.dueDate && (
            <span
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium ${
                isOverdue
                  ? "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400"
                  : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400"
              }`}
            >
              <CalendarIcon className="h-3 w-3" />
              <span>{formatFriendlyDate(task.dueDate)}</span>
            </span>
          )}

          {/* Time Slot if specified */}
          {task.dueTime && (
            <span className="inline-flex items-center gap-1 rounded-md bg-neutral-100 px-1.5 py-0.5 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
              <Clock className="h-3 w-3" />
              <span>
                {task.dueTime}
                {task.endTime ? ` - ${task.endTime}` : ""}
              </span>
            </span>
          )}

          {/* Subtasks Counter */}
          {totalSubtasksCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-neutral-100 px-1.5 py-0.5 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
              <CheckSquare className="h-3 w-3" />
              <span>
                {completedSubtasksCount}/{totalSubtasksCount}
              </span>
            </span>
          )}

          {/* List Tag */}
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

          {/* Google Sync Subtle Badge */}
          {task.syncedWithGoogle && (
            <span
              className="inline-flex items-center gap-1 text-[11px] text-neutral-400 dark:text-neutral-500"
              title="Synced with Google Calendar"
            >
              <RefreshCw className="h-2.5 w-2.5" />
              <span className="hidden sm:inline">Synced</span>
            </span>
          )}
        </div>
      </div>

      {/* Quick Action Icons (Hover on Desktop, accessible) */}
      <div className="flex shrink-0 items-center gap-1">
        {/* Toggle My Day */}
        <button
          type="button"
          onClick={handleToggleMyDay}
          className={`rounded-lg p-1.5 transition-colors ${
            task.inMyDay
              ? "text-amber-500 hover:text-amber-600 dark:text-amber-400"
              : "text-neutral-300 hover:text-neutral-500 dark:text-neutral-600 dark:hover:text-neutral-400 md:opacity-0 md:group-hover:opacity-100"
          }`}
          title={task.inMyDay ? "Remove from My Day" : "Add to My Day"}
        >
          <Sun className="h-4 w-4" />
        </button>

        {/* Toggle Important (Star) */}
        <button
          type="button"
          onClick={handleToggleImportant}
          className={`rounded-lg p-1.5 transition-colors ${
            task.isImportant
              ? "text-amber-500 hover:text-amber-600 fill-amber-500 dark:text-amber-400 dark:fill-amber-400"
              : "text-neutral-300 hover:text-neutral-500 dark:text-neutral-600 dark:hover:text-neutral-400 md:opacity-0 md:group-hover:opacity-100"
          }`}
          title={task.isImportant ? "Remove from Important" : "Mark as Important"}
        >
          <Star
            className={`h-4 w-4 ${task.isImportant ? "fill-current" : ""}`}
          />
        </button>

        {/* Delete button */}
        <button
          type="button"
          onClick={handleDelete}
          className="rounded-lg p-1.5 text-neutral-300 hover:text-red-500 dark:text-neutral-600 dark:hover:text-red-400 md:opacity-0 md:group-hover:opacity-100 transition-colors"
          title="Delete task"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </motion.div>
  );
};
