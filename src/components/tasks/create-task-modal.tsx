"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { PriorityLevel, ReminderTiming, RepeatOption } from "@/types/task";
import { getTodayDateString } from "@/lib/date-utils";
import { 
  X, 
  Calendar, 
  Clock, 
  Folder, 
  Sun, 
  Star, 
  Bell, 
  Repeat, 
  Plus, 
  Check 
} from "lucide-react";

export const CreateTaskModal: React.FC = () => {
  const {
    isCreateModalOpen,
    setCreateModalOpen,
    addTask,
    customLists,
    selectedDate,
    preferences,
  } = usePlanoraStore();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<PriorityLevel>(preferences.defaultPriority || "medium");
  const [dueDate, setDueDate] = useState<string>(selectedDate || getTodayDateString());
  const [dueTime, setDueTime] = useState<string>("");
  const [endTime, setEndTime] = useState<string>("");
  const [listId, setListId] = useState<string>("inbox");
  const [inMyDay, setInMyDay] = useState<boolean>(true);
  const [isImportant, setIsImportant] = useState<boolean>(false);
  const [reminder, setReminder] = useState<ReminderTiming>("none");
  const [repeat, setRepeat] = useState<RepeatOption>("none");

  if (!isCreateModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    addTask({
      title: title.trim(),
      description: description.trim() || undefined,
      completed: false,
      priority,
      listId,
      dueDate: dueDate || undefined,
      dueTime: dueTime || undefined,
      endTime: endTime || undefined,
      isImportant: isImportant || priority === "urgent",
      inMyDay,
      subtasks: [],
      reminder,
      repeat,
      syncedWithGoogle: preferences.autoSyncGoogle,
    });

    setTitle("");
    setDescription("");
    setDueTime("");
    setEndTime("");
    setCreateModalOpen(false);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setCreateModalOpen(false)}
          className="fixed inset-0 bg-neutral-900/40 backdrop-blur-xs dark:bg-black/60"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.18 }}
          className="relative z-10 w-full max-w-lg rounded-2xl border border-neutral-200 bg-white shadow-2xl overflow-hidden dark:border-neutral-800 dark:bg-neutral-900"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-neutral-200/80 px-6 py-4 dark:border-neutral-800">
            <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
              Create New Task
            </h2>
            <button
              type="button"
              onClick={() => setCreateModalOpen(false)}
              className="rounded-lg p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What needs to be done?"
                autoFocus
                className="w-full bg-transparent text-lg font-semibold tracking-tight text-neutral-900 placeholder:text-neutral-400 focus:outline-none dark:text-neutral-100"
              />
            </div>

            <div>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add notes, context, or checklist item..."
                rows={2}
                className="w-full rounded-xl border border-neutral-200 bg-transparent p-3 text-xs text-neutral-800 placeholder:text-neutral-400 focus:outline-none dark:border-neutral-800 dark:text-neutral-200"
              />
            </div>

            {/* Grid of Attributes */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              {/* Due Date */}
              <div className="flex items-center justify-between rounded-xl border border-neutral-200 p-2.5 dark:border-neutral-800">
                <span className="flex items-center gap-1.5 text-neutral-500 font-medium">
                  <Calendar className="h-3.5 w-3.5" />
                  Date
                </span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="bg-transparent text-neutral-800 font-medium focus:outline-none dark:text-neutral-200"
                />
              </div>

              {/* Priority */}
              <div className="flex items-center justify-between rounded-xl border border-neutral-200 p-2.5 dark:border-neutral-800">
                <span className="text-neutral-500 font-medium">Priority</span>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                  className="bg-transparent font-medium text-neutral-800 focus:outline-none dark:text-neutral-200"
                >
                  <option value="urgent" className="dark:bg-neutral-900">🔴 Urgent</option>
                  <option value="high" className="dark:bg-neutral-900">🟠 High</option>
                  <option value="medium" className="dark:bg-neutral-900">🔵 Medium</option>
                  <option value="low" className="dark:bg-neutral-900">🟢 Low</option>
                </select>
              </div>

              {/* Time Slot */}
              <div className="flex items-center justify-between rounded-xl border border-neutral-200 p-2.5 dark:border-neutral-800">
                <span className="flex items-center gap-1.5 text-neutral-500 font-medium">
                  <Clock className="h-3.5 w-3.5" />
                  Time
                </span>
                <div className="flex items-center gap-1">
                  <input
                    type="time"
                    value={dueTime}
                    onChange={(e) => setDueTime(e.target.value)}
                    className="bg-transparent font-mono text-neutral-800 focus:outline-none dark:text-neutral-200"
                  />
                </div>
              </div>

              {/* List */}
              <div className="flex items-center justify-between rounded-xl border border-neutral-200 p-2.5 dark:border-neutral-800">
                <span className="flex items-center gap-1.5 text-neutral-500 font-medium">
                  <Folder className="h-3.5 w-3.5" />
                  List
                </span>
                <select
                  value={listId}
                  onChange={(e) => setListId(e.target.value)}
                  className="bg-transparent font-medium text-neutral-800 focus:outline-none dark:text-neutral-200"
                >
                  <option value="inbox" className="dark:bg-neutral-900">Inbox</option>
                  {customLists.map((l) => (
                    <option key={l.id} value={l.id} className="dark:bg-neutral-900">
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quick Toggles */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setInMyDay(!inMyDay)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  inMyDay
                    ? "border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                    : "border-neutral-200 text-neutral-600 dark:border-neutral-800 dark:text-neutral-400"
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>Include in My Day</span>
              </button>

              <button
                type="button"
                onClick={() => setIsImportant(!isImportant)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  isImportant
                    ? "border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                    : "border-neutral-200 text-neutral-600 dark:border-neutral-800 dark:text-neutral-400"
                }`}
              >
                <Star className="h-3.5 w-3.5" />
                <span>Mark Important</span>
              </button>
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-end gap-2 pt-4 border-t border-neutral-100 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-neutral-900 px-5 py-2 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200 shadow-sm transition-all press-scale"
              >
                <span>Save Task</span>
                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
