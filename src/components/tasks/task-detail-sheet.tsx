"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { PriorityLevel, ReminderTiming, RepeatOption, ReminderChannel, RecurrenceRule, RecurrenceFrequency } from "@/domain/types";
import { formatFriendlyDate } from "@/lib/date-utils";
import { fireTactileCelebration } from "@/lib/confetti";
import { RecurrenceEngine } from "@/services/recurrence/recurrence-engine";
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
  Copy,
  RotateCcw,
  Folder,
  ChevronUp,
  ChevronDown,
  Edit2,
  AlertCircle
} from "lucide-react";

export const TaskDetailSheet: React.FC = () => {
  const {
    tasks,
    selectedTaskId,
    setSelectedTaskId,
    updateTask,
    deleteTask,
    duplicateTask,
    toggleTaskCompleted,
    restoreTask,
    toggleTaskImportant,
    toggleTaskMyDay,
    addSubtask,
    updateSubtask,
    toggleSubtask,
    deleteSubtask,
    reorderSubtasks,
    customLists,
  } = usePlanoraStore();

  const task = tasks.find((t) => t.id === selectedTaskId);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [editingSubtaskId, setEditingSubtaskId] = useState<string | null>(null);
  const [editingSubtaskText, setEditingSubtaskText] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [localTitle, setLocalTitle] = useState(task?.title || "");

  const dialogRef = React.useRef<HTMLDivElement>(null);
  const previousActiveElementRef = React.useRef<HTMLElement | null>(null);

  const handleClose = React.useCallback(() => setSelectedTaskId(null), [setSelectedTaskId]);

  React.useEffect(() => {
    if (task) {
      setLocalTitle(task.title);
    }
  }, [task]);

  React.useEffect(() => {
    if (!task) return;
    previousActiveElementRef.current = document.activeElement as HTMLElement | null;

    const timer = setTimeout(() => {
      const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (focusables && focusables.length > 0) {
        focusables[0].focus();
      }
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleClose();
        return;
      }

      if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusables || focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
      previousActiveElementRef.current?.focus();
    };
  }, [task, handleClose]);

  if (!task) return null;

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setLocalTitle(val);
    if (!val.trim()) {
      setValidationError("Task title cannot be empty");
    } else {
      setValidationError(null);
      updateTask(task.id, { title: val.trim() });
    }
  };

  const handleTitleBlur = () => {
    if (!localTitle.trim()) {
      setLocalTitle(task.title);
      setValidationError(null);
    }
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

  const handleSaveSubtaskEdit = (subtaskId: string) => {
    if (editingSubtaskText.trim()) {
      updateSubtask(task.id, subtaskId, { title: editingSubtaskText.trim() });
    }
    setEditingSubtaskId(null);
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
      <div className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end">
        {/* Soft Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={handleClose}
          className="fixed inset-0 bg-neutral-900/35 backdrop-blur-[2px] dark:bg-black/60"
        />

        {/* Sheet: Mobile Bottom Sheet / Desktop Right Drawer */}
        <motion.div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="Task Details"
          tabIndex={-1}
          initial={{ y: "100%", x: 0 }}
          animate={{ y: 0, x: 0 }}
          exit={{ y: "100%", x: 0 }}
          transition={{ type: "spring", stiffness: 350, damping: 32 }}
          className="relative z-10 flex w-full md:max-w-md max-h-[92vh] md:max-h-full flex-col rounded-t-3xl md:rounded-none border-t md:border-t-0 md:border-l border-neutral-200 bg-white shadow-2xl dark:border-neutral-800 dark:bg-neutral-900 pb-safe md:pb-0"
        >
          {/* Mobile Handle */}
          <div className="flex md:hidden justify-center pt-3 pb-1">
            <div className="h-1 w-10 rounded-full bg-neutral-300 dark:bg-neutral-700" />
          </div>

          {/* Header Bar */}
          <div className="flex items-center justify-between border-b border-neutral-200/80 px-5 py-3.5 dark:border-neutral-800">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCompleteToggle}
                className={`flex h-6 w-6 items-center justify-center rounded-full border transition-all ${
                  task.completed
                    ? "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500"
                    : "border-neutral-300 hover:border-emerald-600 dark:border-neutral-700 dark:hover:border-emerald-500"
                }`}
                title={task.completed ? "Mark incomplete" : "Mark complete"}
                aria-label={task.completed ? "Mark incomplete" : "Mark complete"}
              >
                {task.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
              </button>

              <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                {task.completed ? "Completed task" : "Active task"}
              </span>
            </div>

            <div className="flex items-center gap-1">
              {/* Duplicate Action */}
              <button
                type="button"
                onClick={() => duplicateTask(task.id)}
                className="rounded-lg p-2 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:text-neutral-500 dark:hover:bg-neutral-800 dark:hover:text-neutral-300"
                title="Duplicate task"
                aria-label="Duplicate task"
              >
                <Copy className="h-4 w-4" />
              </button>

              {/* Restore Action if Completed */}
              {task.completed && (
                <button
                  type="button"
                  onClick={() => restoreTask(task.id)}
                  className="rounded-lg p-2 text-neutral-400 hover:bg-neutral-100 hover:text-emerald-600 dark:text-neutral-500 dark:hover:bg-neutral-800 dark:hover:text-emerald-400"
                  title="Restore task to active"
                  aria-label="Restore task"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}

              {/* Toggle Star / Important */}
              <button
                type="button"
                onClick={() => toggleTaskImportant(task.id)}
                className={`rounded-lg p-2 transition-colors ${
                  task.isImportant
                    ? "text-amber-500 fill-amber-500"
                    : "text-neutral-400 hover:text-neutral-600 dark:text-neutral-500 dark:hover:text-neutral-300"
                }`}
                title="Toggle Important"
                aria-label="Toggle Important"
              >
                <Star className={`h-4 w-4 ${task.isImportant ? "fill-current" : ""}`} />
              </button>

              {/* Close Sheet */}
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg p-2 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:text-neutral-500 dark:hover:bg-neutral-800 dark:hover:text-neutral-300"
                title="Close sheet"
                aria-label="Close sheet"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Scrollable Content Body */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            {/* Title Input & Validation */}
            <div>
              <input
                type="text"
                value={localTitle}
                onChange={handleTitleChange}
                onBlur={handleTitleBlur}
                placeholder="Task title"
                aria-label="Task title"
                className={`w-full bg-transparent text-lg font-bold tracking-tight text-neutral-900 focus:outline-none dark:text-neutral-100 ${
                  validationError ? "border-b border-rose-500" : ""
                }`}
              />
              {validationError && (
                <p className="mt-1 flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400">
                  <AlertCircle className="h-3 w-3" />
                  <span>{validationError}</span>
                </p>
              )}
            </div>

            {/* Quick Actions Grid */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => toggleTaskMyDay(task.id)}
                className={`flex items-center justify-center gap-2 rounded-xl border p-2.5 text-xs font-medium transition-colors ${
                  task.inMyDay
                    ? "border-amber-400 bg-amber-50/70 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300 font-semibold"
                    : "border-neutral-200 text-neutral-700 hover:bg-neutral-50 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/60"
                }`}
              >
                <Sun className="h-4 w-4 text-amber-500" />
                <span>{task.inMyDay ? "In My Day" : "Add to My Day"}</span>
              </button>

              <div className="flex items-center gap-2 rounded-xl border border-neutral-200 p-1 text-xs font-medium dark:border-neutral-800">
                <select
                  value={task.priority}
                  onChange={(e) => updateTask(task.id, { priority: e.target.value as PriorityLevel })}
                  className="w-full bg-transparent px-1 py-1 text-xs font-medium text-neutral-700 focus:outline-none dark:text-neutral-300"
                >
                  <option value="urgent" className="dark:bg-neutral-900">🔴 Urgent Priority</option>
                  <option value="high" className="dark:bg-neutral-900">🟠 High Priority</option>
                  <option value="medium" className="dark:bg-neutral-900">🔵 Medium Priority</option>
                  <option value="low" className="dark:bg-neutral-900">🟢 Low Priority</option>
                </select>
              </div>
            </div>

            {/* Date & Time Settings */}
            <div className="rounded-2xl border border-neutral-200/80 bg-neutral-50/60 p-3.5 space-y-3 dark:border-neutral-800 dark:bg-neutral-900/50">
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

              {/* All-Day Toggle */}
              <div className="flex items-center justify-between text-xs font-medium text-neutral-600 dark:text-neutral-400">
                <span>All-Day Task</span>
                <button
                  type="button"
                  onClick={() => updateTask(task.id, { isAllDay: !task.isAllDay })}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                    task.isAllDay
                      ? "border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300"
                      : "border-neutral-300 bg-neutral-100 text-neutral-500 dark:border-neutral-700 dark:bg-neutral-800"
                  }`}
                >
                  {task.isAllDay ? "All-Day" : "Timed"}
                </button>
              </div>

              {/* Time Slots (if not all day) */}
              {!task.isAllDay && (
                <div className="flex items-center justify-between text-xs font-medium text-neutral-600 dark:text-neutral-400">
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-neutral-400" />
                    Time Slot
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="time"
                      value={task.dueTime || ""}
                      onChange={(e) => updateTask(task.id, { dueTime: e.target.value || undefined })}
                      className="rounded-lg border border-neutral-200 bg-white px-1.5 py-1 text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                    />
                    <span>–</span>
                    <input
                      type="time"
                      value={task.endTime || ""}
                      onChange={(e) => updateTask(task.id, { endTime: e.target.value || undefined })}
                      className="rounded-lg border border-neutral-200 bg-white px-1.5 py-1 text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between text-xs font-medium text-neutral-600 dark:text-neutral-400">
                <span className="flex items-center gap-1.5">
                  <Folder className="h-3.5 w-3.5 text-neutral-400" />
                  List
                </span>
                <select
                  value={task.listId}
                  onChange={(e) => updateTask(task.id, { listId: e.target.value })}
                  className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 truncate max-w-[150px]"
                >
                  <option value="inbox">Inbox</option>
                  {customLists.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Recurrence Rule Section (Prompt 10) */}
              <div className="flex flex-col gap-1.5 pt-2 border-t border-neutral-200/60 dark:border-neutral-800/60">
                <div className="flex items-center justify-between text-xs font-medium text-neutral-600 dark:text-neutral-400">
                  <span className="flex items-center gap-1.5">
                    <Repeat className="h-3.5 w-3.5 text-neutral-400" />
                    Repeat
                  </span>
                  <select
                    value={task.recurrenceRule?.frequency || task.repeat || "none"}
                    onChange={(e) => {
                      const freq = e.target.value as RecurrenceFrequency | "none";
                      if (freq === "none") {
                        updateTask(task.id, {
                          repeat: "none",
                          isRecurring: false,
                          recurrenceRule: null,
                        });
                      } else {
                        const rule: RecurrenceRule = {
                          frequency: freq,
                          interval: task.recurrenceRule?.interval || 1,
                          daysOfWeek: freq === "weekly" ? (task.recurrenceRule?.daysOfWeek || [1]) : undefined,
                          endType: task.recurrenceRule?.endType || "never",
                        };
                        updateTask(task.id, {
                          repeat: freq as RepeatOption,
                          isRecurring: true,
                          recurrenceRule: rule,
                        });
                      }
                    }}
                    className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                  >
                    <option value="none">Does not repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekdays">Every weekday (Mon–Fri)</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                    <option value="custom">Custom interval</option>
                  </select>
                </div>

                {/* Weekly Day of Week Selector */}
                {task.recurrenceRule?.frequency === "weekly" && (
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-neutral-500">On days:</span>
                    <div className="flex gap-1">
                      {["S", "M", "T", "W", "T", "F", "S"].map((dayName, idx) => {
                        const isSelected = (task.recurrenceRule?.daysOfWeek || []).includes(idx);
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              const current = task.recurrenceRule?.daysOfWeek || [];
                              const next = isSelected
                                ? current.filter((d) => d !== idx)
                                : [...current, idx].sort((a, b) => a - b);
                              if (next.length === 0) return;
                              updateTask(task.id, {
                                recurrenceRule: {
                                  ...(task.recurrenceRule || { frequency: "weekly", endType: "never" }),
                                  daysOfWeek: next,
                                },
                              });
                            }}
                            className={`h-6 w-6 rounded text-[10px] font-semibold transition-colors ${
                              isSelected
                                ? "bg-indigo-600 text-white"
                                : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-400"
                            }`}
                          >
                            {dayName}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Custom Interval Input */}
                {task.recurrenceRule?.frequency === "custom" && (
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-neutral-500">Repeat every:</span>
                    <div className="flex items-center gap-1.5 text-xs text-neutral-700 dark:text-neutral-300">
                      <input
                        type="number"
                        min="1"
                        max="365"
                        value={task.recurrenceRule.interval || 1}
                        onChange={(e) => {
                          const val = Math.max(1, parseInt(e.target.value) || 1);
                          updateTask(task.id, {
                            recurrenceRule: {
                              ...task.recurrenceRule!,
                              interval: val,
                            },
                          });
                        }}
                        className="w-14 rounded-lg border border-neutral-200 bg-white px-2 py-1 text-center text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                      />
                      <span>days</span>
                    </div>
                  </div>
                )}

                {task.isRecurring && (
                  <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">
                    {RecurrenceEngine.formatRecurrenceDescription(task.recurrenceRule)}
                  </p>
                )}
              </div>

              {/* Smart Reminder Section (Prompt 10) */}
              <div className="flex flex-col gap-1.5 pt-2 border-t border-neutral-200/60 dark:border-neutral-800/60">
                <div className="flex items-center justify-between text-xs font-medium text-neutral-600 dark:text-neutral-400">
                  <span className="flex items-center gap-1.5">
                    <Bell className="h-3.5 w-3.5 text-neutral-400" />
                    Reminder
                  </span>
                  <select
                    value={task.reminder || "none"}
                    onChange={(e) => {
                      const val = e.target.value as ReminderTiming;
                      const presetMinutes: Record<string, number> = {
                        "at-time": 0,
                        "5m": 5,
                        "15m": 15,
                        "30m": 30,
                        "1h": 60,
                        "2h": 120,
                        "1d": 1440,
                        "2d": 2880,
                      };
                      const offset = val === "none" ? undefined : (presetMinutes[val] ?? task.reminderOffset ?? 1440);
                      updateTask(task.id, {
                        reminder: val,
                        reminderOffset: offset,
                        reminderChannel: task.reminderChannel || "both",
                      });
                    }}
                    className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                  >
                    <option value="none">None</option>
                    <option value="at-time">At event time</option>
                    <option value="5m">5 minutes before</option>
                    <option value="15m">15 minutes before</option>
                    <option value="30m">30 minutes before</option>
                    <option value="1h">1 hour before</option>
                    <option value="2h">2 hours before</option>
                    <option value="1d">1 day before (24h default)</option>
                    <option value="2d">2 days before</option>
                    <option value="custom">Custom offset...</option>
                  </select>
                </div>

                {/* Custom Minutes Input */}
                {task.reminder === "custom" && (
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-neutral-500">Offset (minutes):</span>
                    <input
                      type="number"
                      min="0"
                      max="10080"
                      value={task.reminderOffset ?? 60}
                      onChange={(e) => {
                        const val = Math.max(0, parseInt(e.target.value) || 0);
                        updateTask(task.id, { reminderOffset: val });
                      }}
                      className="w-20 rounded-lg border border-neutral-200 bg-white px-2 py-1 text-center text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                    />
                  </div>
                )}

                {/* Channel Selector */}
                {task.reminder && task.reminder !== "none" && (
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-neutral-500">Delivery Channel:</span>
                    <select
                      value={task.reminderChannel || "both"}
                      onChange={(e) => {
                        updateTask(task.id, { reminderChannel: e.target.value as ReminderChannel });
                      }}
                      className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                    >
                      <option value="both">Both (In-App & Push)</option>
                      <option value="in_app">In-App Only</option>
                      <option value="push">Push Notification Only</option>
                    </select>
                  </div>
                )}

                {task.reminder && task.reminder !== "none" && (
                  <p className="text-[10px] text-neutral-400 dark:text-neutral-500 italic pt-0.5">
                    Note: Push delivery depends on browser permission & network. Google Calendar reminders will sync via popup alerts.
                  </p>
                )}
              </div>

              {/* Timezone display */}
              <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400 pt-1">
                <span>Timezone</span>
                <span className="font-mono text-[10px] bg-neutral-200/50 dark:bg-neutral-800 px-2 py-0.5 rounded">
                  {task.timezone || "America/New_York"}
                </span>
              </div>
            </div>

            {/* Description Notes */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                Notes
              </label>
              <textarea
                value={task.description || ""}
                onChange={handleDescriptionChange}
                placeholder="Add context, links, or instructions..."
                rows={3}
                className="w-full rounded-xl border border-neutral-200/90 bg-transparent p-3 text-xs leading-relaxed text-neutral-800 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none dark:border-neutral-800 dark:text-neutral-200 dark:placeholder:text-neutral-600"
              />
            </div>

            {/* Subtasks Section with accessible reordering & editing */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  <CheckSquare className="h-3.5 w-3.5 text-neutral-400" />
                  Subtasks ({completedSubtasks}/{task.subtasks.length})
                </span>
                {task.subtasks.length > 0 && (
                  <span className="text-[11px] font-semibold text-neutral-500">
                    {progressPercent}%
                  </span>
                )}
              </div>

              {task.subtasks.length > 0 && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-300 dark:bg-emerald-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              )}

              <div className="space-y-1.5">
                {task.subtasks.map((st, index) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between rounded-xl border border-neutral-100 bg-neutral-50/50 px-3 py-2 text-xs dark:border-neutral-800/60 dark:bg-neutral-900/40"
                  >
                    {editingSubtaskId === st.id ? (
                      <div className="flex items-center gap-2 flex-1 mr-2">
                        <input
                          type="text"
                          value={editingSubtaskText}
                          onChange={(e) => setEditingSubtaskText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleSaveSubtaskEdit(st.id);
                            if (e.key === "Escape") setEditingSubtaskId(null);
                          }}
                          className="flex-1 bg-white dark:bg-neutral-800 border rounded px-2 py-0.5 text-xs focus:outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveSubtaskEdit(st.id)}
                          className="text-[11px] text-emerald-600 font-semibold"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <label className="flex items-center gap-2.5 cursor-pointer flex-1 mr-2">
                        <input
                          type="checkbox"
                          checked={st.completed}
                          onChange={() => toggleSubtask(task.id, st.id)}
                          className="h-4 w-4 rounded border-neutral-300 text-emerald-600 focus:ring-0 dark:border-neutral-700"
                        />
                        <span
                          className={`${
                            st.completed
                              ? "line-through text-neutral-400 dark:text-neutral-500"
                              : "text-neutral-800 dark:text-neutral-200 font-medium"
                          }`}
                        >
                          {st.title}
                        </span>
                      </label>
                    )}

                    {/* Accessible Reorder & Actions */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => reorderSubtasks(task.id, index, index - 1)}
                        className="p-1 text-neutral-400 hover:text-neutral-600 disabled:opacity-30 dark:hover:text-neutral-300"
                        title="Move Up"
                        aria-label="Move subtask up"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === task.subtasks.length - 1}
                        onClick={() => reorderSubtasks(task.id, index, index + 1)}
                        className="p-1 text-neutral-400 hover:text-neutral-600 disabled:opacity-30 dark:hover:text-neutral-300"
                        title="Move Down"
                        aria-label="Move subtask down"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSubtaskId(st.id);
                          setEditingSubtaskText(st.title);
                        }}
                        className="p-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300"
                        title="Edit subtask"
                        aria-label="Edit subtask"
                      >
                        <Edit2 className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSubtask(task.id, st.id)}
                        className="p-1 text-neutral-400 hover:text-red-500 transition-colors"
                        title="Delete subtask"
                        aria-label="Delete subtask"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddSubtaskSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  placeholder="Add a step..."
                  className="flex-1 rounded-xl border border-neutral-200 bg-transparent px-3 py-2 text-xs text-neutral-800 placeholder:text-neutral-400 focus:outline-none dark:border-neutral-800 dark:text-neutral-200"
                />
                <button
                  type="submit"
                  className="rounded-xl border border-neutral-200 p-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </form>
            </div>

            {/* Reminders & Repeat with honest disclaimer */}
            <div className="rounded-2xl border border-neutral-200/80 bg-neutral-50/40 p-3.5 space-y-3 dark:border-neutral-800 dark:bg-neutral-900/40 text-xs">
              <div className="flex items-center justify-between font-medium text-neutral-600 dark:text-neutral-400">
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
                  <option value="15m">15m before</option>
                  <option value="30m">30m before</option>
                  <option value="1h">1h before</option>
                  <option value="1d">1d before</option>
                </select>
              </div>

              {task.reminder && task.reminder !== "none" && (
                <p className="text-[10px] text-neutral-400 dark:text-neutral-500 italic">
                  * Reminder stored locally for demo only; notifications not dispatched.
                </p>
              )}

              <div className="flex items-center justify-between font-medium text-neutral-600 dark:text-neutral-400">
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
            </div>
          </div>

          {/* Footer Bar */}
          <div className="flex items-center justify-between border-t border-neutral-200/80 px-5 py-3 dark:border-neutral-800">
            <span className="text-[11px] text-neutral-400">
              Created {formatFriendlyDate(task.createdAt)}
            </span>

            <button
              type="button"
              onClick={() => {
                deleteTask(task.id);
                handleClose();
              }}
              className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete task</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
