import { SupabaseClient } from "@supabase/supabase-js";
import { ITaskRepository } from "@/services/contracts/task-repository";
import { Task, CustomList, TaskOccurrence, RecurrenceFrequency, RecurrenceEndType } from "@/domain/types";
import { 
  rowToTask, 
  taskToRow, 
  rowToCustomList, 
  customListToRow, 
  DatabaseTaskRow, 
  DatabaseSubtaskRow, 
  DatabaseTaskListRow 
} from "./mappers";
import { generateUUID } from "@/lib/uuid";

interface DbRecurrenceRuleRow {
  id: string;
  task_id: string;
  user_id: string;
  frequency: RecurrenceFrequency;
  interval_val: number;
  days_of_week?: number[] | null;
  day_of_month?: number | null;
  month_of_year?: number | null;
  end_type: RecurrenceEndType;
  end_date?: string | null;
  end_count?: number | null;
}

export class SupabaseTaskRepository implements ITaskRepository {
  private client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  private async getUserId(): Promise<string | null> {
    const { data: { user } } = await this.client.auth.getUser();
    return user?.id || null;
  }

  /**
   * Retrieves all user tasks with full pagination support beyond 500 tasks.
   */
  async getTasks(): Promise<Task[]> {
    const userId = await this.getUserId();
    if (!userId) {
      console.warn("[SupabaseTaskRepository] No authenticated user session found.");
      return [];
    }

    try {
      const pageSize = 500;
      let from = 0;
      let allTaskRows: (DatabaseTaskRow & { subtasks?: DatabaseSubtaskRow[] })[] = [];
      let hasMore = true;

      while (hasMore) {
        const { data: taskRows, error: tasksError } = await this.client
          .from("tasks")
          .select("*, subtasks(*)")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .range(from, from + pageSize - 1);

        if (tasksError) {
          console.error("[SupabaseTaskRepository] Error fetching tasks page:", tasksError.message);
          throw tasksError;
        }

        if (!taskRows || taskRows.length === 0) {
          hasMore = false;
        } else {
          allTaskRows = allTaskRows.concat(taskRows);
          if (taskRows.length < pageSize) {
            hasMore = false;
          } else {
            from += pageSize;
          }
        }
      }

      // Fetch recurrence rules and occurrences in parallel to enrich recurring tasks
      const [{ data: rulesData }, { data: occurrencesData }] = await Promise.all([
        this.client.from("recurrence_rules").select("*").eq("user_id", userId),
        this.client.from("task_occurrences").select("*").eq("user_id", userId),
      ]);

      const rulesMap = new Map<string, DbRecurrenceRuleRow>();
      ((rulesData as DbRecurrenceRuleRow[]) || []).forEach((r) => rulesMap.set(r.task_id, r));

      const occurrencesMap = new Map<string, TaskOccurrence[]>();
      (occurrencesData || []).forEach((occ) => {
        const list = occurrencesMap.get(occ.task_id) || [];
        list.push({
          id: occ.id,
          taskId: occ.task_id,
          userId: occ.user_id,
          occurrenceDate: occ.occurrence_date,
          dueTime: occ.due_time || undefined,
          completed: Boolean(occ.completed),
          completedAt: occ.completed_at || undefined,
          skipped: Boolean(occ.skipped),
          titleOverride: occ.title_override || undefined,
          createdAt: occ.created_at,
          updatedAt: occ.updated_at,
        });
        occurrencesMap.set(occ.task_id, list);
      });

      return allTaskRows.map((row) => {
        const task = rowToTask(row, row.subtasks || []);
        const rule = rulesMap.get(row.id);
        if (rule) {
          task.isRecurring = true;
          task.recurrenceRule = {
            id: rule.id,
            taskId: rule.task_id,
            frequency: rule.frequency,
            interval: rule.interval_val,
            daysOfWeek: rule.days_of_week || undefined,
            dayOfMonth: rule.day_of_month || undefined,
            monthOfYear: rule.month_of_year || undefined,
            endType: rule.end_type,
            endDate: rule.end_date || undefined,
            endCount: rule.end_count || undefined,
          };
        }
        const occs = occurrencesMap.get(row.id);
        if (occs && occs.length > 0) {
          task.occurrences = occs;
        }
        return task;
      });
    } catch (err) {
      console.error("[SupabaseTaskRepository] Failed to retrieve tasks from Supabase:", err);
      throw err;
    }
  }

  private subtaskPayload(subtasks: Task["subtasks"]) {
    return subtasks.map((subtask) => ({
      id: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(subtask.id)
        ? subtask.id : generateUUID(),
      title: subtask.title.trim(),
      completed: Boolean(subtask.completed),
    }));
  }

