"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { PriorityLevel, ReminderTiming, Subtask } from "@/domain/types";
import { getTodayDateString } from "@/lib/date-utils";
import { generateUUID } from "@/lib/uuid";
import { 
  X, 
  Calendar, 
  Clock, 
  Folder, 
  Sun, 
  Star, 
  Check,
  ListTodo,
  AlertCircle
} from "lucide-react";

export const CreateTaskModal: React.FC = () => {
  const {
    isCreateModalOpen,
    setCreateModalOpen,
    createModalInitialDate,
    createModalInitialTime,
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
  const [isAllDay, setIsAllDay] = useState<boolean>(false);
  const [listId, setListId] = useState<string>("inbox");
  const [inMyDay, setInMyDay] = useState<boolean>(true);
  const [isImportant, setIsImportant] = useState<boolean>(false);
  const [reminder, setReminder] = useState<ReminderTiming>("none");
  const [validationError, setValidationError] = useState<string | null>(null);

  // Subtasks in modal
  const [subtasks, setSubtasks] = useState<{ id: string; title: string }[]>([]);
  const [newSubtaskInput, setNewSubtaskInput] = useState("");

  // Sync initial date/time from calendar slot click or store
  useEffect(() => {
    if (isCreateModalOpen) {
      if (createModalInitialDate) {
        setDueDate(createModalInitialDate);
      }
      if (createModalInitialTime) {
        setDueTime(createModalInitialTime);
        setIsAllDay(false);
      }
    }
  }, [isCreateModalOpen, createModalInitialDate, createModalInitialTime]);

  // Keyboard accessibility: Escape to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isCreateModalOpen) {
        setCreateModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isCreateModalOpen, setCreateModalOpen]);

  if (!isCreateModalOpen) return null;

  const handleAddSubtask = () => {
    if (!newSubtaskInput.trim()) return;
    setSubtasks((prev) => [
      ...prev,
      { id: generateUUID(), title: newSubtaskInput.trim() },
    ]);
    setNewSubtaskInput("");
  };

  const handleRemoveSubtask = (id: string) => {
    setSubtasks((prev) => prev.filter((st) => st.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setValidationError("Task title cannot be empty");
      return;
    }

    const finalSubtasks: Subtask[] = subtasks.map((st, index) => ({
      id: generateUUID(),
      title: st.title,
      completed: false,
      order: index,
    }));

    addTask({
      title: title.trim(),
      description: description.trim() || undefined,
      completed: false,
      priority,
      listId,
      isAllDay,
      dueDate: dueDate || undefined,
      dueTime: isAllDay ? undefined : dueTime || undefined,
      isImportant: isImportant || priority === "urgent" || priority === "high",
      inMyDay,
      subtasks: finalSubtasks,
      reminder,
      repeat: "none",
      syncedWithGoogle: false,
    });

    // Reset fields
    setTitle("");
    setDescription("");
    setDueTime("");
    setIsAllDay(false);
    setSubtasks([]);
    setNewSubtaskInput("");
    setValidationError(null);
    setCreateModalOpen(false);
  };

  return (
    <AnimatePresence>
      <div 
        role="dialog" 
        aria-modal="true" 
        aria-label="Create Task"
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      >
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setCreateModalOpen(false)}
          className="fixed inset-0 bg-neutral-900/40 backdrop-blur-xs dark:bg-black/60"
        />

        {/* Modal Window / Mobile Bottom Sheet */}
        <motion.div
          initial={{ opacity: 0, y: "100%" }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: "100%" }}
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
          className="relative z-10 w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border-t sm:border border-neutral-200 bg-white shadow-2xl overflow-hidden dark:border-neutral-800 dark:bg-neutral-900 pb-safe"
        >
          {/* iOS Mobile Drag Handle Indicator */}
          <div className="flex sm:hidden justify-center pt-3 pb-1">
            <div className="h-1 w-10 rounded-full bg-neutral-300 dark:bg-neutral-700" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between border-b border-neutral-200/80 px-5 sm:px-6 py-3 sm:py-4 dark:border-neutral-800">
            <h2 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-neutral-100">
              New Task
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
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto">
            <div>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="What needs to be done?"
                autoFocus
                className={`w-full bg-transparent text-base sm:text-lg font-semibold tracking-tight text-neutral-900 placeholder:text-neutral-400 focus:outline-none dark:text-neutral-100 ${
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

            <div>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add notes, context, or links (optional)..."
                rows={2}
                className="w-full rounded-xl border border-neutral-200 bg-transparent p-3 text-xs text-neutral-800 placeholder:text-neutral-400 focus:outline-none dark:border-neutral-800 dark:text-neutral-200"
              />
            </div>

            {/* Subtasks Composer inside modal */}
            <div className="space-y-1.5">
              {subtasks.length > 0 && (
                <div className="space-y-1">
                  {subtasks.map((st, i) => (
                    <div key={st.id} className="flex items-center justify-between text-xs bg-neutral-50 dark:bg-neutral-800/60 rounded-lg px-2.5 py-1">
                      <span className="text-neutral-700 dark:text-neutral-300">{i + 1}. {st.title}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSubtask(st.id)}
                        className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-2">
                <ListTodo className="h-3.5 w-3.5 text-neutral-400" />
                <input
                  type="text"
                  value={newSubtaskInput}
                  onChange={(e) => setNewSubtaskInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddSubtask();
                    }
                  }}
                  placeholder="Add a step (press Enter)..."
                  className="flex-1 bg-transparent text-xs text-neutral-600 placeholder:text-neutral-400 focus:outline-none dark:text-neutral-300 dark:placeholder:text-neutral-500"
                />
                {newSubtaskInput.trim() && (
                  <button
                    type="button"
                    onClick={handleAddSubtask}
                    className="text-xs text-emerald-600 font-medium dark:text-emerald-400"
                  >
                    + Add
                  </button>
                )}
              </div>
            </div>

            {/* Grid of Attributes */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {/* Due Date */}
              <div className="flex items-center justify-between rounded-xl border border-neutral-200 p-2.5 dark:border-neutral-800">
                <span className="flex items-center gap-1 text-neutral-500 font-medium">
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

              {/* All-Day / Time */}
              <div className="flex items-center justify-between rounded-xl border border-neutral-200 p-2.5 dark:border-neutral-800">
                <span className="flex items-center gap-1 text-neutral-500 font-medium">
                  <Clock className="h-3.5 w-3.5" />
                  Time
                </span>
                {isAllDay ? (
                  <button
                    type="button"
                    onClick={() => setIsAllDay(false)}
                    className="text-[11px] text-indigo-600 font-semibold dark:text-indigo-400"
                  >
                    All-Day
                  </button>
                ) : (
                  <div className="flex items-center gap-1">
                    <input
                      type="time"
                      value={dueTime}
                      onChange={(e) => setDueTime(e.target.value)}
                      className="bg-transparent font-mono text-neutral-800 focus:outline-none dark:text-neutral-200"
                    />
                    <button
                      type="button"
                      onClick={() => setIsAllDay(true)}
                      className="text-[10px] text-neutral-400 hover:text-neutral-600"
                      title="Switch to all-day"
                    >
                      (Set All-Day)
                    </button>
                  </div>
                )}
              </div>

              {/* List */}
              <div className="flex items-center justify-between rounded-xl border border-neutral-200 p-2.5 dark:border-neutral-800">
                <span className="flex items-center gap-1 text-neutral-500 font-medium">
                  <Folder className="h-3.5 w-3.5" />
                  List
                </span>
                <select
                  value={listId}
                  onChange={(e) => setListId(e.target.value)}
                  className="bg-transparent font-medium text-neutral-800 focus:outline-none dark:text-neutral-200 truncate max-w-[90px]"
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
                className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-medium transition-colors ${
                  inMyDay
                    ? "border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300 font-semibold"
                    : "border-neutral-200 text-neutral-600 dark:border-neutral-800 dark:text-neutral-400"
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>My Day</span>
              </button>

              <button
                type="button"
                onClick={() => setIsImportant(!isImportant)}
                className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-medium transition-colors ${
                  isImportant
                    ? "border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300 font-semibold"
                    : "border-neutral-200 text-neutral-600 dark:border-neutral-800 dark:text-neutral-400"
                }`}
              >
                <Star className="h-3.5 w-3.5" />
                <span>Important</span>
              </button>
            </div>

            {/* Reminder selector with honest disclaimer */}
            <div className="rounded-xl border border-neutral-100 bg-neutral-50/50 p-2.5 dark:border-neutral-800 dark:bg-neutral-900/40 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-neutral-500 font-medium">Reminder</span>
                <select
                  value={reminder}
                  onChange={(e) => setReminder(e.target.value as ReminderTiming)}
                  className="bg-transparent text-neutral-800 dark:text-neutral-200 focus:outline-none"
                >
                  <option value="none">None</option>
                  <option value="15m">15m before</option>
                  <option value="30m">30m before</option>
                  <option value="1h">1h before</option>
                  <option value="1d">1d before</option>
                </select>
              </div>
              {reminder !== "none" && (
                <p className="mt-1 text-[10px] text-neutral-400 dark:text-neutral-500 italic">
                  * Reminder stored locally for demo only; notifications not dispatched.
                </p>
              )}
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="rounded-xl px-4 py-2.5 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-neutral-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200 shadow-sm transition-all press-scale"
              >
                <span>Add Task</span>
                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
