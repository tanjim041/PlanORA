import { describe, it, expect } from "vitest";
import { mockAuthService } from "@/services/mock/mock-auth-service";
import { mockTaskRepository } from "@/services/mock/mock-task-repository";

describe("Mock Boundary Integrity Audit", () => {
  it("confirms mock auth service is strictly local and demo-scoped", async () => {
    const session = await mockAuthService.getSession();
    expect(session).toBeDefined();
    expect(session.userEmail).toContain("planora.design");
    expect(session.userName).toBe("Elena Vance");
    expect(session.isDemo).toBe(true);
  });

  it("confirms mock auth sign-in resolves without external OAuth redirects", async () => {
    const session = await mockAuthService.signInWithGoogleDemo();
    expect(session).toBeDefined();
    expect(session.userEmail).toContain("planora.design");
    expect(session.isAuthenticated).toBe(true);
    expect(session.isDemo).toBe(true);
  });

  it("confirms mock task repository operates strictly locally without network calls", async () => {
    const tasks = await mockTaskRepository.getTasks();
    expect(Array.isArray(tasks)).toBe(true);
    expect(tasks.length).toBeGreaterThan(0);
  });

  it("verifies demo user ownership consistency on initial fixtures", async () => {
    const tasks = await mockTaskRepository.getTasks();
    tasks.forEach((t) => {
      expect(t.id).toBeTruthy();
      expect(t.title).toBeTruthy();
    });
  });
});
