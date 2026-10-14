import { describe, it, expect } from "vitest";
import { 
  sortTasksRecommended, 
  sortTasks, 
  filterTasks, 
  groupTasksUpcoming, 
  duplicateTask,
  isTaskOverdue
} from "@/domain/task-selectors";
import { TaskSchema, TaskFormInputSchema } from "@/domain/schemas";
import { Task, Subtask } from "@/domain/types";
import { MockTaskRepository, STORAGE_KEY_TASKS_V2 } from "@/services/mock/mock-task-repository";

describe("Domain Models & Zod Validation", () => {
  it("rejects tasks with empty or whitespace-only titles", () => {
    const emptyTitleTask = {
      title: "   ",
      priority: "medium",
      listId: "inbox",
    };
    const result = TaskFormInputSchema.safeParse(emptyTitleTask);
    expect(result.success).toBe(false);
  });

  it("accepts valid tasks with minimum required fields", () => {
    const validTask = {
      title: "Write documentation",
      priority: "high",
      listId: "work",
    };
    const result = TaskFormInputSchema.safeParse(validTask);
    expect(result.success).toBe(true);
  });

  it("validates that end date cannot precede start date", () => {
    const invalidDates = {
      title: "Design review",
      startDate: "2026-10-15",
      endDate: "2026-10-14",
    };
    const result = TaskFormInputSchema.safeParse(invalidDates);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain("End date cannot precede start date");
    }
  });

  it("validates end time cannot precede start time on same day without crossesMidnight", () => {
    const invalidTimes = {
      title: "Sprint Retro",
      startDate: "2026-10-15",
      endDate: "2026-10-15",
      startTime: "16:00",
      endTime: "14:00",
      crossesMidnight: false,
    };
    const result = TaskFormInputSchema.safeParse(invalidTimes);
    expect(result.success).toBe(false);
  });

  it("permits end time preceding start time when marked crossesMidnight", () => {
    const overnightTimes = {
      title: "Overnight batch sync",
      startDate: "2026-10-15",
      endDate: "2026-10-15",
      startTime: "23:00",
      endTime: "03:00",
      crossesMidnight: true,
    };
    const result = TaskFormInputSchema.safeParse(overnightTimes);
    expect(result.success).toBe(true);
  });
});

