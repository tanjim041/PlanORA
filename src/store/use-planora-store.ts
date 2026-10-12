import { create } from "zustand";
import { 
  Task, 
  CustomList, 
  NotificationItem, 
  UserPreferences, 
  PriorityLevel, 
  TaskListCategory,
  Subtask
} from "@/types/task";
import { 
  initialTasks, 
  initialCustomLists, 
  initialNotifications, 
  initialPreferences 
} from "@/lib/initial-data";
import { getTodayDateString } from "@/lib/date-utils";

interface PlanoraStore {
  // Auth state (mock)
  isAuthenticated: boolean;
  userEmail: string;
  userName: string;
  userAvatar: string;
  setAuthenticated: (status: boolean) => void;

  // View state
  activeView: TaskListCategory;
  setActiveView: (view: TaskListCategory) => void;
  selectedDate: string; // YYYY-MM-DD
  setSelectedDate: (date: string) => void;
  selectedTaskId: string | null;
  setSelectedTaskId: (id: string | null) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;

  // Modals & Drawers
  isCreateModalOpen: boolean;
  setCreateModalOpen: (open: boolean) => void;
  isSettingsModalOpen: boolean;
  setSettingsModalOpen: (open: boolean) => void;
  isNotificationsOpen: boolean;
  setNotificationsOpen: (open: boolean) => void;
  isCommandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  isMobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;

  // Core Data
  tasks: Task[];
  customLists: CustomList[];
  notifications: NotificationItem[];
  preferences: UserPreferences;

  // Task actions
  addTask: (task: Omit<Task, "id" | "createdAt">) => Task;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  toggleTaskCompleted: (id: string) => void;
  toggleTaskImportant: (id: string) => void;
  toggleTaskMyDay: (id: string) => void;
  rescheduleTask: (id: string, newDate?: string, newTime?: string) => void;
  setPriority: (id: string, priority: PriorityLevel) => void;

  // Subtasks
  addSubtask: (taskId: string, title: string) => void;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  deleteSubtask: (taskId: string, subtaskId: string) => void;

  // Custom Lists
  addCustomList: (name: string, color: string) => void;
  deleteCustomList: (id: string) => void;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Preferences
  updatePreferences: (updates: Partial<UserPreferences>) => void;
  toggleTheme: () => void;

  // Reset
  resetToDemoData: () => void;
}

const STORAGE_KEY_TASKS = "planora_tasks_v1";
const STORAGE_KEY_PREFS = "planora_prefs_v1";
const STORAGE_KEY_LISTS = "planora_lists_v1";

function loadFromStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : fallback;
  } catch {
    return fallback;
  }
}

function saveToStorage<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn("Storage save failed:", err);
  }
}