  private recurrencePayload(rule: Task["recurrenceRule"]) {
    if (!rule) return null;
    return {
      frequency: rule.frequency, interval_val: rule.interval ?? 1,
      days_of_week: rule.daysOfWeek ?? null, day_of_month: rule.dayOfMonth ?? null,
      month_of_year: rule.monthOfYear ?? null, end_type: rule.endType,
      end_date: rule.endDate ?? null, end_count: rule.endCount ?? null,
    };
  }

  private async saveAtomic(row: Record<string, unknown>, subtasks: Task["subtasks"] | undefined, create: boolean): Promise<Task> {
    const { data, error } = await this.client.rpc("save_task_atomic", {
      p_task: row,
      p_subtasks: subtasks === undefined ? null : this.subtaskPayload(subtasks),
      p_create: create,
    });
    if (error) throw error;
    if (!data) throw new Error("Database did not return the saved task.");
    const task = rowToTask(data, data.subtasks || []);
    const rule = data.recurrence_rule as DbRecurrenceRuleRow | null;
    if (rule) task.recurrenceRule = {
      id: rule.id, taskId: rule.task_id, frequency: rule.frequency, interval: rule.interval_val,
      daysOfWeek: rule.days_of_week ?? undefined, dayOfMonth: rule.day_of_month ?? undefined,
      monthOfYear: rule.month_of_year ?? undefined, endType: rule.end_type,
      endDate: rule.end_date ?? undefined, endCount: rule.end_count ?? undefined,
    };
    return task;
  }

  async createTask(task: Task): Promise<Task> {
    const userId = await this.getUserId();
    if (!userId) throw new Error("Authenticated session required to create task.");
    if (!task.title.trim()) throw new Error("Task title cannot be empty or whitespace only.");
    const row: Record<string, unknown> = { ...taskToRow({ ...task, title: task.title.trim() }, userId) };
    if (task.recurrenceRule !== undefined) row.recurrence_rule = this.recurrencePayload(task.recurrenceRule);
    return this.saveAtomic(row, task.subtasks, true);
  }

  async updateTask(id: string, updates: Partial<Task>): Promise<Task> {
    if (!await this.getUserId()) throw new Error("Authenticated session required to update task.");
    const row: Record<string, unknown> = { id };
    const fields: Partial<Record<keyof Task, string>> = {
      description: "description", priority: "priority", isImportant: "is_important", inMyDay: "in_my_day",
      listId: "list_id", isAllDay: "is_all_day", startDate: "start_date", startTime: "start_time",
      dueDate: "due_date", dueTime: "due_time", endDate: "end_date", endTime: "end_time",
      crossesMidnight: "crosses_midnight", durationMinutes: "duration_minutes", repeat: "recurrence",
      reminder: "reminder_setting", timezone: "timezone", isRecurring: "is_recurring",
      reminderOffset: "reminder_offset", reminderChannel: "reminder_channel",
    };
    // Explicit own-property checks permit clearing optional dates using undefined.
    for (const [domainKey, column] of Object.entries(fields)) {
      if (Object.prototype.hasOwnProperty.call(updates, domainKey)) {
        row[column] = updates[domainKey as keyof Task] ?? null;
      }
    }
    if (updates.title !== undefined) {
      if (!updates.title.trim()) throw new Error("Task title cannot be empty or whitespace only.");
      row.title = updates.title.trim();
    }
    if (updates.completed !== undefined) {
      row.completed = updates.completed;
      row.completed_at = updates.completed ? (updates.completedAt || new Date().toISOString()) : null;
    }
    if (updates.recurrenceRule !== undefined) row.recurrence_rule = this.recurrencePayload(updates.recurrenceRule);
    return this.saveAtomic(row, updates.subtasks, false);
  }

  async deleteTask(id: string): Promise<void> {
    if (!await this.getUserId()) throw new Error("Authenticated session required to delete task.");
    const { error } = await this.client.rpc("delete_task_atomic", { p_task_id: id });
    if (error) throw error;
  }

  async getCustomLists(): Promise<CustomList[]> {
    const userId = await this.getUserId();
    if (!userId) {
      return [];
    }

    try {
      const { data, error } = await this.client
        .from("task_lists")
        .select("*")
        .eq("user_id", userId)
        .order("sort_order", { ascending: true });

      if (error) {
        console.error("[SupabaseTaskRepository] Error fetching task lists:", error.message);
        throw error;
      }

      if (!data || data.length === 0) {
        return [];
      }

      return data.map((row: DatabaseTaskListRow) => rowToCustomList(row));
    } catch (err) {
      console.error("[SupabaseTaskRepository] Failed to retrieve custom lists from Supabase:", err);
      throw err;
    }
  }