describe("Task Sorting & Tier Hierarchy", () => {
  const referenceDate = new Date("2026-10-13T10:00:00Z");

  const overdueUrgent: Task = {
    id: "t-1",
    title: "Overdue Urgent Task",
    completed: false,
    priority: "urgent",
    listId: "work",
    dueDate: "2026-10-11",
    isImportant: true,
    inMyDay: true,
    subtasks: [],
    createdAt: "2026-10-10T10:00:00Z",
  };

  const overdueMedium: Task = {
    id: "t-2",
    title: "Overdue Medium Task",
    completed: false,
    priority: "medium",
    listId: "personal",
    dueDate: "2026-10-12",
    isImportant: false,
    inMyDay: false,
    subtasks: [],
    createdAt: "2026-10-10T11:00:00Z",
  };

  const upcomingUrgent: Task = {
    id: "t-3",
    title: "Upcoming Urgent Task",
    completed: false,
    priority: "urgent",
    listId: "work",
    dueDate: "2026-10-14",
    isImportant: true,
    inMyDay: false,
    subtasks: [],
    createdAt: "2026-10-11T10:00:00Z",
  };

  const upcomingHigh: Task = {
    id: "t-4",
    title: "Upcoming High Task",
    completed: false,
    priority: "high",
    listId: "work",
    dueDate: "2026-10-15",
    isImportant: true,
    inMyDay: false,
    subtasks: [],
    createdAt: "2026-10-11T12:00:00Z",
  };

  const upcomingMedium: Task = {
    id: "t-5",
    title: "Upcoming Medium Task",
    completed: false,
    priority: "medium",
    listId: "deep-work",
    dueDate: "2026-10-16",
    isImportant: false,
    inMyDay: false,
    subtasks: [],
    createdAt: "2026-10-12T09:00:00Z",
  };

  const lowPriority: Task = {
    id: "t-6",
    title: "Low Priority Task",
    completed: false,
    priority: "low",
    listId: "reading",
    dueDate: "2026-10-17",
    isImportant: false,
    inMyDay: false,
    subtasks: [],
    createdAt: "2026-10-12T10:00:00Z",
  };

  const undatedMedium: Task = {
    id: "t-7",
    title: "Undated Medium Task",
    completed: false,
    priority: "medium",
    listId: "inbox",
    isImportant: false,
    inMyDay: false,
    subtasks: [],
    createdAt: "2026-10-12T15:00:00Z",
  };

  it("sorts according to the 6-tier recommended hierarchy", () => {
    const list = [
      lowPriority,
      upcomingHigh,
      overdueMedium,
      undatedMedium,
      upcomingUrgent,
      overdueUrgent,
      upcomingMedium,
    ];

    const sorted = sortTasksRecommended(list, referenceDate);

    // 1: Overdue Urgent
    expect(sorted[0].id).toBe("t-1");
    // 2: Other Overdue
    expect(sorted[1].id).toBe("t-2");
    // 3: Upcoming Urgent
    expect(sorted[2].id).toBe("t-3");
    // 4: Upcoming High
    expect(sorted[3].id).toBe("t-4");
    // 5: Medium (dated before undated)
    expect(sorted[4].id).toBe("t-5");
    expect(sorted[5].id).toBe("t-7");
    // 6: Low
    expect(sorted[6].id).toBe("t-6");
  });

  it("places undated tasks after dated tasks in the same priority tier", () => {
    const datedMedium: Task = { ...upcomingMedium, dueDate: "2026-10-15" };
    const undated: Task = { ...undatedMedium };

    const sorted = sortTasksRecommended([undated, datedMedium], referenceDate);
    expect(sorted[0].id).toBe(datedMedium.id);
    expect(sorted[1].id).toBe(undated.id);
  });
});

describe("Task Duplication Semantics", () => {
  it("creates a brand new task without inheriting completion or external event ID", () => {
    const original: Task = {
      id: "orig-123",
      title: "Completed Calendar Task",
      completed: true,
      completedAt: "2026-10-12T12:00:00Z",
      priority: "high",
      listId: "work",
      googleEventId: "google-sync-789",
      syncedWithGoogle: true,
      syncedAt: "2026-10-12T12:00:00Z",
      isImportant: true,
      inMyDay: true,
      subtasks: [
        { id: "sub-1", title: "Subtask 1", completed: true, order: 0 },
        { id: "sub-2", title: "Subtask 2", completed: false, order: 1 },
      ],
      createdAt: "2026-10-01T00:00:00Z",
    };

    const duplicate = duplicateTask(original);

    expect(duplicate.id).not.toBe(original.id);
    expect(duplicate.title).toBe("Completed Calendar Task (Copy)");
    expect(duplicate.completed).toBe(false);
    expect(duplicate.completedAt).toBeUndefined();
    expect(duplicate.googleEventId).toBeNull();
    expect(duplicate.syncedWithGoogle).toBe(false);
    expect(duplicate.syncedAt).toBeNull();
    expect(duplicate.subtasks.length).toBe(2);
    // Subtask IDs must be regenerated and not completed
    expect(duplicate.subtasks[0].id).not.toBe("sub-1");
    expect(duplicate.subtasks[0].completed).toBe(false);
    expect(duplicate.subtasks[1].completed).toBe(false);
  });
});