export const usePlanoraStore = create<PlanoraStore>((set, get) => ({
  // Auth state
  isAuthenticated: true, // Auto-login for immediate workspace immersion; can sign out to preview auth screen
  userEmail: "elena.vance@planora.design",
  userName: "Elena Vance",
  userAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
  setAuthenticated: (status) => set({ isAuthenticated: status }),

  // View state
  activeView: "my-day",
  setActiveView: (view) => set({ activeView: view }),
  selectedDate: getTodayDateString(),
  setSelectedDate: (date) => set({ selectedDate: date }),
  selectedTaskId: null,
  setSelectedTaskId: (id) => set({ selectedTaskId: id }),
  searchQuery: "",
  setSearchQuery: (query) => set({ searchQuery: query }),

  // Modals
  isCreateModalOpen: false,
  setCreateModalOpen: (open) => set({ isCreateModalOpen: open }),
  isSettingsModalOpen: false,
  setSettingsModalOpen: (open) => set({ isSettingsModalOpen: open }),
  isNotificationsOpen: false,
  setNotificationsOpen: (open) => set({ isNotificationsOpen: open }),
  isCommandPaletteOpen: false,
  setCommandPaletteOpen: (open) => set({ isCommandPaletteOpen: open }),
  isMobileNavOpen: false,
  setMobileNavOpen: (open) => set({ isMobileNavOpen: open }),

  // Data
  tasks: initialTasks,
  customLists: initialCustomLists,
  notifications: initialNotifications,
  preferences: initialPreferences,

  // Task Actions
  addTask: (taskData) => {
    const newTask: Task = {
      ...taskData,
      id: `task-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    set((state) => {
      const updated = [newTask, ...state.tasks];
      saveToStorage(STORAGE_KEY_TASKS, updated);
      return { tasks: updated };
    });
    return newTask;
  },

  updateTask: (id, updates) => {
    set((state) => {
      const updated = state.tasks.map((t) => (t.id === id ? { ...t, ...updates } : t));
      saveToStorage(STORAGE_KEY_TASKS, updated);
      return { tasks: updated };
    });
  },

  deleteTask: (id) => {
    set((state) => {
      const updated = state.tasks.filter((t) => t.id !== id);
      saveToStorage(STORAGE_KEY_TASKS, updated);
      return {
        tasks: updated,
        selectedTaskId: state.selectedTaskId === id ? null : state.selectedTaskId,
      };
    });
  },

  toggleTaskCompleted: (id) => {
    set((state) => {
      const updated = state.tasks.map((t) => {
        if (t.id === id) {
          const completed = !t.completed;
          return {
            ...t,
            completed,
            completedAt: completed ? new Date().toISOString() : undefined,
          };
        }
        return t;
      });
      saveToStorage(STORAGE_KEY_TASKS, updated);
      return { tasks: updated };
    });
  },

  toggleTaskImportant: (id) => {
    set((state) => {
      const updated = state.tasks.map((t) =>
        t.id === id ? { ...t, isImportant: !t.isImportant } : t
      );
      saveToStorage(STORAGE_KEY_TASKS, updated);
      return { tasks: updated };
    });
  },

  toggleTaskMyDay: (id) => {
    set((state) => {
      const updated = state.tasks.map((t) =>
        t.id === id ? { ...t, inMyDay: !t.inMyDay } : t
      );
      saveToStorage(STORAGE_KEY_TASKS, updated);
      return { tasks: updated };
    });
  },

  rescheduleTask: (id, newDate, newTime) => {
    set((state) => {
      const updated = state.tasks.map((t) => {
        if (t.id === id) {
          return {
            ...t,
            dueDate: newDate !== undefined ? newDate : t.dueDate,
            dueTime: newTime !== undefined ? newTime : t.dueTime,
          };
        }
        return t;
      });
      saveToStorage(STORAGE_KEY_TASKS, updated);
      return { tasks: updated };
    });
  },

  setPriority: (id, priority) => {
    set((state) => {
      const updated = state.tasks.map((t) => (t.id === id ? { ...t, priority } : t));
      saveToStorage(STORAGE_KEY_TASKS, updated);
      return { tasks: updated };
    });
  },

  // Subtasks
  addSubtask: (taskId, title) => {
    const newSubtask: Subtask = {
      id: `st-${Date.now()}`,
      title,
      completed: false,
    };
    set((state) => {
      const updated = state.tasks.map((t) =>
        t.id === taskId ? { ...t, subtasks: [...t.subtasks, newSubtask] } : t
      );
      saveToStorage(STORAGE_KEY_TASKS, updated);
      return { tasks: updated };
    });
  },

  toggleSubtask: (taskId, subtaskId) => {
    set((state) => {
      const updated = state.tasks.map((t) => {
        if (t.id === taskId) {
          return {
            ...t,
            subtasks: t.subtasks.map((st) =>
              st.id === subtaskId ? { ...st, completed: !st.completed } : st
            ),
          };
        }
        return t;
      });
      saveToStorage(STORAGE_KEY_TASKS, updated);
      return { tasks: updated };
    });
  },

  deleteSubtask: (taskId, subtaskId) => {
    set((state) => {
      const updated = state.tasks.map((t) => {
        if (t.id === taskId) {
          return {
            ...t,
            subtasks: t.subtasks.filter((st) => st.id !== subtaskId),
          };
        }
        return t;
      });
      saveToStorage(STORAGE_KEY_TASKS, updated);
      return { tasks: updated };
    });
  },

  // Custom Lists
  addCustomList: (name, color) => {
    const newList: CustomList = {
      id: `list-${Date.now()}`,
      name,
      color,
      icon: "folder",
    };
    set((state) => {
      const updated = [...state.customLists, newList];
      saveToStorage(STORAGE_KEY_LISTS, updated);
      return { customLists: updated };
    });
  },

  deleteCustomList: (id) => {
    set((state) => {
      const updated = state.customLists.filter((l) => l.id !== id);
      saveToStorage(STORAGE_KEY_LISTS, updated);
      return {
        customLists: updated,
        activeView: state.activeView === id ? "inbox" : state.activeView,
      };
    });
  },

  // Notifications
  markNotificationRead: (id) => {
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    }));
  },

  markAllNotificationsRead: () => {
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    }));
  },

  // Preferences
  updatePreferences: (updates) => {
    set((state) => {
      const updated = { ...state.preferences, ...updates };
      saveToStorage(STORAGE_KEY_PREFS, updated);
      return { preferences: updated };
    });
  },

  toggleTheme: () => {
    set((state) => {
      const nextTheme: "light" | "dark" = state.preferences.theme === "dark" ? "light" : "dark";
      const updated = { ...state.preferences, theme: nextTheme };
      saveToStorage(STORAGE_KEY_PREFS, updated);

      if (typeof document !== "undefined") {
        if (nextTheme === "dark") {
          document.documentElement.classList.add("dark");
        } else {
          document.documentElement.classList.remove("dark");
        }
      }
      return { preferences: updated };
    });
  },

  resetToDemoData: () => {
    set({
      tasks: initialTasks,
      customLists: initialCustomLists,
      notifications: initialNotifications,
      preferences: initialPreferences,
      selectedTaskId: null,
    });
    if (typeof window !== "undefined") {
      localStorage.removeItem(STORAGE_KEY_TASKS);
      localStorage.removeItem(STORAGE_KEY_PREFS);
      localStorage.removeItem(STORAGE_KEY_LISTS);
    }
  },
}));
