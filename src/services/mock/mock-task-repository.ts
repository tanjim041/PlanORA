import { ITaskRepository } from "@/services/contracts/task-repository";
import { Task, CustomList } from "@/domain/types";
import { initialTasks, initialCustomLists } from "@/lib/initial-data";

export const STORAGE_KEY_TASKS_V2 = "planora_tasks_v2";
export const STORAGE_KEY_LISTS_V2 = "planora_lists_v2";

export class MockTaskRepository implements ITaskRepository {
  private isBrowser(): boolean {
    return typeof window !== "undefined" && typeof localStorage !== "undefined";
  }

  async getTasks(): Promise<Task[]> {
    if (!this.isBrowser()) return initialTasks;

    try {
      const stored = localStorage.getItem(STORAGE_KEY_TASKS_V2);
      if (!stored) {
        // Initialize storage with initial fixtures
        this.saveTasks(initialTasks);
        return initialTasks;
      }

      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) {
        console.warn("[MockTaskRepository] Malformed tasks data in localStorage. Resetting to fixtures.");
        this.saveTasks(initialTasks);
        return initialTasks;
      }

      // Validate schema of individual task records
      const validTasks = parsed.filter(
        (t): t is Task =>
          Boolean(t) &&
          typeof t === "object" &&
          typeof t.id === "string" &&
          t.id.trim().length > 0 &&
          typeof t.title === "string" &&
          t.title.trim().length > 0
      );

      return validTasks;
    } catch (err) {
      console.warn("[MockTaskRepository] Error reading tasks from storage:", err);
      return initialTasks;
    }
  }

  async saveTasks(tasks: Task[]): Promise<void> {
    if (!this.isBrowser()) return;
    try {
      localStorage.setItem(STORAGE_KEY_TASKS_V2, JSON.stringify(tasks));
    } catch (err) {
      console.error("[MockTaskRepository] Failed to save tasks to localStorage:", err);
    }
  }

  async getCustomLists(): Promise<CustomList[]> {
    if (!this.isBrowser()) return initialCustomLists;

    try {
      const stored = localStorage.getItem(STORAGE_KEY_LISTS_V2);
      if (!stored) {
        this.saveCustomLists(initialCustomLists);
        return initialCustomLists;
      }

      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) {
        console.warn("[MockTaskRepository] Malformed lists data in localStorage. Resetting to fixtures.");
        this.saveCustomLists(initialCustomLists);
        return initialCustomLists;
      }

      // Validate schema of custom list records
      const validLists = parsed.filter(
        (l): l is CustomList =>
          Boolean(l) &&
          typeof l === "object" &&
          typeof l.id === "string" &&
          l.id.trim().length > 0 &&
          typeof l.name === "string" &&
          l.name.trim().length > 0
      );

      return validLists;
    } catch (err) {
      console.warn("[MockTaskRepository] Error reading custom lists from storage:", err);
      return initialCustomLists;
    }
  }

  async saveCustomLists(lists: CustomList[]): Promise<void> {
    if (!this.isBrowser()) return;
    try {
      localStorage.setItem(STORAGE_KEY_LISTS_V2, JSON.stringify(lists));
    } catch (err) {
      console.error("[MockTaskRepository] Failed to save custom lists to localStorage:", err);
    }
  }

  async createTask(task: Task): Promise<Task> {
    const tasks = await this.getTasks();
    const updated = [task, ...tasks];
    await this.saveTasks(updated);
    return task;
  }

  async updateTask(id: string, updates: Partial<Task>): Promise<Task> {
    const tasks = await this.getTasks();
    let updatedTask: Task | undefined;
    const updated = tasks.map((t) => {
      if (t.id === id) {
        updatedTask = { ...t, ...updates, updatedAt: new Date().toISOString() };
        return updatedTask;
      }
      return t;
    });
    if (!updatedTask) throw new Error(`Task ${id} not found`);
    await this.saveTasks(updated);
    return updatedTask;
  }

  async deleteTask(id: string): Promise<void> {
    const tasks = await this.getTasks();
    const updated = tasks.filter((t) => t.id !== id);
    await this.saveTasks(updated);
  }

  async createCustomList(list: CustomList): Promise<CustomList> {
    const lists = await this.getCustomLists();
    const updated = [...lists, list];
    await this.saveCustomLists(updated);
    return list;
  }

  async updateCustomList(id: string, updates: Partial<CustomList>): Promise<CustomList> {
    const lists = await this.getCustomLists();
    let updatedList: CustomList | undefined;
    const updated = lists.map((l) => {
      if (l.id === id) {
        updatedList = { ...l, ...updates };
        return updatedList;
      }
      return l;
    });
    if (!updatedList) throw new Error(`List ${id} not found`);
    await this.saveCustomLists(updated);
    return updatedList;
  }

  async deleteCustomList(listId: string): Promise<void> {
    const lists = await this.getCustomLists();
    const tasks = await this.getTasks();
    const updatedLists = lists.filter((l) => l.id !== listId);
    const updatedTasks = tasks.map((t) => (t.listId === listId ? { ...t, listId: "inbox" } : t));
    await this.saveCustomLists(updatedLists);
    await this.saveTasks(updatedTasks);
  }

  async resetToFixtures(): Promise<{ tasks: Task[]; lists: CustomList[] }> {
    if (this.isBrowser()) {
      try {
        localStorage.removeItem(STORAGE_KEY_TASKS_V2);
        localStorage.removeItem(STORAGE_KEY_LISTS_V2);
      } catch (err) {
        console.warn("[MockTaskRepository] Error clearing localStorage:", err);
      }
    }
    return {
      tasks: initialTasks,
      lists: initialCustomLists,
    };
  }

  async saveOccurrence(occurrence: import("@/domain/types").TaskOccurrence): Promise<void> {
    const tasks = await this.getTasks();
    const updated = tasks.map((t) => {
      if (t.id === occurrence.taskId) {
        const existingOccs = t.occurrences || [];
        const filtered = existingOccs.filter((o) => o.occurrenceDate !== occurrence.occurrenceDate);
        return { ...t, occurrences: [...filtered, occurrence] };
      }
      return t;
    });
    await this.saveTasks(updated);
  }

  async deleteOccurrence(taskId: string, occurrenceDate: string): Promise<void> {
    const tasks = await this.getTasks();
    const updated = tasks.map((t) => {
      if (t.id === taskId) {
        const existingOccs = t.occurrences || [];
        const filtered = existingOccs.filter((o) => o.occurrenceDate !== occurrenceDate);
        return { ...t, occurrences: filtered };
      }
      return t;
    });
    await this.saveTasks(updated);
  }
}

export const mockTaskRepository = new MockTaskRepository();
