# PLANORA — Design System & Architectural Foundation
*Theme: Editorial Kinetic Minimalism*
*Philosophy: "Beautifully simple planning, effortlessly connected."*

---

## 1. Executive Design Philosophy

Planora bridges the tactile warmth and intellectual clarity of high-end editorial publications with the kinetic reactivity and zero-friction ergonomics of premier productivity software (Linear, Things 3, Amie, Notion Calendar).

Rather than defaulting to generic SaaS clichés (such as neon-purple gradients, generic glassmorphism cards, or corporate dashboard KPI cards), Planora introduces **Editorial Kinetic Minimalism**:
1. **Warm Typographic Hierarchy**: Pairing an expressive modern grotesque font family with high-contrast weights, disciplined letter-spacing, and warm editorial paper tones.
2. **Kinetic Tactility**: Microinteractions that feel mechanical, springy, and responsive. Hover elevations, physical checkmarks, smooth layout transitions, and seamless view morphs without page reloads.
3. **Cognitive Calm & High Density**: Generous negative space paired with high information utility. Calendar grids feel like fine Swiss layout systems, and task lists emphasize instant legibility.
4. **Progressive Disclosure**: Lightning-fast single-line task input expands fluidly into richer schedule, priority, and subtask configurations only when requested.

---

## 2. Color Palette & Semantic Tokens

### 2.1 Color Foundations

Planora uses tailored HSL tokens with distinct warmth in light mode and deep organic obsidian tones in dark mode (no washed-out pitch black or glaring artificial white).

#### Light Mode ("Linen & Botanical Slate")
- **Canvas / Background**: `#FBFBF9` (Warm Linen Paper `hsl(45, 20%, 98%)`)
- **Main Surface / Card**: `#FFFFFF` (Pure Crisp White `hsl(0, 0%, 100%)`)
- **Secondary Surface / Elevated**: `#F4F3EE` (Muted Warm Clay `hsl(48, 16%, 95%)`)
- **Subtle Surface / Hover**: `#ECEBE4` (Light Bone `hsl(48, 12%, 91%)`)
- **Border Subtle**: `#E7E6DF` (Soft Parchment Border `hsl(50, 10%, 89%)`)
- **Border Strong**: `#D4D3C9` (Structured Sepia Border `hsl(50, 9%, 81%)`)
- **Primary Text**: `#191C1A` (Deep Forest Obsidian `hsl(140, 6%, 10%)`)
- **Secondary Text**: `#5C615C` (Smoked Sage `hsl(120, 3%, 37%)`)
- **Muted Text**: `#8B918B` (Warm Fog Gray `hsl(120, 3%, 55%)`)
- **Brand Accent**: `#2D4739` (Deep Alpine Pine `hsl(147, 22%, 23%)`)
- **Accent Light / Subtle**: `#EBF1ED` (Sage Wash `hsl(140, 20%, 93%)`)

#### Dark Mode ("Obsidian & Evergreen")
- **Canvas / Background**: `#111412` (Deep Charcoal Pine `hsl(140, 12%, 7%)`)
- **Main Surface / Card**: `#181C19` (Obsidian Hearth `hsl(140, 9%, 10%)`)
- **Secondary Surface / Elevated**: `#222723` (Dark Botanical Stone `hsl(140, 7%, 15%)`)
- **Subtle Surface / Hover**: `#2C332E` (Elevated Muted Hearth `hsl(140, 6%, 19%)`)
- **Border Subtle**: `#29302B` (Subtle Smoked Border `hsl(140, 7%, 17%)`)
- **Border Strong**: `#3C453F` (Distinct Border `hsl(140, 6%, 25%)`)
- **Primary Text**: `#F5F7F4` (Alabaster Linen `hsl(100, 12%, 96%)`)
- **Secondary Text**: `#A4ACA4` (Mist Grey `hsl(120, 5%, 66%)`)
- **Muted Text**: `#697169` (Subtle Timber `hsl(120, 4%, 43%)`)
- **Brand Accent**: `#86B396` (Luminous Sage Pine `hsl(141, 26%, 61%)`)
- **Accent Light / Subtle**: `#1B2920` (Pine Hearth `hsl(141, 21%, 13%)`)

### 2.2 Semantic Priority Tones
Priority states are immediately discernible with dual signifiers (color + icon/badge + subtle background wash):

| Priority | Light Tone | Dark Tone | Accent Wash | Meaning |
| :--- | :--- | :--- | :--- | :--- |
| **Urgent** | `#DC2626` (Ruby Crimson) | `#F87171` | `#FEE2E2` / `#381616` | Requires immediate intervention today |
| **High** | `#EA580C` (Warm Amber/Ochre) | `#FB923C` | `#FFEDD5` / `#361E10` | High importance, time-sensitive |
| **Medium** | `#2563EB` (Cobalt Slate) | `#60A5FA` | `#EFF6FF` / `#132238` | Normal progression |
| **Low** | `#16A34A` (Forest Green) | `#4ADE80` | `#DCFCE7` / `#132B1A` | Routine or low-pressure task |

