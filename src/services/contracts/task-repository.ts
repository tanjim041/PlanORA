import { Task, CustomList } from "@/domain/types";

export interface ITaskRepository {
  getTasks(): Promise<Task[]>;
  saveTasks(tasks: Task[]): Promise<void>;
  createTask?(task: Task): Promise<Task>;
  updateTask?(id: string, updates: Partial<Task>): Promise<Task>;
  deleteTask?(id: string): Promise<void>;

  getCustomLists(): Promise<CustomList[]>;
  saveCustomLists(lists: CustomList[]): Promise<void>;
  createCustomList?(list: CustomList): Promise<CustomList>;
  updateCustomList?(id: string, updates: Partial<CustomList>): Promise<CustomList>;
  deleteCustomList?(id: string): Promise<void>;

  saveOccurrence?(occurrence: import("@/domain/types").TaskOccurrence): Promise<void>;
  deleteOccurrence?(taskId: string, occurrenceDate: string): Promise<void>;

  resetToFixtures(): Promise<{ tasks: Task[]; lists: CustomList[] }>;
}
