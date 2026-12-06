import { create } from "zustand";
import { 
  Task, 
  CustomList, 
  NotificationItem, 
  UserPreferences, 
  PriorityLevel, 
  TaskListCategory,
  Subtask,
  TaskSortOption,
  TaskFilterDateOption,
  UserSession,
  GoogleCalendarConnection,
  GoogleCalendarSummary
} from "@/domain/types";
import { 
  initialTasks, 
  initialCustomLists, 
  initialNotifications, 
  initialPreferences 
} from "@/lib/initial-data";
import { getTodayDateString } from "@/lib/date-utils";
import { duplicateTask as cloneTaskHelper } from "@/domain/task-selectors";
import { 
  STORAGE_KEY_TASKS_V2, 
  STORAGE_KEY_LISTS_V2 
} from "@/services/mock/mock-task-repository";
import { getTaskRepository } from "@/services";
import { supabaseAuthService } from "@/services/supabase/supabase-auth-service";
import { supabaseBrowserClient } from "@/services/supabase/client";
import { generateUUID } from "@/lib/uuid";
import { OfflineSyncService } from "@/services/offline/offline-sync-service";

export interface ToastState {
  id: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface PlanoraStore {
  // Auth state
  sessionGeneration: number;
  isAuthenticated: boolean;
  userEmail: string;
  userName: string;
  userAvatar: string;
  isDemo: boolean;
  userId?: string;
  setAuthenticated: (status: boolean) => void;
  setSession: (session: UserSession) => void;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<{ success: boolean; error?: string }>;
  loadUserData: () => Promise<void>;

  // View state
  activeView: TaskListCategory;
  setActiveView: (view: TaskListCategory) => void;
  selectedDate: string; // YYYY-MM-DD
  setSelectedDate: (date: string) => void;
  selectedTaskId: string | null;
  setSelectedTaskId: (id: string | null) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;

  // Sorting & Filtering State
  taskSortBy: TaskSortOption;
  setTaskSortBy: (sortBy: TaskSortOption) => void;
  taskFilterPriority: PriorityLevel | "all";
  setTaskFilterPriority: (priority: PriorityLevel | "all") => void;
  taskFilterDate: TaskFilterDateOption;
  setTaskFilterDate: (date: TaskFilterDateOption) => void;
  taskFilterListId: string | "all";
  setTaskFilterListId: (listId: string | "all") => void;
  clearAllFilters: () => void;

  // Modals & Drawers
  isCreateModalOpen: boolean;
  createModalInitialDate?: string;
  createModalInitialTime?: string;
  setCreateModalOpen: (open: boolean) => void;
  openCreateTaskModal: (initial?: { date?: string; time?: string }) => void;
  isSettingsModalOpen: boolean;
  setSettingsModalOpen: (open: boolean) => void;
  isNotificationsOpen: boolean;
  setNotificationsOpen: (open: boolean) => void;
  isCommandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  isMobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;

  // Undo Toast
  toast: ToastState | null;
  showToast: (message: string, actionLabel?: string, onAction?: () => void) => void;
  clearToast: () => void;

  // Core Data
  tasks: Task[];
  customLists: CustomList[];
  notifications: NotificationItem[];
  preferences: UserPreferences;
  isHydrated: boolean;

  // Task actions
  addTask: (task: Omit<Task, "id" | "createdAt">) => Task;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  duplicateTask: (id: string) => Task | null;
  toggleTaskCompleted: (id: string) => void;
  restoreTask: (id: string) => void;
  restoreDeletedTask: (task: Task) => void;
  toggleTaskImportant: (id: string) => void;
  toggleTaskMyDay: (id: string) => void;
  rescheduleTask: (id: string, newDate?: string, newTime?: string) => void;
  setPriority: (id: string, priority: PriorityLevel) => void;

  // Subtasks
  addSubtask: (taskId: string, title: string) => void;
  updateSubtask: (taskId: string, subtaskId: string, updates: Partial<Subtask>) => void;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  deleteSubtask: (taskId: string, subtaskId: string) => void;
  reorderSubtasks: (taskId: string, sourceIndex: number, targetIndex: number) => void;

  // Custom Lists
  addCustomList: (name: string, color: string, icon?: string) => void;
  updateCustomList: (id: string, updates: Partial<CustomList>) => void;
  deleteCustomList: (id: string) => void;

  // Recurrence & Occurrences (Prompt 10)
  toggleOccurrenceCompleted: (taskId: string, occurrenceDate: string) => Promise<void>;
  skipOccurrence: (taskId: string, occurrenceDate: string) => Promise<void>;

  // Notifications & Push (Prompt 10)
  pushSubscriptionStatus: "default" | "granted" | "denied";
  loadNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  subscribeToPushNotifications: () => Promise<boolean>;
  sendTestNotification: () => Promise<{ success: boolean; message: string }>;

  // Preferences
  updatePreferences: (updates: Partial<UserPreferences>) => void;
  toggleTheme: () => void;

  // Google Calendar Synchronization (Prompt 9)
  calendarConnection: GoogleCalendarConnection | null;
  isCalendarSyncing: boolean;
  availableGoogleCalendars: GoogleCalendarSummary[];
  calendarError: string | null;
  loadCalendarConnection: () => Promise<void>;
  fetchGoogleCalendars: () => Promise<void>;
  selectGoogleCalendar: (calendarId: string, calendarName?: string) => Promise<void>;
  createDedicatedCalendar: () => Promise<void>;
  syncGoogleCalendarNow: () => Promise<void>;
  toggleTwoWaySync: (enabled: boolean) => Promise<void>;
  disconnectGoogleCalendar: (purgeRemote?: boolean) => Promise<void>;

  // Offline & PWA (Prompt 11)
  isOnline: boolean;
  setIsOnline: (online: boolean) => void;
  pendingOfflineMutations: number;
  reconcileOfflineMutations: () => Promise<void>;

  // Persistence & Reset
  initFromStorage: () => void;
  resetToDemoData: () => void;
}

const STORAGE_KEY_PREFS = "planora_prefs_v1";

function saveToStorage<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn("[PlanoraStore] Storage save failed:", err);
    try {
      usePlanoraStore.getState().showToast("Local storage save failed. Storage may be full.");
    } catch {
      // ignore
    }
  }
}

