import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { CalendarContainer } from "@/components/calendar/calendar-container";

export const metadata = {
  title: "Calendar Scheduling — Planora",
  description: "Month, week, day, and split calendar scheduling in Planora.",
};

export default function CalendarPage() {
  return (
    <WorkspaceShell activeRouteId="calendar">
      <CalendarContainer />
    </WorkspaceShell>
  );
}