---

## 3. Typography Architecture

Planora implements an intentional typographic hierarchy leveraging Google Fonts (`Plus Jakarta Sans` or modern grotesque pairings):
- **Display Headings**: Clean, optical sizing, tracking `-0.03em`, confident weights (`font-semibold` to `font-bold`).
- **Section Headers & Date Headings**: Elegant rhythm, tracking `-0.015em`, editorial capitalization.
- **Task Titles**: High-legibility grotesque, medium weight, crisp contrast against surfaces.
- **Calendar Numbers**: Tabular figures (`font-variant-numeric: tabular-nums`) for perfect vertical alignment in calendar grids.
- **Micro Metadata & Badges**: Small caps / uppercase micro-labels with `tracking-wider` (`text-[11px] font-semibold`).

---

## 4. Layout Architecture & Component Structure

### 4.1 Master Shell
- **Top Navigation Bar**:
  - Brand identity with kinetic leaf-compass emblem.
  - Current real-time date heading with quick navigation.
  - Global Search (`Ctrl+K` command launcher).
  - Quick-add interactive button (`+ New Task`).
  - Notification center with unread badge & simulated upcoming alerts.
  - Google Calendar sync status toggle & simulation pill.
  - Theme mode switcher (Light / Dark / System).
  - User profile menu with workspace stats and settings trigger.

- **Primary Views**:
  1. **My Day**: Focus-mode agenda with today's scheduled items, overdue tasks callout, important highlights, and completed progress.
  2. **Task List (Inbox / Upcoming / Important / Completed / Custom Lists)**:
     - Grouping by priority, list, or status.
     - Inline swift check-off, drag priority, click to open details panel.
     - Fast command bar at the top with inline expansion.
  3. **Month Calendar**:
     - 7x5 or 7x6 dynamic responsive grid.
     - Preference toggle for Monday vs. Sunday week start.
     - Visual density management: chip overflow popover ("+3 more").
     - Quick date slot click to schedule directly on that day.
  4. **Week Calendar**:
     - Multi-column 7-day time view with active time-of-day indicator.
     - Hourly slots with draggable preview blocks.
  5. **Day Schedule**:
     - Hourly continuous schedule block with time ruler, task commitments, and free-time awareness.
  6. **Split View (Tasks + Calendar)**:
     - Side-by-side productivity command center.
     - Left: Focused task triage. Right: Real-time visual calendar synchronization.

### 4.2 Interactive Panels & Modals
- **Task Details Sheet**: Slides smoothly from right with full editing, checklist/subtasks, reminders, recurring preferences, and calendar sync metadata.
- **Command Task Composer**: Fast keyboard-driven task creator with progressive disclosure (Title -> Enter to add, or expand details: list, due date, priority, reminder).
- **Settings Modal**: Polished preferences dialog covering calendar options, theme, notifications, and Google Account sync mock.
- **Google Auth Landing**: Minimalist, artistic sign-in screen honoring Planora's editorial craft.

---

## 5. Kinetic Motion System

Powered by Motion for React (`framer-motion`):
- **Spring Presets**:
  - `snappy`: `{ type: "spring", stiffness: 450, damping: 32 }` (buttons, checkboxes, chips)
  - `gentle`: `{ type: "spring", stiffness: 300, damping: 28 }` (drawers, sheets, modals)
  - `smooth`: `{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }` (page view morphs)
- **Micro-Interactions**:
  - Checkbox completion: bouncy tick morph + subtle strikethrough sweep + optional subtle confetti celebration on all tasks finished.
  - Calendar date navigation: smooth directional slide.
  - View switching: subtle crossfade + slight vertical elevation lift.
  - Reduced Motion: automatic fallback with `useReducedMotion()`.

---

## 6. Accessibility & Responsiveness (WCAG AA)

- Semantic elements (`main`, `nav`, `header`, `section`, `article`, `dialog`).
- High-contrast text exceeding 4.5:1 ratio for body copy and 3:1 for large text.
- Full keyboard operability:
  - `Ctrl + K`: Global search / Command bar
  - `C`: Create new task
  - `D`: Switch to My Day
  - `M`: Switch to Month Calendar
  - `W`: Switch to Week Calendar
  - `Escape`: Close open drawers and modals
- Responsive breakpoints: Mobile (`<768px`) with bottom quick-nav bar & drawer composer; Tablet (`768px-1024px`); Desktop (`>1024px`).
