# Planora — Antigravity implementation prompt

Paste the prompt below into Google Antigravity with the original Planora product requirements attached. It covers Phase 1 and Phase 2 only. Run them sequentially; the Phase 1 evidence gate must pass before frontend implementation starts. Later phases are boundaries, not authorization to implement backend services.

---

## Role, objective, and authority

Act as a senior product designer and frontend engineer. Build Planora, a premium personal task-and-calendar application guided by this philosophy:

> One place for your tasks. One calendar for your life.

Use the attached **Planora Complete Product Concept & Software Requirements** as the authoritative product specification. Your current assignment is:

1. **Phase 1:** original UI/UX research and a documented design system.
2. **Phase 2:** a complete, responsive, accessible, interactive frontend using mock services and local demo persistence.

Finish and validate these phases before any real backend, Google authentication, Calendar synchronization, notification delivery, or PWA implementation. Do not describe a simulated integration as a working integration.

Do not build a marketing landing page, analytics dashboard, charts, generic SaaS feature cards, AI chatbot, email/password login, forced onboarding, teams, billing, or unrelated project-management features.

Work in the existing project. Inspect applicable repository instructions, package manifests, source, and existing design documents first. Preserve useful work and user changes. An existing DESIGN_SYSTEM.md is input to evaluate, not evidence that research or design validation is complete. Avoid replacing the project wholesale or upgrading dependencies without a concrete compatibility reason.

Use installed **UI/UX Pro Max** for design research and refinement. Find and read its actual skill instructions; do not claim to have used it unless you did. If unavailable, report that fact and the attempted locations, then perform documented manual research so progress can continue. Do not silently install untrusted skills or invent research findings.

Keep a short implementation checklist and report progress after meaningful milestones. Resolve routine design and implementation choices yourself. Ask only about an ambiguity that would materially change scope or require unavailable credentials. No credentials are needed for this assignment.

## Technology and implementation constraints

- Next.js App Router, React, strict TypeScript, Tailwind CSS v4.
- Deeply customized shadcn/ui primitives, with Lucide React icons.
- Motion for React for purposeful interaction and layout animation.
- Zustand for client state; React Hook Form and Zod for substantial forms and validation.
- date-fns for ordinary date utilities, plus an explicitly selected timezone-capable approach where needed.
- Evaluate FullCalendar React for month/week/day and drag-and-drop. Confirm required plugins and their licenses. Use its standard features where they fit; document any alternative, including accessibility and maintenance costs. Do not assume paid scheduler functionality is required.
- Check current official documentation and compatible stable releases at implementation time. Record selected versions and documentation links. Do not blindly install every package at its newest version or guess APIs.
- Use a committed lockfile and working development, build, lint, type-check, unit-test, and browser-test commands appropriate to the selected toolchain.
- Keep browser-only state behind client boundaries. Avoid hydration errors and unnecessary client rendering of the entire application.
- No real OAuth requests, Supabase clients, token storage, external calendar mutation, notification subscriptions, service workers, or background jobs in these phases.
- Do not request notification permission on page load. Do not show an install-PWA action until installability exists in a later phase.

## Phase 1 — Research and design system

### 1. Research actual interfaces

Study official product pages, available demos, and public interface material for Linear, Things 3, Amie, Fantastical, Notion Calendar, and Apple Reminders. Use available primary sources and clearly mark anything inaccessible. Research current official accessibility, component, calendar, and Motion documentation relevant to implementation.

Create `docs/DESIGN_RESEARCH.md` containing:

- Source title, direct URL, date accessed, and the exact screen or interaction studied.
- Concrete observations about navigation, task density, calendar legibility, quick entry, progressive disclosure, keyboard use, and mobile behavior.
- What Planora can learn from each observation, what it should avoid, and how its design will differ.
- Three plausible visual directions, with a reasoned selection of one direction.
- A short dependency decision record linking official documentation, including calendar capabilities and licensing.

Do not reproduce another product's layout, branding, copy, or distinctive visual assets. Inspiration must lead to a coherent original interface. Do not present assumptions as observed research.

### 2. Establish Planora's visual identity

Develop **Editorial Kinetic Minimalism**: warm neutral surfaces, precise typography, clean geometry, restrained sage accents, subtle depth, deliberate spacing, and expressive but useful motion.

