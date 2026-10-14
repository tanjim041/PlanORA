import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { TaskListView } from "@/components/tasks/task-list-view";

export const metadata = {
  title: "Important Tasks — Planora",
  description: "High-priority and starred focus tasks.",
};

export default function ImportantTasksPage() {
  return (
    <WorkspaceShell activeRouteId="important">
      <TaskListView viewId="important" />
    </WorkspaceShell>
  );
}
