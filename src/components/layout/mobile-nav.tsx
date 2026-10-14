"use client";

import React from "react";
import { motion } from "framer-motion";
import { usePlanoraStore } from "@/store/use-planora-store";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { 
  Sun, 
  Inbox, 
  Calendar, 
  Star, 
  Settings 
} from "lucide-react";

export const MobileNav: React.FC = () => {
  const { 
    setActiveView, 
    tasks, 
    setSettingsModalOpen 
  } = usePlanoraStore();

  const pathname = usePathname();
  const router = useRouter();

  const todayStr = new Date().toISOString().split("T")[0];
  const todayCount = tasks.filter((t) => (t.inMyDay || t.dueDate === todayStr) && !t.completed).length;
  const inboxCount = tasks.filter((t) => t.listId === "inbox" && !t.completed).length;
  const importantCount = tasks.filter((t) => (t.isImportant || t.priority === "urgent") && !t.completed).length;

  const navItems = [
    { 
      id: "my-day", 
      href: "/my-day",
      label: "Today", 
      icon: Sun,
      count: todayCount,
    },
    { 
      id: "inbox", 
      href: "/tasks/inbox",
      label: "Tasks", 
      icon: Inbox,
      count: inboxCount,
    },
    { 
      id: "calendar", 
      href: "/calendar",
      label: "Calendar", 
      icon: Calendar,
    },
    { 
      id: "important", 
      href: "/tasks/important",
      label: "Important", 
      icon: Star,
      count: importantCount,
    },
    { 
      id: "settings", 
      href: "/settings",
      label: "Settings", 
      icon: Settings,
    },
  ];

  return (
    <nav 
      aria-label="Mobile Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-neutral-200/80 bg-white/95 px-2 backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-950/95 lg:hidden pb-safe pt-1.5 shadow-[0_-4px_20px_rgba(0,0,0,0.03)]"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = 
          item.id === "my-day"
            ? pathname === "/my-day" || pathname === "/"
            : item.id === "tasks"
            ? pathname.startsWith("/tasks") && pathname !== "/tasks/important"
            : pathname === item.href;

        const handleClick = (e: React.MouseEvent) => {
          if (item.id === "settings") {
            e.preventDefault();
            setSettingsModalOpen(true);
            router.push("/settings");
          } else {
            setActiveView(item.id === "my-day" ? "my-day" : item.id === "tasks" ? "inbox" : item.id);
          }
        };

        return (
          <Link
            key={item.id}
            href={item.href}
            onClick={handleClick}
            className="group relative flex flex-1 flex-col items-center justify-center py-1 touch-target press-scale"
          >
            {isActive && (
              <motion.div
                layoutId="mobileActiveTabIndicator"
                className="absolute inset-x-2 -inset-y-0.5 rounded-2xl bg-neutral-100 dark:bg-neutral-900 -z-10"
                transition={{ type: "spring", stiffness: 450, damping: 35 }}
              />
            )}

            <div className="relative">
              <Icon 
                className={`h-5 w-5 transition-transform duration-150 ${
                  isActive 
                    ? "scale-105 text-neutral-950 stroke-[2.2] dark:text-neutral-50" 
                    : "text-neutral-400 group-hover:text-neutral-600 dark:text-neutral-500 dark:group-hover:text-neutral-300"
                }`} 
              />

              {item.count !== undefined && item.count > 0 && (
                <span className="absolute -top-1 -right-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-neutral-900 px-1 text-[9px] font-bold text-white dark:bg-neutral-100 dark:text-neutral-900 tabular-numbers">
                  {item.count > 99 ? "99+" : item.count}
                </span>
              )}
            </div>

            <span 
              className={`mt-1 text-[11px] font-medium tracking-tight transition-colors ${
                isActive 
                  ? "font-bold text-neutral-950 dark:text-neutral-50" 
                  : "text-neutral-400 dark:text-neutral-500"
              }`}
            >
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
};