Starting palette, subject to contrast validation:

| Token role | Light | Dark |
| --- | --- | --- |
| Background | #F8F7F4 | #141715 |
| Surface | #FFFFFF | #1C211E |
| Secondary surface | #F0EFEA | #252B27 |
| Primary text | #202320 | #F3F5F0 |
| Accent | #536B5B | #A5C3A8 |

Priorities are **Urgent/red, High/orange, Medium/blue, Low/green**. Define accessible text, border, icon, and tinted-surface variants in both themes. Always supplement color with a readable name or accessible symbol.

Compare suitable typefaces such as Geist, Manrope, Instrument Sans, DM Sans, and Plus Jakarta Sans. Select a restrained pairing or a single versatile family. Document licensing, loading strategy, fallbacks, numeric styles, and hierarchy. Calendar numerals and small metadata must remain readable.

Avoid purple/blue SaaS gradients, excessive glass effects, oversized rounded cards, neon decoration, random imagery, giant empty hero areas, and card grids masquerading as a task application.

Create a modest original Planora wordmark/mark using code-native assets if appropriate. Do not spend the phase creating decorative illustrations.

### 3. Design information architecture and interaction states

Define compact navigation for My Day, All Tasks, Upcoming, Important, Calendar, Completed, custom lists, and Settings. Treat All Tasks as the aggregate of all lists; do not make it an ambiguous second inbox. Provide a default list for uncategorized tasks.

Design these representative screens and states before broad implementation:

1. Minimal Google-only sign-in concept with clearly labeled demo entry.
2. Desktop My Day with fast task entry and a coherent schedule companion.
3. Month calendar and week/day timeline, including dense and overlapping events.
4. Task details/composer with progressive disclosure.
5. Mobile My Day, calendar, navigation, and task editing.
6. Settings in light and dark themes.

Include populated, empty, filtered-empty, long-title, overdue, completed, loading, validation-error, local-save-error, and mock-integration-error states. Loading examples belong in a development state gallery; do not introduce artificial production delays to display skeletons.

### 4. Produce `DESIGN_SYSTEM.md`

Document implementable decisions:

- Product principles and original visual direction, with research rationale.
- CSS semantic tokens for colors, typography, spacing, radii, borders, shadows, z-index, and density.
- Layout dimensions, sidebar behavior, content widths, calendar sizing, and breakpoints.
- Component specifications for task rows, priority controls, buttons, menus, date/time fields, dialogs, drawers, toasts, tabs, list navigation, calendar cells, and events.
- Every component's default, hover, focus, active, disabled, selected, and error states where applicable.
- Keyboard navigation, focus restoration, screen-reader announcements, contrast targets, and touch targets.
- Light/dark/system behavior, including system-theme changes while the application is open.
- Mobile safe areas, bottom navigation/compact menu choice, touch interaction, and calendar overflow strategy.
- Motion tokens and an interaction-by-interaction motion specification.

For motion, specify purpose, trigger, properties, duration or spring, interruption behavior, exit behavior, and reduced-motion alternative. Start with short feedback around 100–160 ms, menus around 160–220 ms, and larger transitions around 220–300 ms; refine based on actual behavior. Prefer transform/opacity and intentional layout transitions. Do not animate every screen element on every navigation.

### Phase 1 acceptance gate

Proceed to Phase 2 only after all of these are true:

- Research has verifiable links, concrete observations, an original synthesis, and an honest record of UI/UX Pro Max use or unavailability.
- The design system contains enough exact tokens and behavior specifications to implement without inventing a new visual language per screen.
- Representative desktop and mobile layouts exist as reviewable mockups, diagrams, or a small isolated design specimen.
- Normal text targets at least 4.5:1 contrast; large text and relevant non-text controls target at least 3:1. Record measured combinations and adjustments.
- Priority meaning is understandable without color.
- Navigation, quick add, task details, dense calendars, empty/error states, and theme behavior are specified.
- Responsive and reduced-motion rules are explicit.

Summarize evidence and resolved design decisions, then continue automatically into Phase 2 if the gate passes. A human approval ceremony is not required. If a criterion is blocked, report the specific limitation rather than claiming completion.

## Phase 2 — Full interactive frontend

### 1. Architecture and domain boundaries

