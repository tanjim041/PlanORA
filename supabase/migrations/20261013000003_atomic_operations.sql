-- ============================================================================
-- PLANORA — Database Schema Migration 003: Atomic Functions & Automation
-- Stage: Prompt 7 — Supabase Database & Backend Integration
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Automatic Timestamp Update Trigger
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

drop trigger if exists set_task_lists_updated_at on public.task_lists;
create trigger set_task_lists_updated_at
  before update on public.task_lists
  for each row execute function public.handle_updated_at();

drop trigger if exists set_tasks_updated_at on public.tasks;
create trigger set_tasks_updated_at
  before update on public.tasks
  for each row execute function public.handle_updated_at();

drop trigger if exists set_subtasks_updated_at on public.subtasks;
create trigger set_subtasks_updated_at
  before update on public.subtasks
  for each row execute function public.handle_updated_at();

drop trigger if exists set_user_preferences_updated_at on public.user_preferences;
create trigger set_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Atomic Custom List Deletion & Task Migration
-- ----------------------------------------------------------------------------
create or replace function public.delete_custom_list_and_reassign_tasks(
  p_list_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Validate caller matches user_id or auth context
  if auth.uid() is not null and auth.uid() != p_user_id then
    raise exception 'Unauthorized operation';
  end if;

  -- Reassign all tasks belonging to this custom list to default 'inbox'
  update public.tasks
  set list_id = 'inbox', updated_at = now()
  where user_id = p_user_id and list_id = p_list_id::text;

  -- Delete the target custom list
  delete from public.task_lists
  where id = p_list_id and user_id = p_user_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- 3. Automatic Profile & Preferences Provisioning on Auth Signup
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Insert default profile
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', 'Planora User'),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture', '')
  )
  on conflict (id) do nothing;

  -- Insert default preferences
  insert into public.user_preferences (user_id, theme, week_start_monday, default_priority, sound_enabled)
  values (new.id, 'system', true, 'medium', true)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
