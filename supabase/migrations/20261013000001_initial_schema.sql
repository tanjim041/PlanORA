-- ============================================================================
-- PLANORA — Database Schema Migration 001: Core Entities & Constraints
-- Stage: Prompt 7 — Supabase Database & Backend Integration
-- ============================================================================

-- Ensure uuid-ossp or pgcrypto is available
create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Profiles Table (public.profiles)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  email text not null,
  full_name text,
  avatar_url text,
  timezone text not null default 'America/New_York',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Task Lists Table (public.task_lists)
-- ----------------------------------------------------------------------------
create table if not exists public.task_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  color text not null default '#3B82F6',
  icon text default 'folder',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_task_lists_user on public.task_lists(user_id, sort_order);

-- ----------------------------------------------------------------------------
-- 3. Tasks Table (public.tasks)
-- ----------------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  list_id text not null default 'inbox',
  title text not null check (char_length(trim(title)) > 0),
  description text not null default '',
  completed boolean not null default false,
  completed_at timestamptz,
  priority text not null check (priority in ('urgent', 'high', 'medium', 'low')) default 'medium',
  is_important boolean not null default false,
  in_my_day boolean not null default false,
  start_date date,
  start_time text,
  due_date date,
  due_time text,
  end_date date,
  end_time text,
  is_all_day boolean not null default false,
  crosses_midnight boolean not null default false,
  duration_minutes integer not null default 60 check (duration_minutes >= 0),
  recurrence text not null check (recurrence in ('none', 'daily', 'weekly', 'monthly', 'yearly')) default 'none',
  reminder_setting text not null default 'none',
  external_event_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint check_dates_valid check (end_date is null or start_date is null or end_date >= start_date)
);

create index if not exists idx_tasks_user_list on public.tasks(user_id, list_id);
create index if not exists idx_tasks_user_due on public.tasks(user_id, due_date);
create index if not exists idx_tasks_user_completed on public.tasks(user_id, completed);
create index if not exists idx_tasks_user_my_day on public.tasks(user_id, in_my_day) where in_my_day = true;

-- ----------------------------------------------------------------------------
-- 4. Subtasks Table (public.subtasks)
-- ----------------------------------------------------------------------------
create table if not exists public.subtasks (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  completed boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_subtasks_task on public.subtasks(task_id, sort_order);

-- ----------------------------------------------------------------------------
-- 5. User Preferences Table (public.user_preferences)
-- ----------------------------------------------------------------------------
create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null check (theme in ('light', 'dark', 'system')) default 'system',
  week_start_monday boolean not null default true,
  default_priority text not null check (default_priority in ('urgent', 'high', 'medium', 'low')) default 'medium',
  sound_enabled boolean not null default true,
  auto_sync_google boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