Use a feature-oriented structure along these lines; adapt small details to the existing repository and document meaningful differences:

```text
src/
  app/
    layout.tsx
    page.tsx
    globals.css
    (workspace)/
      my-day/page.tsx
      tasks/page.tsx
      upcoming/page.tsx
      important/page.tsx
      calendar/page.tsx
      completed/page.tsx
      lists/[listId]/page.tsx
      settings/page.tsx
  components/
    ui/                 # Customized shadcn primitives
    layout/             # App shell, navigation, responsive regions
    shared/             # Priority badge, empty state, feedback
  features/
    auth/               # Demo session and sign-in concept
    tasks/              # Rows, composer, details, selectors, schemas
    lists/
    calendar/           # Views, event mapping, scheduling interactions
    settings/
    notifications/      # In-app/demo presentation only
  domain/               # Task, list, occurrence, preference types
  services/
    contracts/          # Repository and integration interfaces
    mock/               # Local adapters and deterministic fixtures
  store/                # Client state, hydration and persistence
  lib/                  # Dates, timezone handling, motion, utilities
tests/
  unit/
  e2e/
docs/
  DESIGN_RESEARCH.md
  FRONTEND_ACCEPTANCE.md
  PHASE_2_HANDOFF.md
DESIGN_SYSTEM.md
README.md
```

Keep task and calendar transformations outside presentational components. Reuse the same task source across list and calendar views. Avoid a giant page component, duplicated task arrays, direct localStorage access throughout UI components, and speculative service frameworks.

Define typed records for tasks, lists, subtasks, preferences, and future recurrence/integration metadata. Include task ID, demo owner ID, title, description, status, priority, list ID, optional start/due dates, start/end times, all-day flag, IANA timezone, reminders, recurrence configuration, subtasks, created/updated/completed timestamps, and nullable future event-link metadata.

Explicitly distinguish undated tasks, date-only/all-day tasks, timed tasks, and due dates from scheduled start times. Do not turn a due date into a timed event without a defined user action. Normalize calendar all-day end-date semantics in the calendar adapter. Validate end-after-start and support deliberate cross-midnight scheduling. Changing the user's timezone must not silently shift date-only tasks.

Use versioned local persistence for demo tasks, lists, and preferences. Handle initial hydration, malformed saved data, and storage failure gracefully. Offer an explicit reset-demo-data action. Preserve state across reloads without treating browser storage as secure production persistence.

Seed realistic but fictional data relative to a controllable current date. Include undated, overdue, today, future, completed, all priorities, several lists, subtasks, a long title, and overlapping timed events. No personal data or credentials. Make fixtures deterministic in tests.

### 2. Demo authentication and application shell

- Initial entry shows a minimal sign-in concept without marketing content.
- Show Google as the only future authentication provider. A button such as **Continue with Google — demo** must explicitly explain that it opens a local demo and performs no real sign-in.
- Successful demo entry goes directly to My Day without an onboarding tour.
- Persist the demo session state; sign-out returns to the sign-in screen without unintentionally deleting demo tasks.
- Provide a fictional profile, compact navigation, active-route indication, fast add, search, and useful keyboard shortcuts.
- Display a subtle **Local demo** status. Never display **Synced with Google** for local-only data.
- Routes and browser back/forward navigation work, including direct entry to a custom list or calendar view. Unknown/deleted list IDs get a useful recovery state.
- Provide a discoverable shortcut reference. Shortcut handlers must ignore ordinary typing contexts and avoid conflicting with expected browser behavior.

### 3. Task views and organization

- **My Day:** tasks scheduled for today in the selected timezone, with a separately labeled overdue section and a clear empty state. Define completed-task visibility consistently.
- **All Tasks:** aggregate across lists, including undated tasks.
- **Upcoming:** future tasks grouped chronologically. Sort within date groups by urgency/priority so the chronology remains comprehensible.
- **Important:** active High and Urgent tasks, with overdue emphasis.
- **Completed:** completed items with completion dates and restore controls.
- **Custom lists:** create, rename, choose a restrained identifying color, open, and delete lists. Deleting a non-empty list must offer a clear move-to-default-list behavior before mutation; do not silently delete its tasks.

