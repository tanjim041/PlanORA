"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { PriorityLevel, ReminderTiming, RepeatOption } from "@/types/task";
import { TaskPriorityBadge } from "./task-priority-badge";
import { formatFriendlyDate } from "@/lib/date-utils";
import { fireTactileCelebration } from "@/lib/confetti";
import { 
  X, 
  Check, 
  Trash2, 
  Calendar, 
  Clock, 
  Sun, 
  Star, 
  CheckSquare, 
  Plus, 
  Bell, 
  Repeat, 
  RefreshCw,
  Folder,
  ChevronRight
} from "lucide-react";

export const TaskDetailSheet: React.FC = () => {
  const {
    tasks,
    selectedTaskId,
    setSelectedTaskId,
    updateTask,
    deleteTask,
    toggleTaskCompleted,
    toggleTaskImportant,
    toggleTaskMyDay,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    customLists,
  } = usePlanoraStore();

  const task = tasks.find((t) => t.id === selectedTaskId);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");

  if (!task) return null;

  const handleClose = () => setSelectedTaskId(null);

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    updateTask(task.id, { title: e.target.value });
  };

  const handleDescriptionChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    updateTask(task.id, { description: e.target.value });
  };

  const handleAddSubtaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubtaskTitle.trim()) return;
    addSubtask(task.id, newSubtaskTitle.trim());
    setNewSubtaskTitle("");
  };

  const handleCompleteToggle = () => {
    toggleTaskCompleted(task.id);
    if (!task.completed) {
      fireTactileCelebration();
    }
  };

  const completedSubtasks = task.subtasks.filter((s) => s.completed).length;
  const progressPercent =
    task.subtasks.length > 0
      ? Math.round((completedSubtasks / task.subtasks.length) * 100)
      : 0;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex justify-end">
        {/* Soft Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={handleClose}
          className="fixed inset-0 bg-neutral-900/30 backdrop-blur-[2px] dark:bg-black/50"
        />

        {/* Slide-over Drawer Panel */}
        <motion.div
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", stiffness: 350, damping: 32 }}
          className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-neutral-200 bg-white shadow-2xl dark:border-neutral-800 dark:bg-neutral-900"
        >
          {/* Header Bar */}
          <div className="flex items-center justify-between border-b border-neutral-200/80 px-5 py-4 dark:border-neutral-800">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCompleteToggle}
                className={`flex h-6 w-6 items-center justify-center rounded-full border transition-all ${
                  task.completed
                    ? "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500"
                    : "border-neutral-300 hover:border-emerald-600 dark:border-neutral-700 dark:hover:border-emerald-500"
                }`}
                title={task.completed ? "Mark as incomplete" : "Mark as complete"}
              >
                {task.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
              </button>

              <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                {task.completed ? "Completed task" : "Active task"}
              </span>
            </div>

            <div className="flex items-center gap-1">
              {/* Important Star */}
              <button
                type="button"
                onClick={() => toggleTaskImportant(task.id)}
                className={`rounded-lg p-2 transition-colors ${
                  task.isImportant
                    ? "text-amber-500 fill-amber-500"
                    : "text-neutral-400 hover:text-neutral-600 dark:text-neutral-500 dark:hover:text-neutral-300"
                }`}
                title="Toggle Important"
              >
                <Star className={`h-4 w-4 ${task.isImportant ? "fill-current" : ""}`} />
              </button>

              {/* Close Button */}
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg p-2 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:text-neutral-500 dark:hover:bg-neutral-800 dark:hover:text-neutral-300"
                title="Close sheet (Esc)"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Scrollable Content Body */}
          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
            {/* Title Input */}
            <div>
              <input
                type="text"
                value={task.title}
                onChange={handleTitleChange}
                placeholder="Task title"
                className="w-full bg-transparent text-lg font-semibold tracking-tight text-neutral-900 focus:outline-none dark:text-neutral-100"
              />
            </div>

            {/* Quick Actions Grid */}
            <div className="grid grid-cols-2 gap-2">
              {/* My Day Toggle Button */}
              <button
                type="button"
                onClick={() => toggleTaskMyDay(task.id)}
                className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs font-medium transition-colors ${
                  task.inMyDay
                    ? "border-amber-400 bg-amber-50/70 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                    : "border-neutral-200 text-neutral-700 hover:bg-neutral-50 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/60"
                }`}
              >
                <Sun className="h-4 w-4 text-amber-500" />
                <span>{task.inMyDay ? "Added to My Day" : "Add to My Day"}</span>
              </button>

              {/* Priority Selector Pill */}
              <div className="flex items-center gap-2 rounded-xl border border-neutral-200 p-1.5 text-xs font-medium dark:border-neutral-800">
                <select
                  value={task.priority}
                  onChange={(e) => updateTask(task.id, { priority: e.target.value as PriorityLevel })}
                  className="w-full bg-transparent px-1 py-1 text-xs font-medium text-neutral-700 focus:outline-none dark:text-neutral-300"
                >
                  <option value="urgent" className="dark:bg-neutral-900">🔴 Urgent</option>
                  <option value="high" className="dark:bg-neutral-900">🟠 High Priority</option>
                  <option value="medium" className="dark:bg-neutral-900">🔵 Medium Priority</option>
                  <option value="low" className="dark:bg-neutral-900">🟢 Low Priority</option>
                </select>
              </div>
            </div>

            {/* Date & Time Settings */}
            <div className="rounded-xl border border-neutral-200/80 bg-neutral-50/60 p-3.5 space-y-3 dark:border-neutral-800 dark:bg-neutral-900/50">
              <div className="flex items-center justify-between text-xs font-medium text-neutral-600 dark:text-neutral-400">
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-neutral-400" />
                  Due Date
                </span>
                <input
                  type="date"
                  value={task.dueDate || ""}
                  onChange={(e) => updateTask(task.id, { dueDate: e.target.value || undefined })}
                  className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                />
              </div>

              <div className="flex items-center justify-between text-xs font-medium text-neutral-600 dark:text-neutral-400">
                <span className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-neutral-400" />
                  Schedule Slot
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="time"
                    value={task.dueTime || ""}
                    onChange={(e) => updateTask(task.id, { dueTime: e.target.value || undefined })}
                    className="rounded-lg border border-neutral-200 bg-white px-1.5 py-1 text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                  />
                  <span>to</span>
                  <input
                    type="time"
                    value={task.endTime || ""}
                    onChange={(e) => updateTask(task.id, { endTime: e.target.value || undefined })}
                    className="rounded-lg border border-neutral-200 bg-white px-1.5 py-1 text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                  />
                </div>
              </div>

              {/* List / Category Assignment */}
              <div className="flex items-center justify-between text-xs font-medium text-neutral-600 dark:text-neutral-400">
                <span className="flex items-center gap-1.5">
                  <Folder className="h-3.5 w-3.5 text-neutral-400" />
                  List
                </span>
                <select
                  value={task.listId}
                  onChange={(e) => updateTask(task.id, { listId: e.target.value })}
                  className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                >
                  <option value="inbox">Inbox</option>
                  {customLists.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Description Notes */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                Description & Notes
              </label>
              <textarea
                value={task.description || ""}
                onChange={handleDescriptionChange}
                placeholder="Add more details, links, or instructions..."
                rows={4}
                className="w-full rounded-xl border border-neutral-200/90 bg-transparent p-3 text-xs leading-relaxed text-neutral-800 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none dark:border-neutral-800 dark:text-neutral-200 dark:placeholder:text-neutral-600"
              />
            </div>

            {/* Subtasks Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  <CheckSquare className="h-3.5 w-3.5 text-neutral-400" />
                  Subtasks ({completedSubtasks}/{task.subtasks.length})
                </span>
                {task.subtasks.length > 0 && (
                  <span className="text-[11px] font-medium text-neutral-500">
                    {progressPercent}%
                  </span>
                )}
              </div>

              {/* Progress bar */}
              {task.subtasks.length > 0 && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-300 dark:bg-emerald-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              )}

              {/* Subtask list */}
              <div className="space-y-1.5">
                {task.subtasks.map((st) => (
                  <div
                    key={st.id}
                    className="group flex items-center justify-between rounded-lg border border-neutral-100 bg-neutral-50/50 px-3 py-2 text-xs transition-colors dark:border-neutral-800/60 dark:bg-neutral-900/40"
                  >
                    <label className="flex items-center gap-2 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={st.completed}
                        onChange={() => toggleSubtask(task.id, st.id)}
                        className="rounded border-neutral-300 text-emerald-600 focus:ring-0 dark:border-neutral-700"
                      />
                      <span
                        className={`${
                          st.completed
                            ? "line-through text-neutral-400 dark:text-neutral-500"
                            : "text-neutral-800 dark:text-neutral-200"
                        }`}
                      >
                        {st.title}
                      </span>
                    </label>

                    <button
                      type="button"
                      onClick={() => deleteSubtask(task.id, st.id)}
                      className="opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-red-500 transition-opacity"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Add subtask input */}
              <form onSubmit={handleAddSubtaskSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  placeholder="Add a step / subtask..."
                  className="flex-1 rounded-lg border border-neutral-200 bg-transparent px-3 py-1.5 text-xs text-neutral-800 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none dark:border-neutral-800 dark:text-neutral-200"
                />
                <button
                  type="submit"
                  className="rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>

            {/* Reminders & Repeat */}
            <div className="rounded-xl border border-neutral-200/80 bg-neutral-50/40 p-3.5 space-y-3 dark:border-neutral-800 dark:bg-neutral-900/40">
              <div className="flex items-center justify-between text-xs font-medium text-neutral-600 dark:text-neutral-400">
                <span className="flex items-center gap-1.5">
                  <Bell className="h-3.5 w-3.5 text-neutral-400" />
                  Reminder
                </span>
                <select
                  value={task.reminder || "none"}
                  onChange={(e) => updateTask(task.id, { reminder: e.target.value as ReminderTiming })}
                  className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                >
                  <option value="none">None</option>
                  <option value="15m">15 minutes before</option>
                  <option value="30m">30 minutes before</option>
                  <option value="1h">1 hour before</option>
                  <option value="1d">1 day before</option>
                </select>
              </div>

              <div className="flex items-center justify-between text-xs font-medium text-neutral-600 dark:text-neutral-400">
                <span className="flex items-center gap-1.5">
                  <Repeat className="h-3.5 w-3.5 text-neutral-400" />
                  Repeat
                </span>
                <select
                  value={task.repeat || "none"}
                  onChange={(e) => updateTask(task.id, { repeat: e.target.value as RepeatOption })}
                  className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                >
                  <option value="none">Never</option>
                  <option value="daily">Daily</option>
                  <option value="weekdays">Weekdays</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>

              <div className="flex items-center justify-between text-xs font-medium text-neutral-600 dark:text-neutral-400 pt-1">
                <span className="flex items-center gap-1.5">
                  <RefreshCw className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Google Calendar Sync
                </span>
                <button
                  type="button"
                  onClick={() => updateTask(task.id, { syncedWithGoogle: !task.syncedWithGoogle })}
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium border ${
                    task.syncedWithGoogle
                      ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "border-neutral-300 bg-neutral-100 text-neutral-500 dark:border-neutral-700 dark:bg-neutral-800"
                  }`}
                >
                  {task.syncedWithGoogle ? "Connected" : "Sync Disabled"}
                </button>
              </div>
            </div>
          </div>

          {/* Footer Bar with Delete Action */}
          <div className="flex items-center justify-between border-t border-neutral-200/80 px-5 py-3.5 dark:border-neutral-800">
            <span className="text-[11px] text-neutral-400">
              Created {formatFriendlyDate(task.createdAt)}
            </span>

            <button
              type="button"
              onClick={() => {
                deleteTask(task.id);
                handleClose();
              }}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors dark:text-red-400 dark:hover:bg-red-950/30"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete task</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
