import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { MyDayView } from "@/components/my-day/my-day-view";

export default function HomePage() {
  return (
    <WorkspaceShell activeRouteId="my-day">
      <MyDayView />
    </WorkspaceShell>
  );
}