Implement search across titles and descriptions, combinable priority/list/status/date filters, clear-all, and sorting by recommended order, due date, priority, title, or creation date. Display the active sort/filter state and an informative zero-results state. Search/filter changes must not mutate tasks.

Recommended global ordering: overdue Urgent, other overdue, upcoming Urgent, upcoming High, then Medium and Low; nearest relevant date within comparable groups. Document treatment of undated tasks and use stable tie-breakers. Explain any view-specific override such as Upcoming's chronological grouping.

### 4. Fast composer and task details

- Typing a title and pressing Enter creates a valid task with sensible defaults. Prevent duplicate submission, empty titles, and accidental submission during IME composition.
- Quick controls include date, time, priority, list, and reminder. Advanced details expand progressively.
- Use shared validation and task mutation logic across quick add and the full editor.
- Opening a task supports editing title/description, scheduling, priority, list, reminders, and subtasks.
- Support completion, restoration, deletion with undo, duplication, and rescheduling. Duplicates get new IDs and timestamps, reset completion, and never inherit external event IDs.
- Record and display completion timestamps; restoring clears the active completion state.
- Subtasks can be added, renamed, completed, deleted, and reordered. Provide keyboard-accessible move actions. Show completion progress without ambiguously marking a parent complete because some subtasks are checked.
- Preserve unfinished edits when closing accidentally: use a dirty-state guard or documented draft behavior.
- Make focus predictable: focus the title on opening, keep focus within modal surfaces, Escape dismisses where appropriate, and closing restores focus to the invoking control.

### 5. Calendar and signature split view

Implement month, week, and day modes with Today, previous/next navigation, a date picker, current-day marking, selected-date state, priority labels/colors, and event details.

- Month: correct day placement, adjacent-month context, sensible event limits, and a working overflow popover/list.
- Week/day: hourly slots, all-day region, correctly positioned events, overlap handling, and a current-time indicator only where relevant.
- Clicking an empty day or time slot opens the composer with that schedule prefilled; clicking an event opens the same task details used elsewhere.
- Rescheduling updates the underlying task and every affected view immediately. Preserve duration when moving timed items. Make transitions between timed and all-day scheduling explicit and reversible.
- Include desktop split view with a task list beside the calendar. Dragging an undated task onto a date/slot schedules it. Dragging an event reschedules it.
- Provide date/time editing as a complete keyboard and touch alternative to dragging. Announce successful moves and allow undo.
- Prevent drag gestures from accidentally completing or opening tasks. Define cancellation and invalid-drop behavior.
- On mobile, adapt the calendar to a compact month plus selected-day agenda or an equivalently readable arrangement; retain usable day/week access without compressing seven unreadable columns.
- All calendar events in this phase derive from demo Planora tasks. Do not pretend to import unrelated Google events.

### 6. Settings, reminders, and integration previews

Settings must meaningfully persist appearance, week-start preference, timezone, default reminder, date-only reminder time, and in-app/demo notification preferences.

- Light, dark, and system themes apply across every screen and overlay, without an incorrect-theme flash where reasonably preventable.
- A scheduled task defaults to a reminder 24 hours before its start. Date-only tasks use a separate setting such as 09:00 on the preceding day.
- Reminder options: at event time; 5, 15, 30 minutes; 1 hour; 1 or 2 days before; and a validated custom offset. This phase stores configuration and displays previews only.
- Include recurrence configuration UI for daily, weekly, monthly, yearly, custom interval, and selected weekdays, with readable summaries. Clearly identify occurrence generation and delivery as later-phase functionality. Do not claim a stored rule is an operational recurring-task engine. Preview fixtures may demonstrate individual occurrences, but completing one must not complete the entire series.
- Keep Google sign-in concept and Calendar authorization separate. A clearly labeled integration preview may simulate disconnected, consent, connected-demo, expired, revoked, retry, and disconnected-again states without external requests.
- Preview calendar selection, a dedicated Planora calendar option, one-way/two-way preference, and linked-event deletion policy as local settings only. Explain that two-way synchronization is a later milestone.
- Declining Calendar access leaves all local task features available.
- Provide in-app feedback and a development-only way to inspect sample notifications and error states. No live browser push permission prompts or background-delivery claims.
- In the demo, label account deletion **Delete local demo data** and state exactly what is cleared. Require an explicit destructive confirmation. No claim of deleting a Google account or remote data.

