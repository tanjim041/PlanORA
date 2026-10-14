import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { TaskListView } from "@/components/tasks/task-list-view";

export const metadata = {
  title: "Upcoming Tasks — Planora",
  description: "Tasks scheduled for upcoming days and deadlines.",
};

export default function UpcomingTasksPage() {
  return (
    <WorkspaceShell activeRouteId="upcoming">
      <TaskListView viewId="upcoming" />
    </WorkspaceShell>
  );
}
