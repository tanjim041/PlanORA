"use client";

import React, { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { PriorityLevel, ReminderTiming, Subtask, RepeatOption } from "@/domain/types";
import { getTodayDateString } from "@/lib/date-utils";
import { format, addDays } from "date-fns";
import { RecurrenceEngine } from "@/services/recurrence/recurrence-engine";
import { 
  Plus, 
  Clock, 
  Sun, 
  Check, 
  X,
  AlertCircle,
  ListTodo
} from "lucide-react";

interface TaskComposerProps {
  defaultInMyDay?: boolean;
  defaultDate?: string;
  defaultListId?: string;
  placeholder?: string;
}

export const TaskComposer: React.FC<TaskComposerProps> = ({
  defaultInMyDay = false,
  defaultDate,
  defaultListId = "inbox",
  placeholder = "Add a task... (Press Enter to save, or configure options)",
}) => {
  const { addTask, customLists, preferences } = usePlanoraStore();

  const [isExpanded, setIsExpanded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<PriorityLevel>(preferences.defaultPriority || "medium");
  const [dueDate, setDueDate] = useState<string>(defaultDate || "");
  const [dueTime, setDueTime] = useState<string>("");
  const [startDate] = useState<string>("");
  const [startTime, setStartTime] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [endTime, setEndTime] = useState<string>("");
  const [isAllDay, setIsAllDay] = useState<boolean>(false);
  const [crossesMidnight, setCrossesMidnight] = useState<boolean>(false);
  const [inMyDay, setInMyDay] = useState<boolean>(defaultInMyDay);
  const [listId, setListId] = useState<string>(defaultListId);
  const [reminder, setReminder] = useState<ReminderTiming>("none");
  const [repeat, setRepeat] = useState<RepeatOption>("none");
  const [validationError, setValidationError] = useState<string | null>(null);

  // Subtasks in composer
  const [subtasks, setSubtasks] = useState<{ id: string; title: string }[]>([]);
  const [newSubtaskInput, setNewSubtaskInput] = useState("");

  const inputRef = useRef<HTMLInputElement>(null);

  const handleAddSubtask = () => {
    if (!newSubtaskInput.trim()) return;
    setSubtasks((prev) => [
      ...prev,
      { id: `st-draft-${Date.now()}-${prev.length}`, title: newSubtaskInput.trim() },
    ]);
    setNewSubtaskInput("");
  };

  const handleRemoveSubtask = (id: string) => {
    setSubtasks((prev) => prev.filter((st) => st.id !== id));
  };

  const validate = (): boolean => {
    setValidationError(null);
    if (!title.trim()) {
      setValidationError("Task title cannot be empty");
      return false;
    }
    if (startDate && endDate && endDate < startDate) {
      setValidationError("End date cannot precede start date");
      return false;
    }
    if (startTime && endTime && !crossesMidnight) {
      const sameDay = (!startDate && !endDate) || (startDate === endDate);
      if (sameDay && endTime < startTime) {
        setValidationError("End time cannot precede start time unless marked as crossing midnight");
        return false;
      }
    }
    return true;
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSubmitting) return;

    if (!validate()) return;

    setIsSubmitting(true);

    try {
      const finalSubtasks: Subtask[] = subtasks.map((st, index) => ({
        id: `st-${Date.now()}-${index}-${Math.random().toString(36).substring(2, 5)}`,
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
        dueDate: dueDate || (inMyDay ? getTodayDateString() : undefined),
        dueTime: isAllDay ? undefined : dueTime || undefined,
        startDate: startDate || undefined,
        startTime: isAllDay ? undefined : startTime || undefined,
        endDate: endDate || undefined,
        endTime: isAllDay ? undefined : endTime || undefined,
        crossesMidnight,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        isImportant: priority === "urgent" || priority === "high",
        inMyDay: inMyDay || (dueDate === getTodayDateString()),
        subtasks: finalSubtasks,
        reminder,
        reminderOffset: reminder !== "none" ? (reminder === "1d" ? 1440 : reminder === "1h" ? 60 : reminder === "30m" ? 30 : reminder === "15m" ? 15 : 0) : undefined,
        reminderChannel: "both",
        repeat,
        isRecurring: repeat !== "none",
        recurrenceRule: RecurrenceEngine.inferRuleFromRepeat(repeat),
        syncedWithGoogle: false,
      });

      // Reset input fields
      setTitle("");
      setDescription("");
      setDueTime("");
      setStartTime("");
      setEndDate("");
      setEndTime("");
      setIsAllDay(false);
      setCrossesMidnight(false);
      setRepeat("none");
      setReminder("none");
      setSubtasks([]);
      setNewSubtaskInput("");
      setValidationError(null);
      if (!defaultInMyDay) setInMyDay(false);
      if (!defaultDate) setDueDate("");
      setIsExpanded(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // IME composition check to prevent premature trigger on Asian input methods
    if (e.nativeEvent.isComposing) return;

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    } else if (e.key === "Escape") {
      setIsExpanded(false);
    }
  };

  const setDateShortcut = (type: "today" | "tomorrow" | "none") => {
    const today = new Date();
    if (type === "today") {
      const t = format(today, "yyyy-MM-dd");
      setDueDate(t);
      setInMyDay(true);
    } else if (type === "tomorrow") {
      setDueDate(format(addDays(today, 1), "yyyy-MM-dd"));
    } else {
      setDueDate("");
    }
  };

  return (
    <div className="relative rounded-2xl border border-neutral-200/90 bg-white shadow-sm transition-all dark:border-neutral-800 dark:bg-neutral-900/90">
      <form onSubmit={handleSubmit} className="p-3">
        {/* Main Title Input Field */}
        <div className="flex items-center gap-3">
          <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-dashed border-neutral-300 text-neutral-400 dark:border-neutral-700 dark:text-neutral-500">
            <Plus className="h-3.5 w-3.5" />
          </div>

          <input
            ref={inputRef}
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (validationError) setValidationError(null);
            }}
            onFocus={() => setIsExpanded(true)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={isSubmitting}
            className="flex-1 bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none dark:text-neutral-100 dark:placeholder:text-neutral-500 font-medium"
          />

          {title.trim() && (
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white transition-all hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200 disabled:opacity-50 press-scale"
            >
              <span>{isSubmitting ? "Adding..." : "Add"}</span>
              <Check className="h-3 w-3 stroke-[2.5]" />
            </button>
          )}
        </div>

        {/* Validation Error Message */}
        {validationError && (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Progressive Disclosure Section */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="overflow-hidden"
            >
              {/* Optional Description */}
              <div className="mt-2.5 pl-8 pr-1">
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Add notes, context, or links (optional)..."
                  className="w-full bg-transparent text-xs text-neutral-600 placeholder:text-neutral-400 focus:outline-none dark:text-neutral-300 dark:placeholder:text-neutral-500"
                />
              </div>

              {/* Subtasks Composer */}
              <div className="mt-2 pl-8 pr-1">
                {subtasks.length > 0 && (
                  <div className="mb-2 space-y-1">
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
                    placeholder="Add a subtask (press Enter)..."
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

              {/* Quick Configuration Chips Bar */}
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3 text-xs dark:border-neutral-800/80">
                {/* Date Shortcuts */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDateShortcut("today")}
                    className={`rounded-lg border px-2 py-1 font-medium transition-colors ${
                      dueDate === getTodayDateString()
                        ? "border-emerald-600 bg-emerald-50 text-emerald-700 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-300"
                        : "border-neutral-200 text-neutral-600 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-400 dark:hover:bg-neutral-800"
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setDateShortcut("tomorrow")}
                    className={`rounded-lg border px-2 py-1 font-medium transition-colors ${
                      dueDate === format(addDays(new Date(), 1), "yyyy-MM-dd")
                        ? "border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300"
                        : "border-neutral-200 text-neutral-600 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-400 dark:hover:bg-neutral-800"
                    }`}
                  >
                    Tomorrow
                  </button>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    aria-label="Due Date"
                    className="rounded-lg border border-neutral-200 bg-transparent px-2 py-0.5 text-xs text-neutral-600 focus:outline-none dark:border-neutral-700 dark:text-neutral-400"
                  />
                </div>

                {/* All-Day Toggle */}
                <button
                  type="button"
                  onClick={() => setIsAllDay(!isAllDay)}
                  className={`rounded-lg border px-2 py-1 font-medium transition-colors ${
                    isAllDay
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/40 dark:text-indigo-300"
                      : "border-neutral-200 text-neutral-600 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-400 dark:hover:bg-neutral-800"
                  }`}
                >
                  All-day
                </button>

                {/* Time Picker (if not all day) */}
                {!isAllDay && (
                  <div className="flex items-center gap-1 rounded-lg border border-neutral-200 px-2 py-0.5 dark:border-neutral-700">
                    <Clock className="h-3 w-3 text-neutral-400" />
                    <input
                      type="time"
                      value={dueTime}
                      onChange={(e) => setDueTime(e.target.value)}
                      aria-label="Due Time"
                      className="bg-transparent text-xs text-neutral-700 focus:outline-none dark:text-neutral-300"
                    />
                  </div>
                )}

                {/* Priority Selector with explicit labels alongside colors */}
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                  aria-label="Priority"
                  className="rounded-lg border border-neutral-200 bg-transparent px-2 py-1 text-xs font-medium text-neutral-700 focus:outline-none dark:border-neutral-700 dark:text-neutral-300"
                >
                  <option value="urgent" className="dark:bg-neutral-900">🔴 Urgent Priority</option>
                  <option value="high" className="dark:bg-neutral-900">🟠 High Priority</option>
                  <option value="medium" className="dark:bg-neutral-900">🔵 Medium Priority</option>
                  <option value="low" className="dark:bg-neutral-900">🟢 Low Priority</option>
                </select>

                {/* Custom List Selector */}
                <select
                  value={listId}
                  onChange={(e) => setListId(e.target.value)}
                  aria-label="List"
                  className="rounded-lg border border-neutral-200 bg-transparent px-2 py-1 text-xs font-medium text-neutral-700 focus:outline-none dark:border-neutral-700 dark:text-neutral-300"
                >
                  <option value="inbox" className="dark:bg-neutral-900">📥 Inbox</option>
                  {customLists.map((l) => (
                    <option key={l.id} value={l.id} className="dark:bg-neutral-900">
                      📁 {l.name}
                    </option>
                  ))}
                </select>

                {/* My Day Toggle */}
                <button
                  type="button"
                  onClick={() => setInMyDay(!inMyDay)}
                  className={`flex items-center gap-1 rounded-lg border px-2 py-1 font-medium transition-colors ${
                    inMyDay
                      ? "border-amber-500 bg-amber-50 text-amber-700 dark:border-amber-600 dark:bg-amber-950/40 dark:text-amber-300"
                      : "border-neutral-200 text-neutral-600 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-400 dark:hover:bg-neutral-800"
                  }`}
                >
                  <Sun className="h-3 w-3" />
                  <span>My Day</span>
                </button>

                {/* Repeat Selector (Prompt 10) */}
                <div className="flex items-center gap-1">
                  <select
                    value={repeat}
                    onChange={(e) => setRepeat(e.target.value as RepeatOption)}
                    aria-label="Repeat"
                    className="rounded-lg border border-neutral-200 bg-transparent px-2 py-1 text-xs text-neutral-600 focus:outline-none dark:border-neutral-700 dark:text-neutral-400"
                  >
                    <option value="none" className="dark:bg-neutral-900">Does not repeat</option>
                    <option value="daily" className="dark:bg-neutral-900">Daily</option>
                    <option value="weekdays" className="dark:bg-neutral-900">Weekdays (M–F)</option>
                    <option value="weekly" className="dark:bg-neutral-900">Weekly</option>
                    <option value="monthly" className="dark:bg-neutral-900">Monthly</option>
                    <option value="yearly" className="dark:bg-neutral-900">Yearly</option>
                  </select>
                </div>

                {/* Reminder selector */}
                <div className="flex items-center gap-1">
                  <select
                    value={reminder}
                    onChange={(e) => setReminder(e.target.value as ReminderTiming)}
                    aria-label="Reminder"
                    className="rounded-lg border border-neutral-200 bg-transparent px-2 py-1 text-xs text-neutral-600 focus:outline-none dark:border-neutral-700 dark:text-neutral-400"
                  >
                    <option value="none" className="dark:bg-neutral-900">No reminder</option>
                    <option value="at-time" className="dark:bg-neutral-900">At time</option>
                    <option value="15m" className="dark:bg-neutral-900">15m before</option>
                    <option value="30m" className="dark:bg-neutral-900">30m before</option>
                    <option value="1h" className="dark:bg-neutral-900">1h before</option>
                    <option value="1d" className="dark:bg-neutral-900">1d before (24h default)</option>
                  </select>
                </div>

                {/* Collapse Button */}
                <div className="ml-auto flex items-center">
                  <button
                    type="button"
                    onClick={() => setIsExpanded(false)}
                    className="rounded-lg p-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
                    title="Collapse details"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Reminder feedback */}
              {reminder !== "none" && (
                <div className="mt-2 text-[10px] text-neutral-400 dark:text-neutral-500 italic pl-1">
                  🔔 Reminder will be scheduled for in-app delivery and registered web push devices.
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </form>
    </div>
  );
};
