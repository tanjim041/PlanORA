-- ============================================================================
-- PLANORA — Database Schema Migration 002: Row Level Security (RLS)
-- Stage: Prompt 7 — Supabase Database & Backend Integration
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Enable RLS on All User-Owned Tables
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.task_lists enable row level security;
alter table public.tasks enable row level security;
alter table public.subtasks enable row level security;
alter table public.user_preferences enable row level security;

-- ----------------------------------------------------------------------------
-- 2. Profiles Policies
-- ----------------------------------------------------------------------------
drop policy if exists "Profiles are viewable by owner" on public.profiles;
create policy "Profiles are viewable by owner"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Profiles are insertable by owner" on public.profiles;
create policy "Profiles are insertable by owner"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Profiles are updatable by owner" on public.profiles;
create policy "Profiles are updatable by owner"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- 3. Task Lists Policies
-- ----------------------------------------------------------------------------
drop policy if exists "Task lists viewable by owner" on public.task_lists;
create policy "Task lists viewable by owner"
  on public.task_lists for select
  using (auth.uid() = user_id);

drop policy if exists "Task lists insertable by owner" on public.task_lists;
create policy "Task lists insertable by owner"
  on public.task_lists for insert
  with check (auth.uid() = user_id);

drop policy if exists "Task lists updatable by owner" on public.task_lists;
create policy "Task lists updatable by owner"
  on public.task_lists for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Task lists deletable by owner" on public.task_lists;
create policy "Task lists deletable by owner"
  on public.task_lists for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 4. Tasks Policies
-- ----------------------------------------------------------------------------
drop policy if exists "Tasks viewable by owner" on public.tasks;
create policy "Tasks viewable by owner"
  on public.tasks for select
  using (auth.uid() = user_id);

drop policy if exists "Tasks insertable by owner" on public.tasks;
create policy "Tasks insertable by owner"
  on public.tasks for insert
  with check (auth.uid() = user_id);

drop policy if exists "Tasks updatable by owner" on public.tasks;
create policy "Tasks updatable by owner"
  on public.tasks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Tasks deletable by owner" on public.tasks;
create policy "Tasks deletable by owner"
  on public.tasks for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. Subtasks Policies (Scoped via Task Ownership)
-- ----------------------------------------------------------------------------
drop policy if exists "Subtasks viewable by task owner" on public.subtasks;
create policy "Subtasks viewable by task owner"
  on public.subtasks for select
  using (
    exists (
      select 1 from public.tasks
      where tasks.id = subtasks.task_id
        and tasks.user_id = auth.uid()
    )
  );

drop policy if exists "Subtasks insertable by task owner" on public.subtasks;
create policy "Subtasks insertable by task owner"
  on public.subtasks for insert
  with check (
    exists (
      select 1 from public.tasks
      where tasks.id = subtasks.task_id
        and tasks.user_id = auth.uid()
    )
  );

drop policy if exists "Subtasks updatable by task owner" on public.subtasks;
create policy "Subtasks updatable by task owner"
  on public.subtasks for update
  using (
    exists (
      select 1 from public.tasks
      where tasks.id = subtasks.task_id
        and tasks.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.tasks
      where tasks.id = subtasks.task_id
        and tasks.user_id = auth.uid()
    )
  );

drop policy if exists "Subtasks deletable by task owner" on public.subtasks;
create policy "Subtasks deletable by task owner"
  on public.subtasks for delete
  using (
    exists (
      select 1 from public.tasks
      where tasks.id = subtasks.task_id
        and tasks.user_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 6. User Preferences Policies
-- ----------------------------------------------------------------------------
drop policy if exists "User preferences viewable by owner" on public.user_preferences;
create policy "User preferences viewable by owner"
  on public.user_preferences for select
  using (auth.uid() = user_id);

drop policy if exists "User preferences insertable by owner" on public.user_preferences;
create policy "User preferences insertable by owner"
  on public.user_preferences for insert
  with check (auth.uid() = user_id);

drop policy if exists "User preferences updatable by owner" on public.user_preferences;
create policy "User preferences updatable by owner"
  on public.user_preferences for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
