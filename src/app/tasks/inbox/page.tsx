import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { TaskListView } from "@/components/tasks/task-list-view";

export const metadata = {
  title: "Inbox — Planora",
  description: "Capture and triage all personal tasks in Planora.",
};

export default function InboxPage() {
  return (
    <WorkspaceShell activeRouteId="inbox">
      <TaskListView viewId="inbox" />
    </WorkspaceShell>
  );
}
