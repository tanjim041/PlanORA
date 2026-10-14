import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { TaskListView } from "@/components/tasks/task-list-view";

export const metadata = {
  title: "All Tasks — Planora",
  description: "View and organize all tasks across every list, including undated deliverables.",
};

export default function AllTasksPage() {
  return (
    <WorkspaceShell activeRouteId="all">
      <TaskListView viewId="all" />
    </WorkspaceShell>
  );
}
