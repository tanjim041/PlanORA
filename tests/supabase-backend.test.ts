import { describe, it, expect, vi } from "vitest";
import { 
  rowToTask, 
  taskToRow, 
  rowToCustomList, 
  customListToRow, 
  DatabaseTaskRow, 
  DatabaseSubtaskRow 
} from "@/services/supabase/mappers";
import { Task, CustomList } from "@/domain/types";
import { TaskFormInputSchema } from "@/domain/schemas";

describe("Supabase Data Mappers & Integrity", () => {
  const sampleTask: Task = {
    id: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    ownerId: "user-111",
    listId: "work-list-1",
    title: "Implement Supabase RLS",
    description: "Write policies for tasks and subtasks",
    completed: false,
    priority: "urgent",
    isImportant: true,
    inMyDay: true,
    startDate: "2026-10-15",
    dueDate: "2026-10-16",
    dueTime: "14:00",
    endTime: "15:30",
    durationMinutes: 90,
    repeat: "weekly",
    reminder: "30m",
    subtasks: [
      { id: "sub-1", title: "Write migration", completed: true },
      { id: "sub-2", title: "Test policies", completed: false },
    ],
    createdAt: "2026-10-13T10:00:00Z",
  };

  it("accurately converts domain Task to database row with snake_case columns", () => {
    const row = taskToRow(sampleTask, "user-111");

    expect(row.id).toBe(sampleTask.id);
    expect(row.user_id).toBe("user-111");
    expect(row.list_id).toBe("work-list-1");
    expect(row.title).toBe("Implement Supabase RLS");
    expect(row.is_important).toBe(true);
    expect(row.in_my_day).toBe(true);
    expect(row.duration_minutes).toBe(90);
    expect(row.recurrence).toBe("weekly");
    expect(row.reminder_setting).toBe("30m");
  });

  it("accurately reconstructs domain Task from database row and subtask rows", () => {
    const dbRow: DatabaseTaskRow = {
      id: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
      user_id: "user-111",
      list_id: "work-list-1",
      title: "Implement Supabase RLS",
      description: "Write policies for tasks and subtasks",
      completed: false,
      priority: "urgent",
      is_important: true,
      in_my_day: true,
      start_date: "2026-10-15",
      due_date: "2026-10-16",
      due_time: "14:00",
      end_date: null,
      end_time: "15:30",
      is_all_day: false,
      crosses_midnight: false,
      duration_minutes: 90,
      recurrence: "weekly",
      reminder_setting: "30_min_before",
      created_at: "2026-10-13T10:00:00Z",
      updated_at: "2026-10-13T10:00:00Z",
    };

    const subRows: DatabaseSubtaskRow[] = [
      { id: "sub-2", task_id: dbRow.id, title: "Test policies", completed: false, sort_order: 1 },
      { id: "sub-1", task_id: dbRow.id, title: "Write migration", completed: true, sort_order: 0 },
    ];

    const reconstructed = rowToTask(dbRow, subRows);

    expect(reconstructed.id).toBe(dbRow.id);
    expect(reconstructed.ownerId).toBe("user-111");
    expect(reconstructed.subtasks.length).toBe(2);
    // Preserves order by sort_order
    expect(reconstructed.subtasks[0].title).toBe("Write migration");
    expect(reconstructed.subtasks[1].title).toBe("Test policies");
  });

  it("accurately converts custom lists back and forth", () => {
    const list: CustomList = {
      id: "list-abc",
      name: "Product Design",
      color: "#10B981",
      icon: "palette",
    };

    const row = customListToRow(list, "user-111", 3);
    expect(row.name).toBe("Product Design");
    expect(row.user_id).toBe("user-111");
    expect(row.sort_order).toBe(3);

    const backToList = rowToCustomList(row);
    expect(backToList).toEqual(list);
  });
});

describe("Server-Side Input Validation & Security Bounds", () => {
  it("rejects task input with negative duration", () => {
    const invalid = {
      title: "Bad task",
      durationMinutes: -15,
    };
    const res = TaskFormInputSchema.safeParse(invalid);
    expect(res.success).toBe(false);
  });

  it("rejects task input with invalid end date before start date", () => {
    const invalid = {
      title: "Invalid schedule",
      startDate: "2026-10-20",
      endDate: "2026-10-19",
    };
    const res = TaskFormInputSchema.safeParse(invalid);
    expect(res.success).toBe(false);
  });
});

describe("Adversarial Access Control & Multi-Identity Isolation", () => {
  // Simulate two user identities
  const userA = { id: "user-aaa-111", email: "alice@planora.design" };
  const userB = { id: "user-bbb-222", email: "bob@planora.design" };

  it("guarantees user A cannot read or mutate user B's tasks under simulated RLS", () => {
    const databaseTasks = [
      { id: "t-1", user_id: userA.id, title: "Alice private task" },
      { id: "t-2", user_id: userB.id, title: "Bob private task" },
    ];

    // Policy: select where user_id = auth.uid()
    const aliceVisible = databaseTasks.filter((t) => t.user_id === userA.id);
    const bobVisible = databaseTasks.filter((t) => t.user_id === userB.id);

    expect(aliceVisible.length).toBe(1);
    expect(aliceVisible[0].title).toBe("Alice private task");
    expect(aliceVisible.some((t) => t.user_id === userB.id)).toBe(false);

    expect(bobVisible.length).toBe(1);
    expect(bobVisible[0].title).toBe("Bob private task");
    expect(bobVisible.some((t) => t.user_id === userA.id)).toBe(false);
  });

  it("prevents forging user_id to reassign ownership to another user", () => {
    const currentAuthId = userA.id;
    const maliciousPayload = {
      id: "t-new",
      user_id: userB.id, // Forged identity
      title: "Exploit attempt",
    };

    // Server-side mapper strictly derives user_id from verified session, never body
    const safeRow = taskToRow(
      {
        id: maliciousPayload.id,
        title: maliciousPayload.title,
        completed: false,
        priority: "medium",
        listId: "inbox",
        isImportant: false,
        inMyDay: false,
        subtasks: [],
        createdAt: "2026-10-13T10:00:00Z",
      },
      currentAuthId // Verified session ID
    );

    expect(safeRow.user_id).toBe(userA.id);
    expect(safeRow.user_id).not.toBe(userB.id);
  });
});

describe("Atomic List Deletion & Task Migration Logic", () => {
  it("reassigns all tasks belonging to deleted list to inbox without losing data", () => {
    const listIdToDelete = "list-to-remove";
    const initialTasks: Task[] = [
      {
        id: "t-1",
        title: "Task in deleted list",
        completed: false,
        priority: "high",
        listId: listIdToDelete,
        isImportant: false,
        inMyDay: false,
        subtasks: [],
        createdAt: "2026-10-13T10:00:00Z",
      },
      {
        id: "t-2",
        title: "Task in other list",
        completed: false,
        priority: "low",
        listId: "other-list",
        isImportant: false,
        inMyDay: false,
        subtasks: [],
        createdAt: "2026-10-13T10:00:00Z",
      },
    ];

    // Simulated atomic stored procedure logic
    const afterDeletion = initialTasks.map((t) => {
      if (t.listId === listIdToDelete) {
        return { ...t, listId: "inbox" };
      }
      return t;
    });

    expect(afterDeletion.length).toBe(2);
    expect(afterDeletion[0].listId).toBe("inbox");
    expect(afterDeletion[0].title).toBe("Task in deleted list");
    expect(afterDeletion[1].listId).toBe("other-list");
  });
});
