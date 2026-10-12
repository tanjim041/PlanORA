"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { TaskItem } from "./task-item";
import { TaskComposer } from "./task-composer";
import { PriorityLevel } from "@/types/task";
import { getTodayDateString } from "@/lib/date-utils";
import { 
  Inbox, 
  CalendarDays, 
  Star, 
  CheckCircle2, 
  Folder, 
  Filter, 
  ChevronDown, 
  ChevronRight,
  ListFilter
} from "lucide-react";

interface TaskListViewProps {
  viewId: string;
}

export const TaskListView: React.FC<TaskListViewProps> = ({ viewId }) => {
  const { tasks, customLists, searchQuery } = usePlanoraStore();
  const [priorityFilter, setPriorityFilter] = useState<PriorityLevel | "all">("all");
  const [showCompleted, setShowCompleted] = useState(false);

  const todayStr = getTodayDateString();

  // Find custom list if active
  const customList = customLists.find((l) => l.id === viewId);

  // Determine Title, Icon and Filter rule based on viewId
  let title = "Tasks";
  let description = "Keep track of items and commitments";
  let icon = Inbox;

  if (viewId === "inbox") {
    title = "Inbox";
    description = "Capture everything quickly, triage whenever ready";
    icon = Inbox;
  } else if (viewId === "upcoming") {
    title = "Upcoming";
    description = "Tasks scheduled for future days and deadlines";
    icon = CalendarDays;
  } else if (viewId === "important") {
    title = "Important";
    description = "Starred and urgent tasks requiring high attention";
    icon = Star;
  } else if (viewId === "completed") {
    title = "Completed";
    description = "Archive of accomplished tasks and deliverables";
    icon = CheckCircle2;
  } else if (customList) {
    title = customList.name;
    description = `Organized tasks under ${customList.name}`;
    icon = Folder;
  }

  const IconComponent = icon;

  // Filter tasks based on viewId
  const filteredByView = tasks.filter((task) => {
    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchesTitle = task.title.toLowerCase().includes(q);
      const matchesDesc = task.description?.toLowerCase().includes(q) || false;
      if (!matchesTitle && !matchesDesc) return false;
    }

    // Priority filter
    if (priorityFilter !== "all" && task.priority !== priorityFilter) {
      return false;
    }

    if (viewId === "inbox") {
      return task.listId === "inbox";
    }
    if (viewId === "upcoming") {
      return !!task.dueDate && task.dueDate > todayStr;
    }
    if (viewId === "important") {
      return task.isImportant || task.priority === "urgent";
    }
    if (viewId === "completed") {
      return task.completed;
    }
    if (customList) {
      return task.listId === customList.id;
    }
    return true;
  });

  const activeTasks = filteredByView.filter((t) => !t.completed);
  const completedTasks = filteredByView.filter((t) => t.completed);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 md:px-8 space-y-6">
      {/* Header Bar */}
      <div className="border-b border-neutral-200/80 pb-5 dark:border-neutral-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              <IconComponent className="h-4 w-4" />
              <span>{title}</span>
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50">
              {title}
            </h1>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              {description}
            </p>
          </div>

          {/* Priority Quick Filter Badges */}
          <div className="flex items-center gap-1.5 self-start sm:self-auto rounded-xl border border-neutral-200/90 bg-neutral-50/60 p-1 dark:border-neutral-800 dark:bg-neutral-900/60">
            <span className="px-1.5 text-[11px] font-semibold text-neutral-400">
              <ListFilter className="h-3 w-3" />
            </span>
            {(["all", "urgent", "high", "medium", "low"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriorityFilter(p)}
                className={`rounded-lg px-2 py-1 text-xs font-medium capitalize transition-colors ${
                  priorityFilter === p
                    ? "bg-white text-neutral-900 shadow-sm dark:bg-neutral-800 dark:text-neutral-100"
                    : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Inline Task Composer (unless viewing Completed) */}
      {viewId !== "completed" && (
        <div>
          <TaskComposer
            defaultListId={customList ? customList.id : "inbox"}
            defaultDate={viewId === "upcoming" ? todayStr : undefined}
            placeholder={`Add a task to ${title}...`}
          />
        </div>
      )}

      {/* Task List Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            {viewId === "completed" ? "Accomplished Tasks" : "Active Tasks"} ({activeTasks.length})
          </h2>
        </div>

        {activeTasks.length === 0 && (viewId === "completed" ? completedTasks.length === 0 : true) ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 py-12 text-center dark:border-neutral-800">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400 dark:bg-neutral-800 dark:text-neutral-500 mb-3">
              <IconComponent className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              No tasks found
            </h3>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 max-w-sm">
              {searchQuery
                ? `No tasks match "${searchQuery}". Clear your search query.`
                : "Your workspace is pristine. Create a new task above."}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <AnimatePresence>
              {viewId === "completed"
                ? completedTasks.map((task) => (
                    <TaskItem key={task.id} task={task} showCategory={viewId !== customList?.id} />
                  ))
                : activeTasks.map((task) => (
                    <TaskItem key={task.id} task={task} showCategory={viewId !== customList?.id} />
                  ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Collapsible Completed Section (when not on completed view) */}
      {viewId !== "completed" && completedTasks.length > 0 && (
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
            <span>Completed ({completedTasks.length})</span>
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
                {completedTasks.map((task) => (
                  <TaskItem key={task.id} task={task} showCategory={viewId !== customList?.id} />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};