Every visible control must either perform a real local action, open a useful and clearly labeled preview, or be explicitly disabled with a reason. Avoid decorative controls, fake success messages, or unsupported promises.

### 7. Motion implementation

Use the Phase 1 motion system throughout:

- Navigation and responsive sidebar transitions.
- Direction-aware calendar range changes.
- Task insertion, sorting/reordering, completion, restoration, and removal.
- Composer, details drawer, dialog, menu, and toast enter/exit.
- Priority selection and button feedback.
- Drag lift, target feedback, drop, and cancellation.
- Restrained completion celebration and non-looping empty-state appearance where useful.

Animation must remain interruptible and never block task actions. Avoid replaying entire lists when one item changes. Keep stable keys. Reduced-motion mode removes spatial movement and celebration while preserving feedback and usable state changes. Do not rely on animation completion to save data.

### 8. Responsive behavior and accessibility

Inspect at minimum 360, 390, 768, 1024, and 1440 CSS-pixel widths, with realistic viewport heights, in both themes. Inspect 200% zoom and narrow reflow. Avoid page-level horizontal overflow; any timeline scrolling must stay within its labeled region.

- Adapt sidebar/navigation and editor surfaces deliberately for mobile.
- Use roughly 44×44 CSS-pixel touch hit areas where practical, including icon-only controls.
- Support safe-area insets and on-screen keyboards; ensure the task editor's save action remains reachable.
- Use semantic landmarks, headings, labels, accessible names, and visible focus indicators.
- Make dialogs, menus, task actions, calendar navigation, and scheduling usable by keyboard.
- Announce task creation/completion/deletion, rescheduling, and errors through appropriate live regions without excessive chatter.
- Do not place important actions only on hover. Provide touch and keyboard access.
- Use automated accessibility checks plus manual keyboard inspection. Target WCAG 2.2 AA; report limitations honestly rather than claiming certification.

## Validation and Phase 2 acceptance gate

Create `docs/FRONTEND_ACCEPTANCE.md` with requirement, test procedure, expected result, actual result, and evidence reference. Do not mark a test passed unless executed.

### Required automated checks

1. Production build, lint, and strict type-check all exit successfully.
2. Unit tests cover recommended ordering, chronological grouping, date-only versus timed mapping, timezone boundaries, invalid time ranges, filters, and persisted-state validation.
3. Include calendar tests for month/year boundaries and a timezone with daylight-saving transitions. Freeze the clock in time-sensitive tests.
4. Browser tests cover demo entry, fast add, full edit, completion/restore, duplicate, delete/undo, subtasks, custom list lifecycle, and reload persistence.
5. Browser tests cover month/week/day navigation, click-to-create, drag rescheduling, split-view scheduling, and the non-drag scheduling alternative.
6. Browser tests cover theme persistence, system appearance behavior, mobile navigation, settings persistence, sign-out/re-entry, and local data reset.
7. Test that declining simulated Calendar consent does not block task operations and that no real auth/calendar/notification API calls are made.
8. Run automated accessibility checks on representative sign-in, workspace, calendar, settings, and editor states; resolve serious/critical findings.

Write behavior-focused tests rather than snapshots of internal implementation. Select suitable test tools such as Vitest/Testing Library and Playwright; keep their configuration proportional to the application.

### Required manual inspection

- Review saved screenshots at every required width in light/dark themes and with the editor open. Fix clipping, poor spacing, unreadable labels, dense-event failures, and accidental overflow.
- Inspect long task titles, empty lists, many tasks, overlapping events, validation errors, and local persistence failure.
- Complete the primary task lifecycle and schedule a task entirely using the keyboard.
- Verify focus trap/return, Escape, visible focus, screen-reader names, and reduced-motion behavior.
- Check a Chromium desktop browser and a mobile browser engine/emulation; state precisely which were tested. Emulation does not count as real-device testing.
- Inspect console and network output for hydration errors, uncaught errors, missing assets, and unexpected integration requests.
- Check animation responsiveness and calendar scrolling under representative CPU throttling. Record observed problems; do not claim a universal frame-rate guarantee.

### Functional acceptance scenarios

