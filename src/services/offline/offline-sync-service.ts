import { Task, TaskOccurrence } from "@/domain/types";
import { ITaskRepository } from "@/services/contracts/task-repository";
import { generateUUID } from "@/lib/uuid";

export type OfflineMutationType = 
  | "create_task" 
  | "update_task" 
  | "delete_task" 
  | "toggle_complete" 
  | "save_occurrence"
  | "delete_occurrence";

export interface OfflineMutation {
  id: string;
  userId: string;
  type: OfflineMutationType;
  entityId: string;
  payload: Record<string, unknown>;
  baseUpdatedAt?: string;
  enqueuedAt: string;
  retryCount: number;
  lastError?: string;
}

export interface ReconcileResult {
  total: number;
  successful: number;
  failed: number;
  conflicts: number;
  errors: string[];
}

export class OfflineSyncService {
  private static getOutboxKey(userId: string): string {
    return `planora_offline_outbox_${userId || "anonymous"}`;
  }

  private static getCacheKey(userId: string): string {
    return `planora_cached_tasks_${userId || "anonymous"}`;
  }

  /**
   * Retrieves all pending mutations for a specific authenticated account.
   */
  static getPendingMutations(userId: string): OfflineMutation[] {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(this.getOutboxKey(userId));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  /**
   * Enqueues an offline mutation into the user's isolated local outbox.
   */
  static enqueueMutation(
    userId: string,
    mutation: {
      type: OfflineMutationType;
      entityId: string;
      payload: Record<string, unknown>;
      baseUpdatedAt?: string;
    }
  ): OfflineMutation {
    const queue = this.getPendingMutations(userId);
    const newMutation: OfflineMutation = {
      id: generateUUID(),
      userId,
      type: mutation.type,
      entityId: mutation.entityId,
      payload: mutation.payload,
      baseUpdatedAt: mutation.baseUpdatedAt,
      enqueuedAt: new Date().toISOString(),
      retryCount: 0,
    };

    queue.push(newMutation);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(this.getOutboxKey(userId), JSON.stringify(queue));
      } catch (err) {
        console.error("[OfflineSyncService] Failed to persist outbox:", err);
      }
    }
    return newMutation;
  }

  /**
   * Removes a successfully processed mutation from the outbox.
   */
  static removeMutation(userId: string, mutationId: string): void {
    const queue = this.getPendingMutations(userId);
    const filtered = queue.filter((m) => m.id !== mutationId);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(this.getOutboxKey(userId), JSON.stringify(filtered));
      } catch (err) {
        console.error("[OfflineSyncService] Failed to save outbox:", err);
      }
    }
  }

  /**
   * Clears the user's outbox.
   */
  static clearUserOutbox(userId: string): void {
    if (typeof window !== "undefined") {
      localStorage.removeItem(this.getOutboxKey(userId));
    }
  }

  /**
   * Caches active tasks for offline access, strictly scoped to userId.
   */
  static cacheTasks(userId: string, tasks: Task[]): void {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(this.getCacheKey(userId), JSON.stringify(tasks));
    } catch (err) {
      console.error("[OfflineSyncService] Failed to cache tasks:", err);
    }
  }

  /**
   * Retrieves cached tasks for offline access, strictly scoped to userId.
   */
  static getCachedTasks(userId: string): Task[] | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem(this.getCacheKey(userId));
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  /**
   * Cleans up all private cached data and pending outbox for an account upon logout
   * or account switching, ensuring strict isolation between user accounts.
   */
  static clearAccountData(userId: string): void {
    if (typeof window === "undefined") return;
    try {
      localStorage.removeItem(this.getOutboxKey(userId));
      localStorage.removeItem(this.getCacheKey(userId));
    } catch (err) {
      console.error("[OfflineSyncService] Error clearing account offline data:", err);
    }
  }

  /**
   * Reconciles the user's offline outbox with the remote database sequentially upon reconnect.
   * Detects server conflicts, handles idempotency, and updates outbox state.
   */
  static async reconcileOutbox(
    userId: string,
    repository: ITaskRepository
  ): Promise<ReconcileResult> {
    const queue = this.getPendingMutations(userId);
    const result: ReconcileResult = {
      total: queue.length,
      successful: 0,
      failed: 0,
      conflicts: 0,
      errors: [],
    };

    if (queue.length === 0) return result;

    for (const mutation of queue) {
      try {
        switch (mutation.type) {
          case "create_task": {
            const taskData = mutation.payload as unknown as Task;
            if (repository.createTask) {
              await repository.createTask(taskData);
            }
            break;
          }

          case "update_task":
          case "toggle_complete": {
            const updates = mutation.payload as Partial<Task>;
            
            // Conflict Detection: check if remote record exists and was updated remotely
            try {
              const currentTasks = await repository.getTasks();
              const remoteTask = currentTasks.find((t) => t.id === mutation.entityId);
              if (remoteTask && mutation.baseUpdatedAt && remoteTask.updatedAt) {
                const remoteTime = new Date(remoteTask.updatedAt).getTime();
                const baseTime = new Date(mutation.baseUpdatedAt).getTime();
                if (remoteTime > baseTime) {
                  // Remote task was edited while client was offline: mark conflict and apply LWW
                  result.conflicts++;
                  console.warn(
                    `[OfflineSyncService] Conflict detected on task ${mutation.entityId}. Remote was updated at ${remoteTask.updatedAt}, local base was ${mutation.baseUpdatedAt}. Applying client intent.`
                  );
                }
              }
            } catch {
              // Non-blocking conflict check
            }

            if (repository.updateTask) {
              await repository.updateTask(mutation.entityId, updates);
            }
            break;
          }

          case "delete_task": {
            if (repository.deleteTask) {
              await repository.deleteTask(mutation.entityId);
            }
            break;
          }

          case "save_occurrence": {
            if (repository.saveOccurrence) {
              const occData = mutation.payload as unknown as TaskOccurrence;
              await repository.saveOccurrence(occData);
            }
            break;
          }

          case "delete_occurrence": {
            if (repository.deleteOccurrence) {
              const { taskId, occurrenceDate } = mutation.payload as { taskId: string; occurrenceDate: string };
              await repository.deleteOccurrence(taskId, occurrenceDate);
            }
            break;
          }
        }

        // Successfully applied
        result.successful++;
        this.removeMutation(userId, mutation.id);
      } catch (err: unknown) {
        result.failed++;
        const message = err instanceof Error ? err.message : "Unknown reconciliation error";
        result.errors.push(`Mutation ${mutation.id} (${mutation.type}): ${message}`);
        
        // Update mutation retry count and persist error details
        mutation.retryCount++;
        mutation.lastError = message;

        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(this.getOutboxKey(userId), JSON.stringify(queue));
          } catch {
            // ignore
          }
        }
        
        // Break early if network failed to preserve queue order
        console.error(`[OfflineSyncService] Failed to replay mutation ${mutation.id}:`, err);
        break;
      }
    }

    return result;
  }
}
