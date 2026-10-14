import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { TaskListView } from "@/components/tasks/task-list-view";

export const metadata = {
  title: "Completed Tasks — Planora",
  description: "Archive of completed deliverables in Planora.",
};

export default function CompletedTasksPage() {
  return (
    <WorkspaceShell activeRouteId="completed">
      <TaskListView viewId="completed" />
    </WorkspaceShell>
  );
}
