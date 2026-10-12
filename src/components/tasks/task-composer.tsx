"use client";

import React, { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { PriorityLevel, ReminderTiming } from "@/types/task";
import { getTodayDateString } from "@/lib/date-utils";
import { format, addDays } from "date-fns";
import { 
  Plus, 
  Calendar as CalendarIcon, 
  Clock, 
  Flame, 
  Sun, 
  Bell, 
  ChevronDown, 
  X,
  Check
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
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<PriorityLevel>(preferences.defaultPriority || "medium");
  const [dueDate, setDueDate] = useState<string>(defaultDate || "");
  const [dueTime, setDueTime] = useState<string>("");
  const [endTime, setEndTime] = useState<string>("");
  const [inMyDay, setInMyDay] = useState<boolean>(defaultInMyDay);
  const [listId, setListId] = useState<string>(defaultListId);
  const [reminder, setReminder] = useState<ReminderTiming>("none");

  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!title.trim()) return;

    addTask({
      title: title.trim(),
      description: description.trim() || undefined,
      completed: false,
      priority,
      listId,
      dueDate: dueDate || (inMyDay ? getTodayDateString() : undefined),
      dueTime: dueTime || undefined,
      endTime: endTime || undefined,
      isImportant: priority === "urgent",
      inMyDay: inMyDay || (dueDate === getTodayDateString()),
      subtasks: [],
      reminder,
      repeat: "none",
      syncedWithGoogle: preferences.autoSyncGoogle,
    });

    // Reset input fields
    setTitle("");
    setDescription("");
    setDueTime("");
    setEndTime("");
    if (!defaultInMyDay) setInMyDay(false);
    if (!defaultDate) setDueDate("");
    setIsExpanded(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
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
      setDueDate(format(today, "yyyy-MM-dd"));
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
            onChange={(e) => setTitle(e.target.value)}
            onFocus={() => setIsExpanded(true)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="flex-1 bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none dark:text-neutral-100 dark:placeholder:text-neutral-500 font-medium"
          />

          {title.trim() && (
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white transition-all hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200 press-scale"
            >
              <span>Add</span>
              <Check className="h-3 w-3 stroke-[2.5]" />
            </button>
          )}
        </div>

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
                  <div className="relative flex items-center">
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="rounded-lg border border-neutral-200 bg-transparent px-2 py-0.5 text-xs text-neutral-600 focus:outline-none dark:border-neutral-700 dark:text-neutral-400"
                    />
                  </div>
                </div>

                {/* Time Slot Picker */}
                <div className="flex items-center gap-1 rounded-lg border border-neutral-200 px-2 py-0.5 dark:border-neutral-700">
                  <Clock className="h-3 w-3 text-neutral-400" />
                  <input
                    type="time"
                    value={dueTime}
                    onChange={(e) => setDueTime(e.target.value)}
                    className="bg-transparent text-xs text-neutral-700 focus:outline-none dark:text-neutral-300"
                  />
                </div>

                {/* Priority Selector */}
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                  className="rounded-lg border border-neutral-200 bg-transparent px-2 py-1 text-xs font-medium text-neutral-700 focus:outline-none dark:border-neutral-700 dark:text-neutral-300"
                >
                  <option value="urgent" className="dark:bg-neutral-900">🔴 Urgent</option>
                  <option value="high" className="dark:bg-neutral-900">🟠 High</option>
                  <option value="medium" className="dark:bg-neutral-900">🔵 Medium</option>
                  <option value="low" className="dark:bg-neutral-900">🟢 Low</option>
                </select>

                {/* Custom List Selector */}
                <select
                  value={listId}
                  onChange={(e) => setListId(e.target.value)}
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
            </motion.div>
          )}
        </AnimatePresence>
      </form>
    </div>
  );
};