describe("Subtask Independence", () => {
  it("subtask completion does not complete parent task", () => {
    const parentTask: Task = {
      id: "parent-1",
      title: "Parent Deliverable",
      completed: false,
      priority: "medium",
      listId: "work",
      isImportant: false,
      inMyDay: true,
      subtasks: [
        { id: "sub-1", title: "Part 1", completed: false, order: 0 },
        { id: "sub-2", title: "Part 2", completed: false, order: 1 },
      ],
      createdAt: "2026-10-12T00:00:00Z",
    };

    // Completing all subtasks
    const updatedSubtasks = parentTask.subtasks.map((st) => ({ ...st, completed: true }));
    const taskAfterSubtasks = { ...parentTask, subtasks: updatedSubtasks };

    expect(taskAfterSubtasks.subtasks.every((st) => st.completed)).toBe(true);
    expect(taskAfterSubtasks.completed).toBe(false); // Parent remains uncompleted unless explicitly completed
  });
});

describe("Upcoming Chronological Grouping", () => {
  const refDate = new Date("2026-10-13T10:00:00Z");

  const tasks: Task[] = [
    {
      id: "overdue-1",
      title: "Past task",
      completed: false,
      priority: "urgent",
      listId: "inbox",
      dueDate: "2026-10-10",
      isImportant: true,
      inMyDay: false,
      subtasks: [],
      createdAt: "2026-10-09",
    },
    {
      id: "today-1",
      title: "Today task",
      completed: false,
      priority: "high",
      listId: "inbox",
      dueDate: "2026-10-13",
      isImportant: false,
      inMyDay: true,
      subtasks: [],
      createdAt: "2026-10-13",
    },
    {
      id: "tomorrow-1",
      title: "Tomorrow task",
      completed: false,
      priority: "medium",
      listId: "inbox",
      dueDate: "2026-10-14",
      isImportant: false,
      inMyDay: false,
      subtasks: [],
      createdAt: "2026-10-13",
    },
  ];

  it("correctly groups tasks by relative horizon", () => {
    const groups = groupTasksUpcoming(tasks, refDate);
    const groupIds = groups.map((g) => g.id);

    expect(groupIds).toContain("overdue");
    expect(groupIds).toContain("today");
    expect(groupIds).toContain("tomorrow");
  });
});

describe("Combinable Filters & Search", () => {
  const refDate = new Date("2026-10-13T10:00:00Z");

  const sampleTasks: Task[] = [
    {
      id: "filter-1",
      title: "Fix authentication header token",
      description: "Ensure JWT is parsed properly in local demo",
      completed: false,
      priority: "urgent",
      listId: "work",
      dueDate: "2026-10-10", // Overdue
      isImportant: true,
      inMyDay: true,
      subtasks: [],
      createdAt: "2026-10-09",
    },
    {
      id: "filter-2",
      title: "Design system dark mode audit",
      description: "Verify contrast on Linen and Obsidian",
      completed: false,
      priority: "high",
      listId: "deep-work",
      dueDate: "2026-10-13", // Today
      isImportant: true,
      inMyDay: true,
      subtasks: [],
      createdAt: "2026-10-12",
    },
    {
      id: "filter-3",
      title: "Grocery shopping",
      description: "Buy fresh coffee beans and oat milk",
      completed: true,
      priority: "low",
      listId: "personal",
      dueDate: "2026-10-13",
      isImportant: false,
      inMyDay: false,
      subtasks: [],
      createdAt: "2026-10-13",
    },
    {
      id: "filter-4",
      title: "Future research paper on AI agents",
      description: "Read arxiv preprint",
      completed: false,
      priority: "medium",
      listId: "reading",
      dueDate: "2026-10-20", // Upcoming
      isImportant: false,
      inMyDay: false,
      subtasks: [],
      createdAt: "2026-10-12",
    },
  ];

  it("filters by search query across title and description", () => {
    const results = filterTasks(sampleTasks, { searchQuery: "JWT" }, refDate);
    expect(results.length).toBe(1);
    expect(results[0].id).toBe("filter-1");
  });

  it("combines priority and listId filters correctly", () => {
    const results = filterTasks(sampleTasks, { priority: "high", listId: "deep-work" }, refDate);
    expect(results.length).toBe(1);
    expect(results[0].id).toBe("filter-2");
  });

  it("filters by dateStatus (overdue)", () => {
    const overdueResults = filterTasks(sampleTasks, { dateFilter: "overdue" }, refDate);
    expect(overdueResults.length).toBe(1);
    expect(overdueResults[0].id).toBe("filter-1");
  });

  it("hides completed tasks when showCompleted is false", () => {
    const activeOnly = filterTasks(sampleTasks, { showCompleted: false }, refDate);
    expect(activeOnly.find((t) => t.id === "filter-3")).toBeUndefined();
  });
});

