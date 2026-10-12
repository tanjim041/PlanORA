"use client";

import React from "react";
import { usePlanoraStore } from "@/store/use-planora-store";
import { 
  Sun, 
  Inbox, 
  Calendar, 
  Columns2, 
  Plus 
} from "lucide-react";

export const MobileNav: React.FC = () => {
  const { activeView, setActiveView, setCreateModalOpen } = usePlanoraStore();

  const navItems = [
    { id: "my-day", label: "My Day", icon: Sun },
    { id: "inbox", label: "Inbox", icon: Inbox },
    { id: "calendar-month", label: "Calendar", icon: Calendar },
    { id: "split", label: "Split", icon: Columns2 },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 flex h-16 items-center justify-around border-t border-neutral-200/80 bg-white/95 px-2 backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-950/95 lg:hidden pb-safe">
      {navItems.slice(0, 2).map((item) => {
        const Icon = item.icon;
        const isActive = activeView === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveView(item.id)}
            className={`flex flex-col items-center justify-center p-2 text-[10px] font-medium transition-colors ${
              isActive
                ? "text-neutral-900 font-bold dark:text-neutral-50"
                : "text-neutral-500 dark:text-neutral-400"
            }`}
          >
            <Icon className="h-5 w-5" />
            <span className="mt-1">{item.label}</span>
          </button>
        );
      })}

      {/* Center Floating Quick Add Action */}
      <button
        type="button"
        onClick={() => setCreateModalOpen(true)}
        className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-neutral-900 text-white shadow-lg dark:bg-neutral-100 dark:text-neutral-900 press-scale"
        aria-label="Create task"
      >
        <Plus className="h-6 w-6 stroke-[2.5]" />
      </button>

      {navItems.slice(2).map((item) => {
        const Icon = item.icon;
        const isActive = activeView === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveView(item.id)}
            className={`flex flex-col items-center justify-center p-2 text-[10px] font-medium transition-colors ${
              isActive
                ? "text-neutral-900 font-bold dark:text-neutral-50"
                : "text-neutral-500 dark:text-neutral-400"
            }`}
          >
            <Icon className="h-5 w-5" />
            <span className="mt-1">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
