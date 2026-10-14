"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { TaskItem } from "./task-item";
import { TaskComposer } from "./task-composer";
import { PriorityLevel, TaskSortOption, TaskFilterDateOption } from "@/domain/types";
import { getTodayDateString } from "@/lib/date-utils";
import { 
  sortTasks, 
  filterTasks, 
  groupTasksUpcoming 
} from "@/domain/task-selectors";
import { 
  Inbox, 
  CalendarDays, 
  Star, 
  CheckCircle2, 
  Folder, 
  Layers,
  Search,
  Filter,
  ArrowUpDown,
  X,
  Trash2,
  Edit2,
  ChevronDown,
  ChevronRight,
  AlertCircle
} from "lucide-react";
import { useRouter } from "next/navigation";

interface TaskListViewProps {
  viewId: string;
}

export const TaskListView: React.FC<TaskListViewProps> = ({ viewId }) => {
  const { 
    tasks, 
    customLists, 
    updateCustomList, 
    deleteCustomList, 
    searchQuery, 
    setSearchQuery,
    taskSortBy,
    setTaskSortBy,
    taskFilterPriority,
    setTaskFilterPriority,
    taskFilterDate,
    setTaskFilterDate,
    taskFilterListId,
    setTaskFilterListId,
    clearAllFilters
  } = usePlanoraStore();

  const router = useRouter();
  const [showFiltersBar, setShowFiltersBar] = useState(false);
  const [isEditingListName, setIsEditingListName] = useState(false);
  const [editedListName, setEditedListName] = useState("");
  const [isConfirmingDeleteList, setIsConfirmingDeleteList] = useState(false);
  const [showCompletedSection, setShowCompletedSection] = useState(false);

  const todayStr = getTodayDateString();
  const customList = customLists.find((l) => l.id === viewId);

  // View titles & descriptions
  let title = "Tasks";
  let description = "All tasks across your workspace";
  let IconComponent = Layers;

  if (viewId === "inbox") {
    title = "Inbox";
    description = "Capture everything quickly, triage whenever ready";
    IconComponent = Inbox;
  } else if (viewId === "all") {
    title = "All Tasks";
    description = "Complete task overview across every list, including undated items";
    IconComponent = Layers;
  } else if (viewId === "upcoming") {
    title = "Upcoming";
    description = "Chronological roadmap of future deliverables and deadlines";
    IconComponent = CalendarDays;
  } else if (viewId === "important") {
    title = "Important";
    description = "High and urgent priority tasks demanding focused attention";
    IconComponent = Star;
  } else if (viewId === "completed") {
    title = "Completed";
    description = "Accomplished deliverables and archive with one-click restore";
    IconComponent = CheckCircle2;
  } else if (customList) {
    title = customList.name;
    description = `Organized project deliverables for ${customList.name}`;
    IconComponent = Folder;
  }

  // 1. Filter base set by view type
  const baseTasksForView = tasks.filter((task) => {
    if (viewId === "inbox") {
      return task.listId === "inbox";
    }
    if (viewId === "upcoming") {
      // Prompt 3: Upcoming grouped chronologically
      return !task.completed;
    }
    if (viewId === "important") {
      return (task.isImportant || task.priority === "urgent" || task.priority === "high") && !task.completed;
    }
    if (viewId === "completed") {
      return task.completed;
    }
    if (customList) {
      return task.listId === customList.id;
    }
    // viewId === "all"
    return true;
  });

  // 2. Apply multi-factor filter
  const filteredTasks = filterTasks(baseTasksForView, {
    searchQuery,
    listId: viewId === "all" ? taskFilterListId : undefined,
    priority: taskFilterPriority,
    dateFilter: taskFilterDate,
    showCompleted: viewId === "completed" ? true : undefined,
  });

  // 3. Apply sorting
  const sortedTasks = sortTasks(filteredTasks, taskSortBy);

  // Separate active and completed
  const activeTasks = sortedTasks.filter((t) => !t.completed);
  const completedTasks = sortedTasks.filter((t) => t.completed);

  // Check if any filters are active
  const hasActiveFilters = 
    searchQuery.trim().length > 0 ||
    taskFilterPriority !== "all" ||
    taskFilterDate !== "all" ||
    taskFilterListId !== "all" ||
    taskSortBy !== "recommended";

  // List Management handlers
  const handleSaveListName = () => {
    if (customList && editedListName.trim()) {
      updateCustomList(customList.id, { name: editedListName.trim() });
    }
    setIsEditingListName(false);
  };

  const handleDeleteList = () => {
    if (!customList) return;
    deleteCustomList(customList.id);
    setIsConfirmingDeleteList(false);
    router.push("/tasks/inbox");
  };

  const listColors = ["#3B82F6", "#8B5CF6", "#10B981", "#F59E0B", "#EF4444", "#EC4899", "#6366F1"];

  // Upcoming chronological groups
  const upcomingGroups = viewId === "upcoming" ? groupTasksUpcoming(sortedTasks) : [];

  return (
    <div className="mx-auto max-w-4xl px-3 py-4 sm:px-6 sm:py-6 space-y-4 sm:space-y-6">
      {/* Header Bar */}
      <div className="border-b border-neutral-200/80 pb-3.5 sm:pb-5 dark:border-neutral-800">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              <IconComponent className="h-4 w-4 shrink-0" />
              <span>{title}</span>
            </div>

            {/* Editable title for Custom Lists */}
            {customList && isEditingListName ? (
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="text"
                  value={editedListName}
                  onChange={(e) => setEditedListName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveListName();
                    if (e.key === "Escape") setIsEditingListName(false);
                  }}
                  autoFocus
                  className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-xl font-bold dark:border-neutral-700 dark:bg-neutral-800 dark:text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveListName}
                  className="rounded-lg bg-neutral-900 px-3 py-1 text-xs font-semibold text-white dark:bg-neutral-100 dark:text-neutral-900"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingListName(false)}
                  className="text-xs text-neutral-400 hover:text-neutral-600"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 mt-1">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 truncate">
                  {title}
                </h1>
                {customList && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditedListName(customList.name);
                      setIsEditingListName(true);
                    }}
                    className="p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                    title="Rename list"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
              {description}
            </p>

            {/* Custom List Color Picker & Delete Button */}
            {customList && (
              <div className="mt-3 flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-neutral-400">Color:</span>
                  {listColors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => updateCustomList(customList.id, { color: c })}
                      className={`h-3.5 w-3.5 rounded-full transition-transform ${
                        customList.color === c ? "scale-125 ring-2 ring-neutral-400 dark:ring-neutral-500" : ""
                      }`}
                      style={{ backgroundColor: c }}
                      title={`Change color to ${c}`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setIsConfirmingDeleteList(true)}
                  className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Delete List</span>
                </button>
              </div>
            )}
          </div>

          {/* Quick Filter & Sort Controls */}
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setShowFiltersBar(!showFiltersBar)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                showFiltersBar || hasActiveFilters
                  ? "border-emerald-600 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 font-semibold"
                  : "border-neutral-200 text-neutral-600 hover:bg-neutral-50 dark:border-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-800"
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              <span>Filters</span>
              {hasActiveFilters && (
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
              )}
            </button>

            {/* Sort Selector */}
            <div className="flex items-center gap-1 rounded-xl border border-neutral-200/90 bg-white px-2 py-1 dark:border-neutral-800 dark:bg-neutral-900">
              <ArrowUpDown className="h-3.5 w-3.5 text-neutral-400" />
              <select
                value={taskSortBy}
                onChange={(e) => setTaskSortBy(e.target.value as TaskSortOption)}
                aria-label="Sort tasks"
                className="bg-transparent text-xs font-medium text-neutral-700 focus:outline-none dark:text-neutral-300"
              >
                <option value="recommended">Recommended Sort</option>
                <option value="dueDate">Due Date</option>
                <option value="priority">Priority</option>
                <option value="title">Title (A-Z)</option>
                <option value="createdAt">Date Created</option>
              </select>
            </div>
          </div>
        </div>

        {/* Combinable Filters Expanded Bar */}
        <AnimatePresence>
          {showFiltersBar && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="mt-3 overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50/70 p-3.5 dark:border-neutral-800 dark:bg-neutral-900/60"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                {/* Search Bar */}
                <div className="sm:col-span-1">
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Search</label>
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-neutral-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Title or notes..."
                      className="w-full rounded-lg border border-neutral-200 bg-white pl-8 pr-2 py-1 text-xs text-neutral-800 placeholder:text-neutral-400 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                    />
                  </div>
                </div>

                {/* Priority Filter */}
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Priority</label>
                  <select
                    value={taskFilterPriority}
                    onChange={(e) => setTaskFilterPriority(e.target.value as PriorityLevel | "all")}
                    className="w-full rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                  >
                    <option value="all">All Priorities</option>
                    <option value="urgent">🔴 Urgent</option>
                    <option value="high">🟠 High</option>
                    <option value="medium">🔵 Medium</option>
                    <option value="low">🟢 Low</option>
                  </select>
                </div>

                {/* Date Status Filter */}
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Date Horizon</label>
                  <select
                    value={taskFilterDate}
                    onChange={(e) => setTaskFilterDate(e.target.value as TaskFilterDateOption)}
                    className="w-full rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                  >
                    <option value="all">All Horizons</option>
                    <option value="overdue">⚠️ Overdue</option>
                    <option value="today">☀️ Today</option>
                    <option value="upcoming">🗓️ Upcoming</option>
                    <option value="undated">📝 No Date (Undated)</option>
                  </select>
                </div>

                {/* List Filter (for All Tasks view) */}
                {viewId === "all" && (
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-500 mb-1">List</label>
                    <select
                      value={taskFilterListId}
                      onChange={(e) => setTaskFilterListId(e.target.value)}
                      className="w-full rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-800 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                    >
                      <option value="all">All Lists</option>
                      <option value="inbox">📥 Inbox</option>
                      {customLists.map((l) => (
                        <option key={l.id} value={l.id}>
                          📁 {l.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Clear All Filters Button */}
              {hasActiveFilters && (
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Clear all filters</span>
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Confirmation Dialog for Deleting List */}
      <AnimatePresence>
        {isConfirmingDeleteList && customList && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 dark:border-rose-900/60 dark:bg-rose-950/30">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-rose-900 dark:text-rose-200">
                  Delete &ldquo;{customList.name}&rdquo;?
                </h3>
                <p className="text-xs text-rose-800/80 dark:text-rose-300/80 leading-relaxed">
                  All tasks in this list will be safely moved to your <strong>Inbox</strong>. No tasks will ever be silently discarded.
                </p>
                <div className="mt-3 flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleDeleteList}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-rose-700 dark:bg-rose-500"
                  >
                    Confirm & Move Tasks
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsConfirmingDeleteList(false)}
                    className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Fast Inline Task Composer (not shown in Completed archive) */}
      {viewId !== "completed" && (
        <div>
          <TaskComposer
            defaultListId={customList ? customList.id : "inbox"}
            defaultDate={viewId === "upcoming" ? todayStr : undefined}
            placeholder={`Add a task to ${title}... (Press Enter to save)`}
          />
        </div>
      )}

      {/* Main Task List Content */}
      <div className="space-y-4">
        {/* If Upcoming View: Render Chronological Groups */}
        {viewId === "upcoming" ? (
          <div className="space-y-6">
            {upcomingGroups.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 py-12 text-center dark:border-neutral-800">
                <CalendarDays className="h-8 w-8 text-neutral-400 mb-2" />
                <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                  No upcoming tasks scheduled
                </h3>
                <p className="text-xs text-neutral-500 mt-1 max-w-sm">
                  Schedule deadlines, time blocks, or future tasks using the composer above.
                </p>
              </div>
            ) : (
              upcomingGroups.map((group) => (
                <div key={group.id} className="space-y-2.5">
                  <div className="flex items-baseline justify-between border-b border-neutral-100 pb-1.5 dark:border-neutral-800">
                    <div className="flex items-baseline gap-2">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                        {group.title}
                      </h2>
                      {group.subtitle && (
                        <span className="text-[11px] text-neutral-400">
                          ({group.subtitle})
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-semibold text-neutral-400 tabular-numbers">
                      {group.tasks.length}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {group.tasks.map((task) => (
                      <TaskItem key={task.id} task={task} showCategory />
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          /* Standard View: Active Tasks + Optional Completed Section */
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                {viewId === "completed" ? "Accomplished Deliverables" : "Active Tasks"} ({activeTasks.length})
              </h2>
            </div>

            {/* Empty State */}
            {activeTasks.length === 0 && (viewId === "completed" ? completedTasks.length === 0 : true) ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 py-12 text-center dark:border-neutral-800">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400 dark:bg-neutral-800 dark:text-neutral-500 mb-3">
                  <IconComponent className="h-6 w-6" />
                </div>
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  {hasActiveFilters ? "No matching tasks" : "No tasks found"}
                </h3>
                <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 max-w-sm">
                  {hasActiveFilters
                    ? "Try adjusting or clearing your search filters to find what you're looking for."
                    : viewId === "completed"
                    ? "Complete active tasks to see your accomplished deliverables recorded here."
                    : `Your ${title.toLowerCase()} list is currently clear.`}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="mt-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    Reset all filters
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {(viewId === "completed" ? completedTasks : activeTasks).map((task) => (
                  <TaskItem key={task.id} task={task} showCategory={viewId === "all" || viewId === "important" || viewId === "completed"} />
                ))}
              </div>
            )}

            {/* Collapsible Completed Section in Active Views */}
            {viewId !== "completed" && completedTasks.length > 0 && (
              <div className="pt-4">
                <button
                  type="button"
                  onClick={() => setShowCompletedSection(!showCompletedSection)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 mb-2"
                >
                  {showCompletedSection ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                  <span>Completed ({completedTasks.length})</span>
                </button>

                {showCompletedSection && (
                  <div className="space-y-2 pl-2 border-l border-neutral-200 dark:border-neutral-800">
                    {completedTasks.map((task) => (
                      <TaskItem key={task.id} task={task} showCategory={viewId === "all"} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
