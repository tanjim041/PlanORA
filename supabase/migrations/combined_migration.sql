-- ============================================================================
-- PLANORA — Complete Supabase PostgreSQL Schema, RLS & Functions
-- Stage: Prompt 7 — Supabase Database & Backend Integration
-- Run this script in your Supabase SQL Editor or via `supabase db push`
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

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.task_lists enable row level security;
alter table public.tasks enable row level security;
alter table public.subtasks enable row level security;
alter table public.user_preferences enable row level security;

-- Profiles
drop policy if exists "Profiles are viewable by owner" on public.profiles;
create policy "Profiles are viewable by owner" on public.profiles for select using (auth.uid() = id);

drop policy if exists "Profiles are insertable by owner" on public.profiles;
create policy "Profiles are insertable by owner" on public.profiles for insert with check (auth.uid() = id);

drop policy if exists "Profiles are updatable by owner" on public.profiles;
create policy "Profiles are updatable by owner" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Task Lists
drop policy if exists "Task lists viewable by owner" on public.task_lists;
create policy "Task lists viewable by owner" on public.task_lists for select using (auth.uid() = user_id);

drop policy if exists "Task lists insertable by owner" on public.task_lists;
create policy "Task lists insertable by owner" on public.task_lists for insert with check (auth.uid() = user_id);

drop policy if exists "Task lists updatable by owner" on public.task_lists;
create policy "Task lists updatable by owner" on public.task_lists for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Task lists deletable by owner" on public.task_lists;
create policy "Task lists deletable by owner" on public.task_lists for delete using (auth.uid() = user_id);

-- Tasks
drop policy if exists "Tasks viewable by owner" on public.tasks;
create policy "Tasks viewable by owner" on public.tasks for select using (auth.uid() = user_id);

drop policy if exists "Tasks insertable by owner" on public.tasks;
create policy "Tasks insertable by owner" on public.tasks for insert with check (auth.uid() = user_id);

drop policy if exists "Tasks updatable by owner" on public.tasks;
create policy "Tasks updatable by owner" on public.tasks for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Tasks deletable by owner" on public.tasks;
create policy "Tasks deletable by owner" on public.tasks for delete using (auth.uid() = user_id);

-- Subtasks
drop policy if exists "Subtasks viewable by task owner" on public.subtasks;
create policy "Subtasks viewable by task owner" on public.subtasks for select
  using (exists (select 1 from public.tasks where tasks.id = subtasks.task_id and tasks.user_id = auth.uid()));

drop policy if exists "Subtasks insertable by task owner" on public.subtasks;
create policy "Subtasks insertable by task owner" on public.subtasks for insert
  with check (exists (select 1 from public.tasks where tasks.id = subtasks.task_id and tasks.user_id = auth.uid()));

drop policy if exists "Subtasks updatable by task owner" on public.subtasks;
create policy "Subtasks updatable by task owner" on public.subtasks for update
  using (exists (select 1 from public.tasks where tasks.id = subtasks.task_id and tasks.user_id = auth.uid()))
  with check (exists (select 1 from public.tasks where tasks.id = subtasks.task_id and tasks.user_id = auth.uid()));

drop policy if exists "Subtasks deletable by task owner" on public.subtasks;
create policy "Subtasks deletable by task owner" on public.subtasks for delete
  using (exists (select 1 from public.tasks where tasks.id = subtasks.task_id and tasks.user_id = auth.uid()));

-- User Preferences
drop policy if exists "User preferences viewable by owner" on public.user_preferences;
create policy "User preferences viewable by owner" on public.user_preferences for select using (auth.uid() = user_id);

drop policy if exists "User preferences insertable by owner" on public.user_preferences;
create policy "User preferences insertable by owner" on public.user_preferences for insert with check (auth.uid() = user_id);

drop policy if exists "User preferences updatable by owner" on public.user_preferences;
create policy "User preferences updatable by owner" on public.user_preferences for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- AUTOMATION TRIGGERS & FUNCTIONS
-- ============================================================================
create or replace function public.handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at before update on public.profiles for each row execute function public.handle_updated_at();

drop trigger if exists set_task_lists_updated_at on public.task_lists;
create trigger set_task_lists_updated_at before update on public.task_lists for each row execute function public.handle_updated_at();

drop trigger if exists set_tasks_updated_at on public.tasks;
create trigger set_tasks_updated_at before update on public.tasks for each row execute function public.handle_updated_at();

drop trigger if exists set_subtasks_updated_at on public.subtasks;
create trigger set_subtasks_updated_at before update on public.subtasks for each row execute function public.handle_updated_at();

drop trigger if exists set_user_preferences_updated_at on public.user_preferences;
create trigger set_user_preferences_updated_at before update on public.user_preferences for each row execute function public.handle_updated_at();

-- Atomic custom list deletion (Secured with authenticated check & ownership validation)
create or replace function public.delete_custom_list_and_reassign_tasks(
  p_list_id uuid,
  p_user_id uuid default null
) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user_id uuid;
  v_list_exists boolean;
