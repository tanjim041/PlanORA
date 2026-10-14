# Planora — Beautifully Simple Planning, Effortlessly Connected

> An editorial kinetic productivity workspace combining intentional daily planning, fluid task triage, and drag-and-drop calendar scheduling.

---

## Overview

**Planora** is an advanced, high-aesthetic productivity web application designed with **Editorial Kinetic Minimalism** — bridging the warm tactile elegance of classic publications with the snappy, zero-latency microinteractions of top-tier software (Linear, Things 3, Notion Calendar, Amie).

### Key Features

- **Daily Focus Agenda (`My Day`)**: Clear daily commitments with dedicated overdue reconciliation and one-click rescheduling.
- **Universal Task Management**: Title-plus-Enter single-line quick creation with progressive disclosure (lists, priorities, dates, times, subtasks).
- **Subtask Lifecycle**: Independent completion, inline editing, and accessible reordering.
- **Multi-View Calendar Scheduling**:
  - **Month Grid**: Interactive day cell drag-and-drop scheduling, today badges, and `+{count} more` overflow modal popover.
  - **Week Timeline**: 7-day multi-column timeline with duration preservation and kinetic real-time current time red indicator line.
  - **Day Agenda**: Hourly schedule with continuous time ruler.
  - **Split View Command Center**: Dual-pane workspace with draggable task queues (*Today*, *Inbox*, *All*) that drop directly into calendar slots.
- **Accessible Non-Drag Alternatives**: Full keyboard navigation, quick date pickers, and WCAG 2.2 AA compliant contrast and non-color signifiers.
- **Theme & Appearance**: Seamless 3-way toggle between **Linen Light** (`#FAFAF8`), **Obsidian Dark** (`#0A0A0B`), and **System** preference.
- **Mobile-First iPhone 15 & PWA**: Dynamic Island / Home Indicator safe-area compliance, thumb-zone floating action button (FAB), touch targets >= 44px, and standalone manifest.
- **Resilient Local Persistence**: Client-side repository with versioned keys, automatic recovery from corrupted JSON, and workspace reset.

---

## Technology Stack

- **Framework**: Next.js 15 (App Router, React 19)
- **Styling**: Tailwind CSS v4 with custom HSL design tokens
- **State Management**: Zustand v5
- **Animation**: Motion for React (`framer-motion`)
- **Icons**: Lucide React
- **Validation**: Zod v4
- **Testing**: Vitest v5

---

## Getting Started

### Prerequisites
- Node.js 18+ or 20+
- npm 9+

### Installation & Running Locally

```bash
# Install dependencies
npm install

# Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to explore the workspace.

---

## Verification & Quality Assurance

Run the complete test suite and linters:

```bash
# Run automated Vitest test suite (42 unit tests)
npm test

# Run ESLint validation
npm run lint

# Run strict TypeScript type check
npx tsc --noEmit
```

---

## Documentation Index

- [`docs/FRONTEND_ACCEPTANCE.md`](file:///i:/PlanORA/docs/FRONTEND_ACCEPTANCE.md): Complete Prompt 6 testing matrix, accessibility audit, and acceptance sign-off.
- [`docs/PHASE_2_HANDOFF.md`](file:///i:/PlanORA/docs/PHASE_2_HANDOFF.md): Backend architectural specification and PostgreSQL schema for Phase 2 Supabase integration.
- [`docs/IMPLEMENTATION_STATUS.md`](file:///i:/PlanORA/docs/IMPLEMENTATION_STATUS.md): Historical milestone audit across Prompts 1 through 6.
- [`DESIGN_SYSTEM.md`](file:///i:/PlanORA/DESIGN_SYSTEM.md): Design tokens, typography hierarchy, and motion guidelines.

---

## License & Demo Boundary Notice

*Planora is in local demo preview mode. Authentication, reminders, and Google Calendar syncing are simulated locally without requesting external OAuth tokens or making third-party API calls.*