| Scenario | Required outcome |
| --- | --- |
| Enter a title and press Enter | Exactly one task appears and survives reload. |
| Add an undated task | Appears in All Tasks/default list, with no fabricated calendar event. |
| Schedule a High task for tomorrow at 10:00 | Appears in Upcoming and the correct calendar slot with High label/color and a 24-hour reminder preview. |
| Change priority/date/list | All relevant views, counts, and details update consistently. |
| Complete then restore | Completed view and timestamp behave correctly; restoration returns the task to appropriate active views. |
| Delete then undo | The same task and subtasks are restored without duplication. |
| Delete a populated list | Confirmed tasks move to the default list without silent loss. |
| Drag task onto calendar | Correct date/time is saved, other views agree, and undo works. |
| Use keyboard instead of drag | Equivalent scheduling is possible. |
| Change timezone | Timed instants display consistently; date-only tasks retain their calendar date. |
| Decline demo Calendar consent | Local task management remains fully usable. |
| Select system theme | Appearance follows the OS and remains readable in overlays. |
| Enable reduced motion | State changes remain clear without unnecessary spatial motion. |
| Encounter corrupted local storage | App provides a recoverable state instead of crashing or silently claiming a successful save. |

Phase 2 is complete only when the requested screens and behaviors are implemented, the automated checks pass, the responsive/manual evidence is recorded, and material failures are fixed or explicitly reported as blockers. A visually polished static mockup does not satisfy this gate.

## Final handoff

Deliver:

1. Working frontend source and lockfile.
2. `DESIGN_SYSTEM.md` and `docs/DESIGN_RESEARCH.md`.
3. `docs/FRONTEND_ACCEPTANCE.md`, automated test results, and desktop/mobile screenshots.
4. `README.md` with prerequisites, exact install/run/build/test commands, demo entry, reset instructions, shortcuts, and persistence limitations. State that no production environment variables are required yet; do not add fabricated credentials.
5. `docs/PHASE_2_HANDOFF.md` describing architecture, domain/date semantics, mock adapters, implemented versus simulated functionality, known limitations, and next-phase integration seams.

Your completion report must distinguish **implemented and verified**, **implemented but unverified**, **simulated**, and **deferred**. Include exact commands executed and their results. If a test environment is unavailable, report the limitation and remaining verification steps. Do not call the product production-ready or fully synchronized at this stage.

## Later-phase boundaries — do not implement now

Maintain these milestones in the handoff so frontend choices support the eventual product:

| Phase | Scope | Future exit gate |
| --- | --- | --- |
| 3 — Supabase persistence | Schema, task/list/subtask CRUD, preferences, validation, RLS | Migrations and repository integration pass; authenticated test identities cannot access each other's data. Coordinate testing with Phase 4 or isolated test identities without exposing unauthenticated production data. |
| 4 — Google authentication | Supabase Google sign-in, sessions, profile, separate Calendar consent, secure credential lifecycle | Official OAuth requirements verified at implementation time; least-privilege scopes, state/PKCE where applicable, redirect validation, server-side token handling, reauthorization, disconnect, and account-data deletion tested. |
| 5 — Calendar synchronization | Reliable one-way sync first; then managed-event-only two-way sync | Idempotent operations, supported Google color IDs, retry/backoff, revoked tokens, duplicate prevention, concurrent edits, event deletion, expired channels, invalid sync tokens, and loop prevention tested using official API documentation. |
| 6 — Reminders and recurrence | Server-side schedules, push subscriptions, delivery records, recurrence engine | Individual occurrence completion, timezone/DST behavior, 24-hour and date-only reminders, retries/deduplication, and permission/device limitations verified. An open browser tab is not the scheduler. |
| 7 — PWA and release polish | Manifest, service worker, installability, offline behavior, performance, security | Installation and update lifecycle tested; offline changes have a defined reconciliation policy; real-device, accessibility, and security reviews completed. |

Ordinary Google Calendar events are not Google Tasks. Future synchronization must manage Planora-linked events only unless scope is explicitly expanded. Google reminders use supported configuration and color identifiers, and delivery depends on Google/device settings. Preserve these constraints in contracts and documentation without inventing a working integration now.

Begin with repository inspection and Phase 1 research. Complete the design gate, then implement and validate Phase 2 in manageable increments. Stop at the validated frontend handoff.
