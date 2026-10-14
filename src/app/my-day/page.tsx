import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { MyDayView } from "@/components/my-day/my-day-view";

export const metadata = {
  title: "My Day — Planora",
  description: "Your daily focus agenda and scheduled tasks in Planora.",
};

export default function MyDayPage() {
  return (
    <WorkspaceShell activeRouteId="my-day">
      <MyDayView />
    </WorkspaceShell>
  );
}