begin
  -- 1. Strictly require authenticated caller
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Authentication required: unauthenticated caller cannot execute this operation';
  end if;

  -- 2. Never trust caller-supplied user ID if different from authenticated session
  if p_user_id is not null and p_user_id != v_user_id then
    raise exception 'Unauthorized operation: user ID mismatch';
  end if;

  -- 3. Validate that the custom list exists and is owned by the authenticated caller
  select exists(
    select 1 from public.task_lists
    where id = p_list_id and user_id = v_user_id
  ) into v_list_exists;

  if not v_list_exists then
    raise exception 'Target list does not exist or does not belong to the authenticated user';
  end if;

  -- 4. Reassign tasks belonging to this user and list to the default 'inbox' list
  update public.tasks
  set list_id = 'inbox', updated_at = now()
  where user_id = v_user_id and list_id = p_list_id::text;

  -- 5. Delete the custom list
  delete from public.task_lists
  where id = p_list_id and user_id = v_user_id;
end;
$$;

revoke all on function public.delete_custom_list_and_reassign_tasks(uuid, uuid) from public;
revoke all on function public.delete_custom_list_and_reassign_tasks(uuid, uuid) from anon;
grant execute on function public.delete_custom_list_and_reassign_tasks(uuid, uuid) to authenticated;
grant execute on function public.delete_custom_list_and_reassign_tasks(uuid, uuid) to service_role;


-- Automatic profile & preferences on auth signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', 'Planora User'),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture', '')
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id, theme, week_start_monday, default_priority, sound_enabled)
  values (new.id, 'system', true, 'medium', true)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ============================================================================
-- 6. Google Calendar Synchronization (Prompt 9)
-- ============================================================================

create table if not exists public.google_calendar_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade unique,
  calendar_id text not null default 'primary',
  calendar_name text not null default 'Primary Calendar',
  encrypted_refresh_token text not null,
  access_token text,
  token_expires_at timestamptz,
  next_sync_token text,
  channel_id text,
  channel_resource_id text,
  channel_expiration timestamptz,
  two_way_enabled boolean not null default false,
  status text not null default 'connected' check (status in ('connected', 'syncing', 'needs_attention', 'disconnected')),
  error_message text,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_gcal_conn_user on public.google_calendar_connections (user_id);
alter table public.google_calendar_connections enable row level security;

create policy "Users can view own calendar connection"
  on public.google_calendar_connections for select
  using (auth.uid() = user_id);

create policy "Users can insert own calendar connection"
  on public.google_calendar_connections for insert
  with check (auth.uid() = user_id);

create policy "Users can update own calendar connection"
  on public.google_calendar_connections for update
  using (auth.uid() = user_id);

create policy "Users can delete own calendar connection"
  on public.google_calendar_connections for delete
  using (auth.uid() = user_id);

create table if not exists public.google_calendar_event_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  google_event_id text not null,
  calendar_id text not null default 'primary',
  etag text,
  sync_hash text,
  status text not null default 'synced' check (status in ('synced', 'pending', 'error')),
  error_message text,
  last_synced_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_event_link_user_task unique (user_id, task_id),
  constraint uq_event_link_user_event unique (user_id, google_event_id)
);

create index if not exists idx_gcal_links_user on public.google_calendar_event_links (user_id);
create index if not exists idx_gcal_links_task on public.google_calendar_event_links (task_id);
create index if not exists idx_gcal_links_event on public.google_calendar_event_links (google_event_id);
alter table public.google_calendar_event_links enable row level security;

create policy "Users can view own event links"
  on public.google_calendar_event_links for select
  using (auth.uid() = user_id);

create policy "Users can insert own event links"
  on public.google_calendar_event_links for insert
  with check (auth.uid() = user_id);

create policy "Users can update own event links"
  on public.google_calendar_event_links for update
  using (auth.uid() = user_id);

create policy "Users can delete own event links"
  on public.google_calendar_event_links for delete
  using (auth.uid() = user_id);

create table if not exists public.google_calendar_sync_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete cascade,
  action text not null check (action in ('create', 'update', 'delete', 'reconcile_inbound')),
  payload jsonb,
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'failed')),
  attempts integer not null default 0,
  last_error text,
  next_attempt_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_gcal_jobs_poll on public.google_calendar_sync_jobs (status, next_attempt_at);
create index if not exists idx_gcal_jobs_user on public.google_calendar_sync_jobs (user_id);
alter table public.google_calendar_sync_jobs enable row level security;

create policy "Users can view own sync jobs"
  on public.google_calendar_sync_jobs for select
  using (auth.uid() = user_id);

create policy "Users can insert own sync jobs"
  on public.google_calendar_sync_jobs for insert
  with check (auth.uid() = user_id);

create policy "Users can update own sync jobs"
  on public.google_calendar_sync_jobs for update
  using (auth.uid() = user_id);

create policy "Users can delete own sync jobs"
  on public.google_calendar_sync_jobs for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- Migration: 20261013000006_calendar_sync_repair.sql
