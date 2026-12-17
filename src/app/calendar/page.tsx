import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { CalendarContainer } from "@/components/calendar/calendar-container";

export const metadata = {
  title: "Calendar Scheduling — Planora",
  description: "Month, week, and day calendar scheduling in Planora.",
};

export default function CalendarPage() {
  return (
    <WorkspaceShell activeRouteId="calendar">
      <CalendarContainer />
    </WorkspaceShell>
  );
}