  async createCustomList(list: CustomList): Promise<CustomList> {
    const userId = await this.getUserId();
    if (!userId) throw new Error("Authenticated session required to create custom list.");

    const row = customListToRow(list, userId, 0);
    const { data, error } = await this.client
      .from("task_lists")
      .insert(row)
      .select()
      .single();

    if (error) {
      console.error("[SupabaseTaskRepository] Error creating custom list:", error.message);
      throw error;
    }

    return rowToCustomList(data);
  }

  async updateCustomList(id: string, updates: Partial<CustomList>): Promise<CustomList> {
    const userId = await this.getUserId();
    if (!userId) throw new Error("Authenticated session required to update custom list.");

    const rowUpdates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (updates.name !== undefined) rowUpdates.name = updates.name.trim();
    if (updates.color !== undefined) rowUpdates.color = updates.color;
    if (updates.icon !== undefined) rowUpdates.icon = updates.icon;

    const { data, error } = await this.client
      .from("task_lists")
      .update(rowUpdates)
      .eq("id", id)
      .eq("user_id", userId)
      .select()
      .single();

    if (error) {
      console.error("[SupabaseTaskRepository] Error updating custom list:", error.message);
      throw error;
    }

    return rowToCustomList(data);
  }

  async saveTasks(tasks: Task[]): Promise<void> {
    if (!await this.getUserId()) throw new Error("Authenticated session required to save tasks.");
    // Preserve the legacy bulk API while each parent/children unit is atomic.
    for (const task of tasks) {
      const { data, error } = await this.client.from("tasks").select("id").eq("id", task.id).maybeSingle();
      if (error) throw error;
      if (data) await this.updateTask(task.id, task);
      else await this.createTask(task);
    }
  }

  async saveCustomLists(lists: CustomList[]): Promise<void> {
    const userId = await this.getUserId();
    if (!userId) return;

    try {
      for (let idx = 0; idx < lists.length; idx++) {
        const row = customListToRow(lists[idx], userId, idx);
        const { error } = await this.client
          .from("task_lists")
          .upsert(row, { onConflict: "id" });
        if (error) throw error;
      }
    } catch (err) {
      console.error("[SupabaseTaskRepository] Failed to save custom lists:", err);
      throw err;
    }
  }

  /**
   * Deletes a custom list atomically using the secured stored procedure.
   * Eliminates unsafe non-atomic fallbacks.
   */
  async deleteCustomList(listId: string): Promise<void> {
    const userId = await this.getUserId();
    if (!userId) throw new Error("Authenticated session required to delete custom list.");

    const { error: rpcError } = await this.client.rpc("delete_custom_list_and_reassign_tasks", {
      p_list_id: listId,
      p_user_id: userId,
    });

    if (rpcError) {
      console.error("[SupabaseTaskRepository] Atomic delete_custom_list RPC failed:", rpcError.message);
      throw new Error(`Failed to delete custom list atomically: ${rpcError.message}`);
    }
  }

  async resetToFixtures(): Promise<{ tasks: Task[]; lists: CustomList[] }> {
    // Demo reset is implemented by MockTaskRepository. Never replace account data with fixtures.
    throw new Error("Reset to demo fixtures is unavailable for authenticated accounts.");
  }

  /**
   * Persists an individual task occurrence completion/override.
   */
  async saveOccurrence(occurrence: import("@/domain/types").TaskOccurrence): Promise<void> {
    const userId = await this.getUserId();
    if (!userId) throw new Error("Authenticated session required.");

    const { error } = await this.client
      .from("task_occurrences")
      .upsert({
        id: occurrence.id,
        task_id: occurrence.taskId,
        user_id: userId,
        occurrence_date: occurrence.occurrenceDate,
        due_time: occurrence.dueTime || null,
        completed: Boolean(occurrence.completed),
        completed_at: occurrence.completedAt || null,
        skipped: Boolean(occurrence.skipped),
        title_override: occurrence.titleOverride || null,
        updated_at: new Date().toISOString(),
      }, { onConflict: "task_id,occurrence_date" });

    if (error) {
      console.error("[SupabaseTaskRepository] Error saving task occurrence:", error.message);
      throw error;
    }
  }

  /**
   * Deletes a recorded occurrence record.
   */
  async deleteOccurrence(taskId: string, occurrenceDate: string): Promise<void> {
    const userId = await this.getUserId();
    if (!userId) return;

    await this.client
      .from("task_occurrences")
      .delete()
      .eq("task_id", taskId)
      .eq("user_id", userId)
      .eq("occurrence_date", occurrenceDate);
  }
}