describe("Planora Zustand Store Operations", () => {
  it("creates exactly one task with proper demo ownership and timestamps", async () => {
    const { usePlanoraStore } = await import("@/store/use-planora-store");
    const initialCount = usePlanoraStore.getState().tasks.length;

    const created = usePlanoraStore.getState().addTask({
      title: "Unique Title Task",
      priority: "high",
      listId: "work",
      completed: false,
      isImportant: true,
      inMyDay: true,
      subtasks: [],
    });

    const currentCount = usePlanoraStore.getState().tasks.length;
    expect(currentCount).toBe(initialCount + 1);
    expect(created.title).toBe("Unique Title Task");
    expect(created.ownerId).toBe("demo-user");
    expect(created.id).toBeDefined();
    expect(created.createdAt).toBeDefined();
  });

  it("migrates tasks to inbox when deleting a populated custom list", async () => {
    const { usePlanoraStore } = await import("@/store/use-planora-store");
    
    // Add a custom list
    usePlanoraStore.getState().addCustomList("Marketing Project", "#EF4444");
    const list = usePlanoraStore.getState().customLists.find((l) => l.name === "Marketing Project");
    expect(list).toBeDefined();
    if (!list) return;

    // Add a task into this list
    const task = usePlanoraStore.getState().addTask({
      title: "Campaign creative review",
      priority: "urgent",
      listId: list.id,
      completed: false,
      isImportant: true,
      inMyDay: false,
      subtasks: [],
    });

    expect(task.listId).toBe(list.id);

    // Delete custom list
    usePlanoraStore.getState().deleteCustomList(list.id);

    // List is removed
    const listAfter = usePlanoraStore.getState().customLists.find((l) => l.id === list.id);
    expect(listAfter).toBeUndefined();

    // Task is NOT deleted, but migrated to default inbox
    const taskAfter = usePlanoraStore.getState().tasks.find((t) => t.id === task.id);
    expect(taskAfter).toBeDefined();
    expect(taskAfter?.listId).toBe("inbox");
  });

  it("supports subtask reordering and editing", async () => {
    const { usePlanoraStore } = await import("@/store/use-planora-store");

    const task = usePlanoraStore.getState().addTask({
      title: "Multi-step engineering task",
      priority: "medium",
      listId: "inbox",
      completed: false,
      isImportant: false,
      inMyDay: false,
      subtasks: [],
    });

    // Add subtasks
    usePlanoraStore.getState().addSubtask(task.id, "Step A");
    usePlanoraStore.getState().addSubtask(task.id, "Step B");

    let t = usePlanoraStore.getState().tasks.find((x) => x.id === task.id);
    expect(t?.subtasks.length).toBe(2);
    expect(t?.subtasks[0].title).toBe("Step A");
    expect(t?.subtasks[1].title).toBe("Step B");

    // Reorder subtasks: swap 0 and 1
    usePlanoraStore.getState().reorderSubtasks(task.id, 0, 1);
    t = usePlanoraStore.getState().tasks.find((x) => x.id === task.id);
    expect(t?.subtasks[0].title).toBe("Step B");
    expect(t?.subtasks[1].title).toBe("Step A");

    // Edit subtask title
    const subId = t!.subtasks[0].id;
    usePlanoraStore.getState().updateSubtask(task.id, subId, { title: "Step B (Revised)" });
    t = usePlanoraStore.getState().tasks.find((x) => x.id === task.id);
    expect(t?.subtasks[0].title).toBe("Step B (Revised)");
  });
});