function triggerCalendarSyncWorker() {
  if (typeof window === "undefined") return;
  try {
    const state = usePlanoraStore.getState();
    if (!state.isDemo && state.calendarConnection?.status === "connected") {
      fetch("/api/calendar/worker", { method: "POST" }).catch(() => {});
    }
  } catch {
    // ignore
  }
}

function triggerReminderSchedule(taskId: string) {
  if (typeof window === "undefined") return;
  try {
    const state = usePlanoraStore.getState();
    if (!state.isDemo && state.isAuthenticated) {
      fetch("/api/reminders/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId }),
      }).catch(() => {});
    }
  } catch {
    // ignore
  }
}

export const usePlanoraStore = create<PlanoraStore>((set, get) => ({
  // Auth state
  sessionGeneration: 0,
  isAuthenticated: true,
  userEmail: "elena.vance@planora.design",
  userName: "Elena Vance",
  userAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
  isDemo: true,
  userId: "demo-user-elena-vance",
  setAuthenticated: (status) => set({ isAuthenticated: status }),
  setSession: (session) => {
    const nextGen = get().sessionGeneration + 1;
    set({
      sessionGeneration: nextGen,
      isAuthenticated: session.isAuthenticated,
      userEmail: session.userEmail,
      userName: session.userName,
      userAvatar: session.userAvatar,
      isDemo: session.isDemo,
      userId: session.userId,
    });
    if (!session.isDemo && session.isAuthenticated) {
      get().loadUserData();
    }
  },
  signOut: async () => {
    const currentUserId = get().userId;
    if (currentUserId) {
      OfflineSyncService.clearAccountData(currentUserId);
    }
    const nextGen = get().sessionGeneration + 1;
    await supabaseAuthService.signOut();
    set({
      sessionGeneration: nextGen,
      isAuthenticated: false,
      userEmail: "",
      userName: "",
      userAvatar: "",
      userId: undefined,
      isDemo: false,
      tasks: [],
      customLists: [],
      calendarConnection: null,
      pendingOfflineMutations: 0,
    });
  },
  deleteAccount: async () => {
    const currentUserId = get().userId;
    if (currentUserId) {
      OfflineSyncService.clearAccountData(currentUserId);
    }
    const nextGen = get().sessionGeneration + 1;
    const result = await supabaseAuthService.deleteAccount();
    if (result.success) {
      set({
        sessionGeneration: nextGen,
        isAuthenticated: false,
        userEmail: "",
        userName: "",
        userAvatar: "",
        userId: undefined,
        isDemo: false,
        tasks: [],
        customLists: [],
        calendarConnection: null,
        pendingOfflineMutations: 0,
      });
    }
    return result;
  },
  loadUserData: async () => {
    const { isDemo, isAuthenticated, userId } = get();
    if (!isAuthenticated || isDemo) return;
    const currentGen = get().sessionGeneration;
    try {
      const repo = getTaskRepository(false);
      const [liveTasks, liveLists] = await Promise.all([
        repo.getTasks(),
        repo.getCustomLists(),
      ]);

      // Guard: Discard results if session changed or user signed out while awaiting
      if (get().sessionGeneration !== currentGen) return;

      if (userId) {
        OfflineSyncService.cacheTasks(userId, liveTasks);
        const pending = OfflineSyncService.getPendingMutations(userId).length;
        set({ pendingOfflineMutations: pending });
      }

      set({ tasks: liveTasks, customLists: liveLists });

      // Load user preferences from Supabase
      if (userId) {
        try {
          const { data: prefData } = await supabaseBrowserClient
              .from("user_preferences")
              .select("*")
              .eq("user_id", userId)
              .maybeSingle();

          if (prefData && get().sessionGeneration === currentGen) {
            set((state) => ({
              preferences: {
                ...state.preferences,
                theme: (prefData.theme as "light" | "dark") || state.preferences.theme,
                weekStartMonday: prefData.week_start_monday ?? state.preferences.weekStartMonday,
                defaultPriority: (prefData.default_priority as PriorityLevel) || state.preferences.defaultPriority,
                soundEnabled: prefData.sound_enabled ?? state.preferences.soundEnabled,
                autoSyncGoogle: prefData.auto_sync_google ?? state.preferences.autoSyncGoogle,
              },
            }));
          }
        } catch (prefErr) {
          console.warn("[PlanoraStore] Failed to load cloud preferences:", prefErr);
        }
      }

      get().loadCalendarConnection();
      get().loadNotifications();
      if (typeof window !== "undefined" && "Notification" in window) {
        set({ pushSubscriptionStatus: Notification.permission as "default" | "granted" | "denied" });
      }
    } catch (err) {
      console.error("[PlanoraStore] Failed to load live Supabase data:", err);
      // Offline recovery: load from account-scoped offline cache
      if (userId) {
        const cached = OfflineSyncService.getCachedTasks(userId);
        if (cached && cached.length > 0 && get().sessionGeneration === currentGen) {
          set({ tasks: cached });
          get().showToast("Loaded offline cached tasks.");
        }
      }
    }
  },

  // View state
  activeView: "my-day",
  setActiveView: (view) => set({ activeView: view }),
  selectedDate: getTodayDateString(),
  setSelectedDate: (date) => set({ selectedDate: date }),
  selectedTaskId: null,
  setSelectedTaskId: (id) => set({ selectedTaskId: id }),
  searchQuery: "",
  setSearchQuery: (query) => set({ searchQuery: query }),

  // Sorting & Filtering
  taskSortBy: "recommended",
  setTaskSortBy: (sortBy) => set({ taskSortBy: sortBy }),
  taskFilterPriority: "all",
  setTaskFilterPriority: (priority) => set({ taskFilterPriority: priority }),
  taskFilterDate: "all",
  setTaskFilterDate: (date) => set({ taskFilterDate: date }),
  taskFilterListId: "all",
  setTaskFilterListId: (listId) => set({ taskFilterListId: listId }),
  clearAllFilters: () => set({
    searchQuery: "",
    taskSortBy: "recommended",
    taskFilterPriority: "all",
    taskFilterDate: "all",
    taskFilterListId: "all",
  }),

  // Modals
  isCreateModalOpen: false,
  createModalInitialDate: undefined,
  createModalInitialTime: undefined,
  openCreateTaskModal: (initial) =>
    set({
      isCreateModalOpen: true,
      createModalInitialDate: initial?.date,
      createModalInitialTime: initial?.time,
    }),
  setCreateModalOpen: (open) =>
    set({
      isCreateModalOpen: open,
      ...(open ? {} : { createModalInitialDate: undefined, createModalInitialTime: undefined }),
    }),
  isSettingsModalOpen: false,
  setSettingsModalOpen: (open) => set({ isSettingsModalOpen: open }),
  isNotificationsOpen: false,
  setNotificationsOpen: (open) => set({ isNotificationsOpen: open }),
  isCommandPaletteOpen: false,
  setCommandPaletteOpen: (open) => set({ isCommandPaletteOpen: open }),
  isMobileNavOpen: false,
  setMobileNavOpen: (open) => set({ isMobileNavOpen: open }),

  // Toast
  toast: null,
  showToast: (message, actionLabel, onAction) => {
    const toastId = `toast-${Date.now()}`;
    set({
      toast: {
        id: toastId,
        message,
        actionLabel,
        onAction,
      },
    });
    setTimeout(() => {
      set((state) => (state.toast?.id === toastId ? { toast: null } : {}));
    }, 5000);
  },
  clearToast: () => set({ toast: null }),

  // Data
  tasks: initialTasks,
  customLists: initialCustomLists,
  notifications: initialNotifications,
  preferences: initialPreferences,
  isHydrated: false,

  // Init from Storage
  initFromStorage: () => {
    if (typeof window === "undefined") return;
    (async () => {
      try {
        const session = await supabaseAuthService.getSession();
        set({
          isAuthenticated: session.isAuthenticated,
          userEmail: session.userEmail,
          userName: session.userName,
          userAvatar: session.userAvatar,
          isDemo: session.isDemo,
          userId: session.userId,
        });

        if (!session.isDemo && session.isAuthenticated) {
          await get().loadUserData();
          set({ isHydrated: true });
          return;
        }

        const storedTasksStr = localStorage.getItem(STORAGE_KEY_TASKS_V2);
        const storedListsStr = localStorage.getItem(STORAGE_KEY_LISTS_V2);
        const storedPrefsStr = localStorage.getItem(STORAGE_KEY_PREFS);

        const updates: Partial<PlanoraStore> = { isHydrated: true };

        if (storedTasksStr) {
          try {
            const parsed = JSON.parse(storedTasksStr);
            if (Array.isArray(parsed)) {
              const valid = parsed.filter(
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                (t: any) => t && typeof t === "object" && typeof t.id === "string" && typeof t.title === "string" && t.title.trim().length > 0
              );
              if (valid.length > 0) updates.tasks = valid;
            }
          } catch {
            console.warn("[PlanoraStore] Corrupted tasks in localStorage. Retaining fixtures.");
          }
        }

        if (storedListsStr) {
          try {
            const parsed = JSON.parse(storedListsStr);
            if (Array.isArray(parsed)) {
              const valid = parsed.filter(
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                (l: any) => l && typeof l === "object" && typeof l.id === "string" && typeof l.name === "string"
              );
              if (valid.length > 0) updates.customLists = valid;
            }
          } catch {
            console.warn("[PlanoraStore] Corrupted custom lists in localStorage. Retaining fixtures.");
          }
        }

        if (storedPrefsStr) {
          try {
            const parsed = JSON.parse(storedPrefsStr);
            if (typeof parsed === "object" && parsed !== null) {
              updates.preferences = { ...initialPreferences, ...parsed };
            }
          } catch {
            console.warn("[PlanoraStore] Corrupted preferences in localStorage.");
          }
        }

        set(updates);
      } catch (err) {
        console.warn("[PlanoraStore] Error hydrating from storage:", err);
        set({ isHydrated: true });
      }
    })();
  },

  // Task Actions
  addTask: (taskData) => {
    if (!taskData.title || !taskData.title.trim()) {
      throw new Error("Task title cannot be empty or whitespace only.");
    }

    const isDemo = get().isDemo;
    const userId = get().userId;
    const ownerId = isDemo ? "demo-user" : (userId || "");

    const newTask: Task = {
      ...taskData,
      title: taskData.title.trim(),
      id: generateUUID(),
      ownerId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      subtasks: (taskData.subtasks || []).map((st, idx) => ({
        ...st,
        id: st.id && st.id.length === 36 ? st.id : generateUUID(),
        order: st.order !== undefined ? st.order : idx,
      })),
    };

    set((state) => {
      const updated = [newTask, ...state.tasks];
      if (state.isDemo) {
        saveToStorage(STORAGE_KEY_TASKS_V2, updated);
      }
      return { tasks: updated };
    });

    if (!isDemo) {
      const userId = get().userId || "anonymous";
      if (!get().isOnline) {
        OfflineSyncService.enqueueMutation(userId, {
          type: "create_task",
          entityId: newTask.id,
          payload: newTask as unknown as Record<string, unknown>,
          baseUpdatedAt: newTask.createdAt,
        });
        const pending = OfflineSyncService.getPendingMutations(userId).length;
        set({ pendingOfflineMutations: pending });
        get().showToast("Saved offline. Will sync when reconnected.");
        return newTask;
      }

      const repo = getTaskRepository(false);
      if (repo.createTask) {
        repo.createTask(newTask).catch((err) => {
          console.warn("[PlanoraStore] Cloud createTask failed, queueing offline mutation:", err);
          OfflineSyncService.enqueueMutation(userId, {
            type: "create_task",
            entityId: newTask.id,
            payload: newTask as unknown as Record<string, unknown>,
            baseUpdatedAt: newTask.createdAt,
          });
          const pending = OfflineSyncService.getPendingMutations(userId).length;
          set({ pendingOfflineMutations: pending });
          get().showToast("Saved offline. Will sync when reconnected.");
        });
      }
      triggerCalendarSyncWorker();
      triggerReminderSchedule(newTask.id);
    }

    return newTask;
  },

  updateTask: (id, updates) => {
    if (updates.title !== undefined && (!updates.title || !updates.title.trim())) {
      get().showToast("Task title cannot be empty or whitespace only.");
      return;
    }

    const isDemo = get().isDemo;
    const previousTasks = get().tasks;
    const target = previousTasks.find((t) => t.id === id);
    if (!target) return;

    set((state) => {
      const updated = state.tasks.map((t) => 
        t.id === id ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t
      );
      if (state.isDemo) {
        saveToStorage(STORAGE_KEY_TASKS_V2, updated);
      }
      return { tasks: updated };
    });

    if (!isDemo) {
      const userId = get().userId || "anonymous";
      if (!get().isOnline) {
        OfflineSyncService.enqueueMutation(userId, {
          type: "update_task",
          entityId: id,
          payload: updates,
          baseUpdatedAt: target.updatedAt,
        });
        const pending = OfflineSyncService.getPendingMutations(userId).length;
        set({ pendingOfflineMutations: pending });
        get().showToast("Update saved offline. Will sync when reconnected.");
      } else {
        const repo = getTaskRepository(false);
        if (repo.updateTask) {
          repo.updateTask(id, updates).catch((err) => {
            console.warn("[PlanoraStore] Cloud updateTask failed, queueing offline mutation:", err);
            OfflineSyncService.enqueueMutation(userId, {
              type: "update_task",
              entityId: id,
              payload: updates,
              baseUpdatedAt: target.updatedAt,
            });
            const pending = OfflineSyncService.getPendingMutations(userId).length;
            set({ pendingOfflineMutations: pending });
            get().showToast("Saved offline. Will sync when reconnected.");
          });
        }
        triggerCalendarSyncWorker();
        triggerReminderSchedule(id);
      }
    }
  },

  deleteTask: (id) => {
    const isDemo = get().isDemo;
    const previousTasks = get().tasks;
    const taskToDelete = previousTasks.find((t) => t.id === id);
    if (!taskToDelete) return;

    set((state) => {
      const updated = state.tasks.filter((t) => t.id !== id);
      if (state.isDemo) {
        saveToStorage(STORAGE_KEY_TASKS_V2, updated);
      }
      return {
        tasks: updated,
        selectedTaskId: state.selectedTaskId === id ? null : state.selectedTaskId,
      };
    });

    get().showToast(`Deleted "${taskToDelete.title}"`, "Undo", () => {
      get().restoreDeletedTask(taskToDelete);
    });

    if (!isDemo) {
      const userId = get().userId || "anonymous";
      if (!get().isOnline) {
        OfflineSyncService.enqueueMutation(userId, {
          type: "delete_task",
          entityId: id,
          payload: { id },
          baseUpdatedAt: taskToDelete.updatedAt,
        });
        const pending = OfflineSyncService.getPendingMutations(userId).length;
        set({ pendingOfflineMutations: pending });
      } else {
        const repo = getTaskRepository(false);
        if (repo.deleteTask) {
          repo.deleteTask(id).catch((err) => {
            console.warn("[PlanoraStore] Cloud deleteTask failed, queueing offline mutation:", err);
            OfflineSyncService.enqueueMutation(userId, {
              type: "delete_task",
              entityId: id,
              payload: { id },
              baseUpdatedAt: taskToDelete.updatedAt,
            });
            const pending = OfflineSyncService.getPendingMutations(userId).length;
            set({ pendingOfflineMutations: pending });
          });
        }
        triggerCalendarSyncWorker();
      }
    }
  },

  restoreDeletedTask: (task) => {
    const isDemo = get().isDemo;
    const previousTasks = get().tasks;
    set((state) => {
      const updated = [task, ...state.tasks];
      if (state.isDemo) {
        saveToStorage(STORAGE_KEY_TASKS_V2, updated);
      }
      return { tasks: updated };
    });

    if (!isDemo) {
      const repo = getTaskRepository(false);
      if (repo.createTask) {
        repo.createTask(task).catch((err) => {
          console.error("[PlanoraStore] Cloud restoreDeletedTask failed, rolling back:", err);
          set({ tasks: previousTasks });
          get().showToast("Failed to restore task in cloud.");
        });
      }
      triggerCalendarSyncWorker();
    }
  },

  duplicateTask: (id) => {
    const target = get().tasks.find((t) => t.id === id);
    if (!target) return null;

    const cloned = cloneTaskHelper(target);
    cloned.id = generateUUID();
    cloned.ownerId = get().isDemo ? "demo-user" : (get().userId || "");

    const previousTasks = get().tasks;
    set((state) => {
      const updated = [cloned, ...state.tasks];
      if (state.isDemo) {
        saveToStorage(STORAGE_KEY_TASKS_V2, updated);
      }
      state.showToast(`Duplicated "${target.title.slice(0, 24)}..."`);
      return { tasks: updated };
    });

    if (!get().isDemo) {
      const repo = getTaskRepository(false);
      if (repo.createTask) {
        repo.createTask(cloned).catch((err) => {
          console.error("[PlanoraStore] Cloud duplicateTask failed, rolling back:", err);
          set({ tasks: previousTasks });
          get().showToast("Failed to duplicate task in cloud.");
        });
      }
    }
    return cloned;
  },

  toggleTaskCompleted: (id) => {
    const target = get().tasks.find((t) => t.id === id);
    if (!target) return;

    // For recurring tasks with a due date, checking off the item completes that specific occurrence
    // rather than terminating the entire recurring series!
    if (target.isRecurring && target.dueDate) {
      const occDate = get().selectedDate || target.dueDate;
      get().toggleOccurrenceCompleted(id, occDate);
      return;
    }

    const newCompleted = !target.completed;
    const updates = {
      completed: newCompleted,
      completedAt: newCompleted ? new Date().toISOString() : undefined,
    };
    get().updateTask(id, updates);

    if (newCompleted) {
      setTimeout(() => {
        get().showToast("Task completed", "Undo", () => {
          get().updateTask(id, { completed: false, completedAt: undefined });
        });
      }, 50);
    }
  },

  toggleOccurrenceCompleted: async (taskId, occurrenceDate) => {
    const isDemo = get().isDemo;
    const task = get().tasks.find((t) => t.id === taskId);
    if (!task) return;

    const occurrences = task.occurrences || [];
    const existing = occurrences.find((o) => o.occurrenceDate === occurrenceDate);
    const newCompleted = existing ? !existing.completed : true;

    const updatedOccurrence: import("@/domain/types").TaskOccurrence = {
      id: existing?.id || generateUUID(),
      taskId,
      occurrenceDate,
      dueTime: existing?.dueTime || task.dueTime,
      completed: newCompleted,
      completedAt: newCompleted ? new Date().toISOString() : undefined,
      skipped: false,
      titleOverride: existing?.titleOverride,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const newOccurrences = [
      ...occurrences.filter((o) => o.occurrenceDate !== occurrenceDate),
      updatedOccurrence,
    ];

    set((state) => {
      const updatedTasks = state.tasks.map((t) =>
        t.id === taskId ? { ...t, occurrences: newOccurrences } : t
      );
      if (isDemo) {
        saveToStorage(STORAGE_KEY_TASKS_V2, updatedTasks);
      }
      return { tasks: updatedTasks };
    });

    if (!isDemo) {
      const userId = get().userId || "anonymous";
      if (!get().isOnline) {
        OfflineSyncService.enqueueMutation(userId, {
          type: "save_occurrence",
          entityId: updatedOccurrence.id,
          payload: updatedOccurrence as unknown as Record<string, unknown>,
          baseUpdatedAt: updatedOccurrence.updatedAt,
        });
        const pending = OfflineSyncService.getPendingMutations(userId).length;
        set({ pendingOfflineMutations: pending });
      } else {
        const repo = getTaskRepository(false);
        if (repo.saveOccurrence) {
          repo.saveOccurrence(updatedOccurrence).catch((err) => {
            console.warn("[PlanoraStore] saveOccurrence error, queueing offline mutation:", err);
            OfflineSyncService.enqueueMutation(userId, {
              type: "save_occurrence",
              entityId: updatedOccurrence.id,
              payload: updatedOccurrence as unknown as Record<string, unknown>,
              baseUpdatedAt: updatedOccurrence.updatedAt,
            });
            const pending = OfflineSyncService.getPendingMutations(userId).length;
            set({ pendingOfflineMutations: pending });
          });
        }
      }
    }

    if (newCompleted) {
      get().showToast("Occurrence completed", "Undo", () => {
        get().toggleOccurrenceCompleted(taskId, occurrenceDate);
      });
    }
  },

  skipOccurrence: async (taskId, occurrenceDate) => {
    const isDemo = get().isDemo;
    const task = get().tasks.find((t) => t.id === taskId);
    if (!task) return;

    const occurrences = task.occurrences || [];
    const existing = occurrences.find((o) => o.occurrenceDate === occurrenceDate);

    const updatedOccurrence: import("@/domain/types").TaskOccurrence = {
      id: existing?.id || generateUUID(),
      taskId,
      occurrenceDate,
      dueTime: existing?.dueTime || task.dueTime,
      completed: false,
      skipped: true,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const newOccurrences = [
      ...occurrences.filter((o) => o.occurrenceDate !== occurrenceDate),
      updatedOccurrence,
    ];

    set((state) => {
      const updatedTasks = state.tasks.map((t) =>
        t.id === taskId ? { ...t, occurrences: newOccurrences } : t
      );
      if (isDemo) {
        saveToStorage(STORAGE_KEY_TASKS_V2, updatedTasks);
      }
      return { tasks: updatedTasks };
    });

    const repo = getTaskRepository(isDemo);
    if (repo.saveOccurrence) {
      repo.saveOccurrence(updatedOccurrence).catch((err) => {
        console.error("[PlanoraStore] skipOccurrence error:", err);
      });
    }

    get().showToast("Occurrence skipped");
  },

  restoreTask: (id) => {
    get().updateTask(id, { completed: false, completedAt: undefined });
    get().showToast("Task restored to active list");
  },

  toggleTaskImportant: (id) => {
    const target = get().tasks.find((t) => t.id === id);
    if (!target) return;
    get().updateTask(id, { isImportant: !target.isImportant });
  },

  toggleTaskMyDay: (id) => {
    const target = get().tasks.find((t) => t.id === id);
    if (!target) return;
    get().updateTask(id, { inMyDay: !target.inMyDay });
  },

  rescheduleTask: (id, newDate, newTime) => {
    const target = get().tasks.find((t) => t.id === id);
    if (!target) return;
    const updates: Partial<Task> = {};
    if (newDate !== undefined) updates.dueDate = newDate;
    if (newTime !== undefined) updates.dueTime = newTime;
    get().updateTask(id, updates);
    get().showToast("Task rescheduled");
  },

  setPriority: (id, priority) => {
    get().updateTask(id, { priority });
  },

  // Subtasks
  addSubtask: (taskId, title) => {
    if (!title || !title.trim()) return;
    const target = get().tasks.find((t) => t.id === taskId);
    if (!target) return;

    const newSubtask: Subtask = {
      id: generateUUID(),
      title: title.trim(),
      completed: false,
      order: target.subtasks.length,
    };
    const updatedSubtasks = [...target.subtasks, newSubtask];
    get().updateTask(taskId, { subtasks: updatedSubtasks });
  },

  updateSubtask: (taskId, subtaskId, updates) => {
    const target = get().tasks.find((t) => t.id === taskId);
    if (!target) return;
    const updatedSubtasks = target.subtasks.map((st) =>
      st.id === subtaskId ? { ...st, ...updates } : st
    );
    get().updateTask(taskId, { subtasks: updatedSubtasks });
  },

  toggleSubtask: (taskId, subtaskId) => {
    const target = get().tasks.find((t) => t.id === taskId);
    if (!target) return;
    const updatedSubtasks = target.subtasks.map((st) =>
      st.id === subtaskId
        ? {
            ...st,
            completed: !st.completed,
            completedAt: !st.completed ? new Date().toISOString() : undefined,
          }
        : st
    );
    get().updateTask(taskId, { subtasks: updatedSubtasks });
  },

  deleteSubtask: (taskId, subtaskId) => {
    const target = get().tasks.find((t) => t.id === taskId);
    if (!target) return;
    const updatedSubtasks = target.subtasks.filter((st) => st.id !== subtaskId);
    get().updateTask(taskId, { subtasks: updatedSubtasks });
  },

  reorderSubtasks: (taskId, sourceIndex, targetIndex) => {
    const target = get().tasks.find((t) => t.id === taskId);
    if (!target) return;
    const list = [...target.subtasks];
    if (sourceIndex < 0 || sourceIndex >= list.length || targetIndex < 0 || targetIndex >= list.length) {
      return;
    }
    const [moved] = list.splice(sourceIndex, 1);
    list.splice(targetIndex, 0, moved);
    const reordered = list.map((st, idx) => ({ ...st, order: idx }));
    get().updateTask(taskId, { subtasks: reordered });
  },

  // Custom Lists
  addCustomList: (name, color, icon = "folder") => {
    if (!name || !name.trim()) return;
    const isDemo = get().isDemo;
    const newList: CustomList = {
      id: generateUUID(),
      name: name.trim(),
      color,
      icon,
      createdAt: new Date().toISOString(),
    };
    const previousLists = get().customLists;

    set((state) => {
      const updated = [...state.customLists, newList];
      if (state.isDemo) {
        saveToStorage(STORAGE_KEY_LISTS_V2, updated);
      }
      state.showToast(`List "${name}" created`);
      return { customLists: updated };
    });

    if (!isDemo) {
      const repo = getTaskRepository(false);
      if (repo.createCustomList) {
        repo.createCustomList(newList).catch((err) => {
          console.error("[PlanoraStore] Cloud createCustomList failed, rolling back:", err);
          set({ customLists: previousLists });
          get().showToast("Failed to save list to cloud.");
        });
      }
    }
  },

  updateCustomList: (id, updates) => {
    const isDemo = get().isDemo;
    const previousLists = get().customLists;
    set((state) => {
      const updated = state.customLists.map((l) =>
        l.id === id ? { ...l, ...updates } : l
      );
      if (state.isDemo) {
        saveToStorage(STORAGE_KEY_LISTS_V2, updated);
      }
      state.showToast("List updated");
      return { customLists: updated };
    });

    if (!isDemo) {
      const repo = getTaskRepository(false);
      if (repo.updateCustomList) {
        repo.updateCustomList(id, updates).catch((err) => {
          console.error("[PlanoraStore] Cloud updateCustomList failed, rolling back:", err);
          set({ customLists: previousLists });
          get().showToast("Failed to update list in cloud.");
        });
      }
    }
  },

  deleteCustomList: (id) => {
    const isDemo = get().isDemo;
    const listToDelete = get().customLists.find((l) => l.id === id);
    const previousLists = get().customLists;
    const previousTasks = get().tasks;

    const remainingLists = previousLists.filter((l) => l.id !== id);
    const affectedTasksCount = previousTasks.filter((t) => t.listId === id).length;
    const updatedTasks = previousTasks.map((t) =>
      t.listId === id ? { ...t, listId: "inbox", updatedAt: new Date().toISOString() } : t
    );

    set((state) => {
      if (state.isDemo) {
        saveToStorage(STORAGE_KEY_LISTS_V2, remainingLists);
        saveToStorage(STORAGE_KEY_TASKS_V2, updatedTasks);
      }

      const msg = affectedTasksCount > 0
        ? `List "${listToDelete?.name || ""}" deleted. ${affectedTasksCount} tasks moved to Inbox.`
        : `List "${listToDelete?.name || ""}" deleted.`;

      state.showToast(msg);

      return {
        customLists: remainingLists,
        tasks: updatedTasks,
        activeView: state.activeView === id ? "inbox" : state.activeView,
      };
    });

    if (!isDemo) {
      const repo = getTaskRepository(false);
      if (repo.deleteCustomList) {
        repo.deleteCustomList(id).catch((err) => {
          console.error("[PlanoraStore] Cloud deleteCustomList failed, rolling back:", err);
          set({ customLists: previousLists, tasks: previousTasks });
          get().showToast("Failed to delete list in cloud. Changes reverted.");
        });
      }
    }
  },

  // Notifications & Push (Prompt 10)
  pushSubscriptionStatus: "default",

  loadNotifications: async () => {
    if (get().isDemo) return;
    try {
      const res = await fetch("/api/notifications/history");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.notifications)) {
          set({ notifications: data.notifications });
        }
      }
    } catch (err) {
      console.warn("[PlanoraStore] Failed to load notifications:", err);
    }
  },

  markNotificationRead: (id) => {
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    }));
    if (!get().isDemo) {
      fetch("/api/notifications/history", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      }).catch(() => {});
    }
  },

  markAllNotificationsRead: () => {
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    }));
    if (!get().isDemo) {
      fetch("/api/notifications/history", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      }).catch(() => {});
    }
  },

  subscribeToPushNotifications: async () => {
    if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator)) {
      get().showToast("Push notifications are not supported on this browser/device.");
      return false;
    }

    try {
      const permission = await Notification.requestPermission();
      set({ pushSubscriptionStatus: permission as "default" | "granted" | "denied" });

      if (permission !== "granted") {
        get().showToast("Notification permission was not granted.");
        return false;
      }

      // Fetch public VAPID key
      const keyRes = await fetch("/api/notifications/subscribe");
      if (!keyRes.ok) {
        throw new Error("Failed to retrieve public push key.");
      }
      const { vapidPublicKey } = await keyRes.json();
      if (!vapidPublicKey) {
        throw new Error("No public VAPID key available.");
      }

      // Convert VAPID key to Uint8Array
      const padding = "=".repeat((4 - (vapidPublicKey.length % 4)) % 4);
      const base64 = (vapidPublicKey + padding).replace(/-/g, "+").replace(/_/g, "/");
      const rawData = window.atob(base64);
      const outputArray = new Uint8Array(rawData.length);
      for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: outputArray,
        });
      }

      const p256dh = subscription.getKey("p256dh");
      const auth = subscription.getKey("auth");

      if (!p256dh || !auth) {
        throw new Error("Unable to retrieve subscription keys.");
      }

      const toB64 = (buf: ArrayBuffer) =>
        btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(buf))));

      const regRes = await fetch("/api/notifications/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: subscription.endpoint,
          keys: {
            p256dh: toB64(p256dh),
            auth: toB64(auth),
          },
          userAgent: navigator.userAgent,
        }),
      });

      if (!regRes.ok) {
        const errJson = await regRes.json();
        throw new Error(errJson.error || "Failed to register subscription.");
      }

      get().showToast("Push notifications successfully paired!");
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to enable push notifications.";
      console.error("[PlanoraStore] Push subscription error:", err);
      get().showToast(message);
      return false;
    }
  },

  sendTestNotification: async () => {
    try {
      const res = await fetch("/api/notifications/test", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.success) {
        await get().loadNotifications();
        const msg = data.pushDeliveredCount > 0
          ? `Test alert dispatched! Sent to ${data.pushDeliveredCount} device(s).`
          : "Test notification generated! (Pair a push device in Settings to receive browser alerts)";
        get().showToast(msg);
        return { success: true, message: msg };
      } else {
        const err = data.error || "Failed to dispatch test notification.";
        get().showToast(err);
        return { success: false, message: err };
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to dispatch test notification.";
      get().showToast(msg);
      return { success: false, message: msg };
    }
  },

  // Offline & PWA (Prompt 11)
  isOnline: true,
  setIsOnline: (online) => {
    set({ isOnline: online });
    if (online) {
      get().reconcileOfflineMutations();
    }
  },
  pendingOfflineMutations: 0,
  reconcileOfflineMutations: async () => {
    const userId = get().userId;
    if (!userId || get().isDemo) return;

    try {
      const repo = getTaskRepository(false);
      const res = await OfflineSyncService.reconcileOutbox(userId, repo);
      const remaining = OfflineSyncService.getPendingMutations(userId).length;
      set({ pendingOfflineMutations: remaining });

      if (res.successful > 0) {
        get().showToast(`Synced ${res.successful} offline change(s) to cloud.`);
        await get().loadUserData();
      }
    } catch (err) {
      console.error("[PlanoraStore] Reconciliation error:", err);
    }
  },

  // Preferences
  updatePreferences: (updates) => {
    set((state) => {
      const updated = { ...state.preferences, ...updates };
      saveToStorage(STORAGE_KEY_PREFS, updated);

      if (!state.isDemo && state.userId) {
        supabaseBrowserClient
          .from("user_preferences")
          .upsert({
            user_id: state.userId,
            theme: updated.theme,
            week_start_monday: updated.weekStartMonday,
            default_priority: updated.defaultPriority,
            sound_enabled: updated.soundEnabled,
            auto_sync_google: updated.autoSyncGoogle,
            updated_at: new Date().toISOString(),
          })
          .then(({ error }) => {
            if (error) console.warn("[PlanoraStore] Failed to save preferences to cloud:", error.message);
          });
      }

      return { preferences: updated };
    });
  },

  toggleTheme: () => {
    set((state) => {
      const isCurrentlyDark =
        state.preferences.theme === "dark" ||
        (state.preferences.theme === "system" &&
          typeof document !== "undefined" &&
          document.documentElement.classList.contains("dark"));
      const nextTheme: "light" | "dark" = isCurrentlyDark ? "light" : "dark";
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

  // Google Calendar Synchronization (Prompt 9)
  calendarConnection: null,
  isCalendarSyncing: false,
  availableGoogleCalendars: [],
  calendarError: null,

  loadCalendarConnection: async () => {
    try {
      const res = await fetch("/api/calendar/status");
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        set({ calendarConnection: data.connection, calendarError: null });
      }
    } catch (err: unknown) {
      console.warn("[PlanoraStore] Failed to load calendar connection:", err);
    }
  },

  fetchGoogleCalendars: async () => {
    try {
      const res = await fetch("/api/calendar/list");
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.calendars) {
        set({ availableGoogleCalendars: data.calendars });
      }
    } catch (err: unknown) {
      console.warn("[PlanoraStore] Failed to fetch Google Calendars:", err);
    }
  },

  selectGoogleCalendar: async (calendarId, calendarName) => {
    try {
      const res = await fetch("/api/calendar/select", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ calendarId, calendarName }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        await get().loadCalendarConnection();
        get().showToast("Calendar switched successfully");
      } else {
        get().showToast(data.error || "Failed to switch calendar");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to switch calendar";
      get().showToast(message);
    }
  },

  createDedicatedCalendar: async () => {
    try {
      const res = await fetch("/api/calendar/select", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ createDedicated: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        await get().loadCalendarConnection();
        get().showToast("Created 'Planora Tasks' calendar");
      } else {
        get().showToast(data.error || "Failed to create calendar");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create calendar";
      get().showToast(message);
    }
  },

  syncGoogleCalendarNow: async () => {
    set({ isCalendarSyncing: true, calendarError: null });
    try {
      const res = await fetch("/api/calendar/sync", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      await get().loadCalendarConnection();
      if (res.ok && data.success === true) {
        get().showToast(`Processed ${data.syncedCount || 0} Calendar changes; remaining changes continue in the background`);
      } else {
        set({ calendarError: data.error });
        get().showToast(data.error || "Sync failed");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Sync failed";
      set({ calendarError: message });
      get().showToast(message);
    } finally {
      set({ isCalendarSyncing: false });
    }
  },

  toggleTwoWaySync: async (enabled) => {
    try {
      const res = await fetch("/api/calendar/toggle-two-way", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      if (res.ok) {
        await get().loadCalendarConnection();
        get().showToast(enabled ? "Two-way sync enabled" : "Two-way sync disabled");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to toggle two-way sync";
      get().showToast(message);
    }
  },

  disconnectGoogleCalendar: async (purgeRemote = false) => {
    try {
      const res = await fetch("/api/calendar/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purgeRemoteEvents: purgeRemote }),
      });
      if (res.ok) {
        set({ calendarConnection: null, availableGoogleCalendars: [], calendarError: null });
        get().showToast("Google Calendar disconnected");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to disconnect calendar";
      get().showToast(message);
    }
  },

  // Reset to Demo Data (Protected: only callable in demo mode)
  resetToDemoData: () => {
    if (!get().isDemo) {
      console.warn("[PlanoraStore] Reset demo data is blocked in authenticated cloud mode.");
      get().showToast("Reset is only available in offline demo mode.");
      return;
    }

    set({
      tasks: initialTasks,
      customLists: initialCustomLists,
      notifications: initialNotifications,
      preferences: initialPreferences,
      selectedTaskId: null,
      toast: null,
    });
    if (typeof window !== "undefined") {
      localStorage.removeItem(STORAGE_KEY_TASKS_V2);
      localStorage.removeItem(STORAGE_KEY_LISTS_V2);
      localStorage.removeItem(STORAGE_KEY_PREFS);
    }
    get().showToast("Workspace reset to initial demo state");
  },
}));