-- Prompt 9.5: Security Hardening & Google Calendar Synchronization Repair
-- ============================================================================

create table if not exists public.google_calendar_credentials (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  encrypted_refresh_token text not null,
  access_token text,
  token_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.google_calendar_credentials enable row level security;
revoke all on public.google_calendar_credentials from anon;
revoke all on public.google_calendar_credentials from authenticated;
grant all on public.google_calendar_credentials to service_role;

create table if not exists public.google_calendar_oauth_states (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  state text not null unique,
  redirect_path text not null default '/settings',
  expires_at timestamptz not null,
  used boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.google_calendar_oauth_states enable row level security;
revoke all on public.google_calendar_oauth_states from anon;
revoke all on public.google_calendar_oauth_states from authenticated;
grant all on public.google_calendar_oauth_states to service_role;
create index if not exists idx_gcal_oauth_states_lookup on public.google_calendar_oauth_states (state, used, expires_at);

alter table public.tasks add column if not exists synced_with_google boolean not null default false;
alter table public.tasks add column if not exists synced_at timestamptz;

alter table public.google_calendar_event_links alter column task_id drop not null;
alter table public.google_calendar_event_links add column if not exists deleted_remotely boolean not null default false;

create index if not exists idx_gcal_jobs_worker on public.google_calendar_sync_jobs (status, next_attempt_at, attempts);

-- ============================================================================
-- Migration: 20261013000007_reminders_and_recurrence.sql
-- ============================================================================

ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS is_recurring BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS reminder_offset INTEGER DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS reminder_channel TEXT DEFAULT 'both' CHECK (reminder_channel IN ('in_app', 'push', 'both'));

CREATE TABLE IF NOT EXISTS recurrence_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  frequency TEXT NOT NULL CHECK (frequency IN ('daily', 'weekdays', 'weekly', 'monthly', 'yearly', 'custom')),
  interval_val INTEGER NOT NULL DEFAULT 1,
  days_of_week INTEGER[] DEFAULT NULL,
  day_of_month INTEGER DEFAULT NULL,
  month_of_year INTEGER DEFAULT NULL,
  end_type TEXT NOT NULL DEFAULT 'never' CHECK (end_type IN ('never', 'on_date', 'after_count')),
  end_date DATE DEFAULT NULL,
  end_count INTEGER DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT unique_task_recurrence_rule UNIQUE (task_id)
);

CREATE INDEX IF NOT EXISTS idx_recurrence_rules_user_id ON recurrence_rules(user_id);
CREATE INDEX IF NOT EXISTS idx_recurrence_rules_task_id ON recurrence_rules(task_id);

CREATE TABLE IF NOT EXISTS task_occurrences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  occurrence_date DATE NOT NULL,
  due_time TEXT DEFAULT NULL,
  completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ DEFAULT NULL,
  skipped BOOLEAN NOT NULL DEFAULT false,
  title_override TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT unique_task_occurrence_date UNIQUE (task_id, occurrence_date)
);

CREATE INDEX IF NOT EXISTS idx_task_occurrences_user_date ON task_occurrences(user_id, occurrence_date);
CREATE INDEX IF NOT EXISTS idx_task_occurrences_task_id ON task_occurrences(task_id);

CREATE TABLE IF NOT EXISTS reminder_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  occurrence_id UUID REFERENCES task_occurrences(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  remind_at TIMESTAMPTZ NOT NULL,
  offset_minutes INTEGER NOT NULL DEFAULT 0,
  channel TEXT NOT NULL DEFAULT 'both' CHECK (channel IN ('in_app', 'push', 'both')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'delivered', 'failed', 'cancelled')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT DEFAULT NULL,
  delivered_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_reminder_jobs_status_remind_at ON reminder_jobs(status, remind_at);
CREATE INDEX IF NOT EXISTS idx_reminder_jobs_user_id ON reminder_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_reminder_jobs_task_id ON reminder_jobs(task_id);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT DEFAULT NULL,
  last_used_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id ON push_subscriptions(user_id);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'reminder' CHECK (type IN ('reminder', 'deadline', 'overdue', 'sync', 'system')),
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, read, created_at DESC);

ALTER TABLE recurrence_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_occurrences ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminder_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  DROP POLICY IF EXISTS "Users can manage own recurrence rules" ON recurrence_rules;
  CREATE POLICY "Users can manage own recurrence rules"
    ON recurrence_rules FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "Users can manage own task occurrences" ON task_occurrences;
  CREATE POLICY "Users can manage own task occurrences"
    ON task_occurrences FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "Users can manage own reminder jobs" ON reminder_jobs;
  CREATE POLICY "Users can manage own reminder jobs"
    ON reminder_jobs FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "Users can manage own push subscriptions" ON push_subscriptions;
  CREATE POLICY "Users can manage own push subscriptions"
    ON push_subscriptions FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "Users can manage own notifications" ON notifications;
  CREATE POLICY "Users can manage own notifications"
    ON notifications FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
END $$;



