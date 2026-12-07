"use client";

import React, { useState } from "react";
import { usePlanoraStore } from "@/store/use-planora-store";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { 
  Sun, 
  Inbox, 
  CalendarDays, 
  Star, 
  CheckCircle2, 
  Calendar, 
  Clock, 
  Columns2, 
  Plus, 
  Settings, 
  Moon, 
  Layers,
  Sparkles
} from "lucide-react";

export const Sidebar: React.FC = () => {
  const {
    activeView,
    setActiveView,
    tasks,
    customLists,
    addCustomList,
    setSettingsModalOpen,
    toggleTheme,
    isMobileNavOpen,
    setMobileNavOpen,
    isDemo,
  } = usePlanoraStore();

  const pathname = usePathname();
  const router = useRouter();

  const [isAddingList, setIsAddingList] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [newListColor, setNewListColor] = useState("#3B82F6");

  const todayStr = new Date().toISOString().split("T")[0];

  // Actual mock counts
  const myDayCount = tasks.filter((t) => (t.inMyDay || t.dueDate === todayStr) && !t.completed).length;
  const allCount = tasks.filter((t) => !t.completed).length;
  const inboxCount = tasks.filter((t) => t.listId === "inbox" && !t.completed).length;
  const upcomingCount = tasks.filter((t) => !!t.dueDate && t.dueDate > todayStr && !t.completed).length;
  const importantCount = tasks.filter((t) => (t.isImportant || t.priority === "urgent" || t.priority === "high") && !t.completed).length;
  const completedCount = tasks.filter((t) => t.completed).length;

  const handleCreateList = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    addCustomList(newListName.trim(), newListColor);
    setNewListName("");
    setIsAddingList(false);
  };

  const navItems = [
    { id: "my-day", href: "/my-day", label: "My Day", icon: Sun, count: myDayCount, color: "text-amber-500" },
    { id: "all", href: "/tasks", label: "All Tasks", icon: Layers, count: allCount, color: "text-purple-500" },
    { id: "inbox", href: "/tasks/inbox", label: "Inbox", icon: Inbox, count: inboxCount, color: "text-blue-500" },
    { id: "upcoming", href: "/tasks/upcoming", label: "Upcoming", icon: CalendarDays, count: upcomingCount, color: "text-indigo-500" },
    { id: "important", href: "/tasks/important", label: "Important", icon: Star, count: importantCount, color: "text-rose-500" },
    { id: "completed", href: "/tasks/completed", label: "Completed", icon: CheckCircle2, count: completedCount, color: "text-emerald-500" },
  ];

  const calendarViews = [
    { id: "calendar-month", href: "/calendar?view=month", label: "Month Calendar", icon: Calendar },
    { id: "calendar-week", href: "/calendar?view=week", label: "Week Schedule", icon: Layers },
    { id: "calendar-day", href: "/calendar?view=day", label: "Day Agenda", icon: Clock },
    { id: "split", href: "/calendar?view=split", label: "Split View", icon: Columns2 },
  ];

  const listColors = ["#3B82F6", "#8B5CF6", "#10B981", "#F59E0B", "#EF4444", "#EC4899"];

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-neutral-200/80 bg-white/95 backdrop-blur-md transition-transform duration-200 dark:border-neutral-800 dark:bg-neutral-950/95 lg:static lg:translate-x-0 ${
        isMobileNavOpen ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      {/* Brand Identity */}
      <div className="flex h-16 items-center justify-between border-b border-neutral-200/80 px-5 dark:border-neutral-800">
        <Link 
          href="/my-day"
          className="flex items-center gap-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-xl"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-900 text-white shadow-sm dark:bg-neutral-100 dark:text-neutral-900">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold tracking-tight text-neutral-900 dark:text-neutral-50 font-sans">
                PLANORA
              </span>
              {isDemo ? (
                <span className="rounded-full bg-amber-100 px-1.5 py-0.2 text-[9px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                  DEMO
                </span>
              ) : (
                <span className="rounded-full bg-emerald-100 px-1.5 py-0.2 text-[9px] font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                  CLOUD
                </span>
              )}
            </div>
            <p className="text-[10px] text-neutral-400 font-medium tracking-wide">
              Editorial Kinetic Workspace
            </p>
          </div>
        </Link>
      </div>

      {/* Navigation Scroll Area */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Core Task Views */}
        <div>
          <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            Overview
          </div>
          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (item.id === "my-day" && pathname === "/");
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => {
                    setActiveView(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`group flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-all ${
                    isActive
                      ? "bg-neutral-900 text-white shadow-xs dark:bg-neutral-100 dark:text-neutral-900 font-semibold"
                      : "text-neutral-600 hover:bg-neutral-100/80 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-100"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 transition-colors ${
                        isActive ? "text-current" : item.color
                      }`}
                    />
                    <span>{item.label}</span>
                  </div>
                  {item.count > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] tabular-numbers font-semibold ${
                        isActive
                          ? "bg-white/20 text-white dark:bg-black/20 dark:text-neutral-900"
                          : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400"
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Calendar Modes */}
        <div>
          <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            Scheduling
          </div>
          <nav className="space-y-0.5">
            {calendarViews.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === "/calendar" && activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveView(item.id);
                    setMobileNavOpen(false);
                    router.push("/calendar");
                  }}
                  className={`group flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-all ${
                    isActive
                      ? "bg-neutral-900 text-white shadow-xs dark:bg-neutral-100 dark:text-neutral-900 font-semibold"
                      : "text-neutral-600 hover:bg-neutral-100/80 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-100"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Custom Lists */}
        <div>
          <div className="flex items-center justify-between px-3 pb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
              Lists
            </span>
            <button
              type="button"
              onClick={() => setIsAddingList(!isAddingList)}
              className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
              title="Create new list"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* New List inline input */}
          {isAddingList && (
            <form onSubmit={handleCreateList} className="mt-1 px-2 space-y-2">
              <input
                type="text"
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="List name..."
                autoFocus
                className="w-full rounded-lg border border-neutral-200 bg-transparent px-2.5 py-1 text-xs text-neutral-800 placeholder:text-neutral-400 focus:outline-none dark:border-neutral-700 dark:text-neutral-200"
              />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                  {listColors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewListColor(c)}
                      className={`h-3 w-3 rounded-full transition-transform ${
                        newListColor === c ? "scale-125 ring-1 ring-neutral-400" : ""
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="submit"
                    className="rounded bg-neutral-900 px-2 py-0.5 text-[10px] text-white dark:bg-neutral-100 dark:text-neutral-900"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAddingList(false)}
                    className="text-[10px] text-neutral-400 hover:text-neutral-600"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </form>
          )}

          <nav className="mt-1 space-y-0.5">
            {customLists.map((list) => {
              const isActive = pathname === `/lists/${list.id}`;
              const listCount = tasks.filter((t) => t.listId === list.id && !t.completed).length;
              return (
                <Link
                  key={list.id}
                  href={`/lists/${list.id}`}
                  onClick={() => {
                    setActiveView(list.id);
                    setMobileNavOpen(false);
                  }}
                  className={`group flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-all ${
                    isActive
                      ? "bg-neutral-900 text-white shadow-xs dark:bg-neutral-100 dark:text-neutral-900 font-semibold"
                      : "text-neutral-600 hover:bg-neutral-100/80 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-100"
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: list.color }}
                    />
                    <span className="truncate">{list.name}</span>
                  </div>
                  {listCount > 0 && (
                    <span className="text-[10px] tabular-numbers opacity-60">
                      {listCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Footer Section */}
      <div className="border-t border-neutral-200/80 p-3 space-y-2 dark:border-neutral-800">
        <div className="flex items-center justify-between rounded-xl border border-neutral-200/70 bg-neutral-50/70 px-3 py-2 text-xs dark:border-neutral-800 dark:bg-neutral-900/60">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${isDemo ? "bg-amber-400" : "bg-emerald-400"} opacity-75`} />
              <span className={`relative inline-flex rounded-full h-2 w-2 ${isDemo ? "bg-amber-500" : "bg-emerald-500"}`} />
            </span>
            <span className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">
              {isDemo ? "Local Demo Session" : "Cloud Workspace"}
            </span>
          </div>
          <span className={`text-[10px] font-bold ${isDemo ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`}>
            {isDemo ? "Demo" : "Sync Active"}
          </span>
        </div>

        <div className="flex items-center justify-between gap-1">
          <button
            type="button"
            onClick={() => setSettingsModalOpen(true)}
            className="flex flex-1 items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-100 transition-colors"
          >
            <Settings className="h-4 w-4 text-neutral-400" />
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-xl p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-900 transition-colors"
            title="Toggle theme mode"
          >
            <Moon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
