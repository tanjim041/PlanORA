import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { MockTaskRepository, STORAGE_KEY_TASKS_V2, STORAGE_KEY_LISTS_V2 } from "@/services/mock/mock-task-repository";
import { initialTasks, initialCustomLists } from "@/lib/initial-data";
import { Task } from "@/domain/types";

describe("Storage Resilience & Corrupted Data Recovery", () => {
  let repository: MockTaskRepository;
  let mockStorage: Record<string, string> = {};

  beforeEach(() => {
    mockStorage = {};
    repository = new MockTaskRepository();

    // Mock window and localStorage
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => mockStorage[key] ?? null,
      setItem: (key: string, val: string) => {
        mockStorage[key] = val;
      },
      removeItem: (key: string) => {
        delete mockStorage[key];
      },
      clear: () => {
        mockStorage = {};
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("seeds initial fixtures when localStorage is empty", async () => {
    const tasks = await repository.getTasks();
    expect(tasks).toEqual(initialTasks);
    expect(mockStorage[STORAGE_KEY_TASKS_V2]).toBeDefined();
  });

  it("gracefully recovers from unparseable / corrupt JSON without throwing errors", async () => {
    // Inject corrupt JSON into storage
    mockStorage[STORAGE_KEY_TASKS_V2] = "corrupted{{bad_json]]}";

    const tasks = await repository.getTasks();
    // Must fall back safely to initial fixtures
    expect(tasks).toEqual(initialTasks);
  });

  it("gracefully recovers when stored data is an object instead of an array", async () => {
    // Inject invalid shape (e.g. object instead of array of tasks)
    mockStorage[STORAGE_KEY_TASKS_V2] = JSON.stringify({ invalid: true, notAnArray: 123 });

    const tasks = await repository.getTasks();
    expect(tasks).toEqual(initialTasks);
  });

  it("persists and reads back modified tasks accurately", async () => {
    const modifiedTasks: Task[] = [
      {
        id: "test-task-1",
        title: "Verified Resilience Task",
        completed: false,
        priority: "urgent",
        listId: "inbox",
        isImportant: true,
        inMyDay: true,
        subtasks: [
          { id: "sub-1", title: "Subtask 1", completed: false }
        ],
        createdAt: "2026-10-13T01:00:00Z",
      },
    ];

    await repository.saveTasks(modifiedTasks);
    const retrieved = await repository.getTasks();
    expect(retrieved.length).toBe(1);
    expect(retrieved[0].title).toBe("Verified Resilience Task");
    expect(retrieved[0].subtasks.length).toBe(1);
  });

  it("resets workspace data cleanly when resetToFixtures is invoked", async () => {
    mockStorage[STORAGE_KEY_TASKS_V2] = JSON.stringify([{ id: "temp", title: "Temporary" }]);
    mockStorage[STORAGE_KEY_LISTS_V2] = JSON.stringify([{ id: "temp-list", name: "Temp" }]);

    const resetResult = await repository.resetToFixtures();
    expect(resetResult.tasks).toEqual(initialTasks);
    expect(resetResult.lists).toEqual(initialCustomLists);
    expect(mockStorage[STORAGE_KEY_TASKS_V2]).toBeUndefined();
    expect(mockStorage[STORAGE_KEY_LISTS_V2]).toBeUndefined();
  });

  it("recovers gracefully from corrupt custom lists storage", async () => {
    mockStorage[STORAGE_KEY_LISTS_V2] = "malformed_lists_json;;";
    const lists = await repository.getCustomLists();
    expect(lists).toEqual(initialCustomLists);
  });
});
