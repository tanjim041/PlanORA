-- ============================================================================
-- Migration: 20261013000006_calendar_sync_repair.sql
-- Prompt 9.5: Security Hardening & Google Calendar Synchronization Repair
-- ============================================================================

-- 1. Dedicated Private Credentials Table (Service Role Only)
create table if not exists public.google_calendar_credentials (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  encrypted_refresh_token text not null,
  access_token text,
  token_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Migrate existing tokens from connections to credentials if present
do $$
begin
  if exists (
    select 1 from information_schema.columns 
    where table_name = 'google_calendar_connections' and column_name = 'encrypted_refresh_token'
  ) then
    insert into public.google_calendar_credentials (user_id, encrypted_refresh_token, access_token, token_expires_at, created_at, updated_at)
    select user_id, encrypted_refresh_token, access_token, token_expires_at, created_at, updated_at
    from public.google_calendar_connections
    where encrypted_refresh_token is not null and char_length(encrypted_refresh_token) > 0
    on conflict (user_id) do update set
      encrypted_refresh_token = excluded.encrypted_refresh_token,
      access_token = excluded.access_token,
      token_expires_at = excluded.token_expires_at,
      updated_at = excluded.updated_at;

    -- Clear credentials from public-accessible connections table
    update public.google_calendar_connections set
      encrypted_refresh_token = '',
      access_token = null,
      token_expires_at = null;
  end if;
end $$;

-- Enable RLS on credentials table and strictly block authenticated / anon clients
alter table public.google_calendar_credentials enable row level security;
revoke all on public.google_calendar_credentials from anon;
revoke all on public.google_calendar_credentials from authenticated;
grant all on public.google_calendar_credentials to service_role;

-- 2. OAuth State Nonce Table for Replay & CSRF Protection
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

-- 3. Add Synced Columns to Tasks Table
alter table public.tasks add column if not exists synced_with_google boolean not null default false;
alter table public.tasks add column if not exists synced_at timestamptz;

-- 4. Event Links Tombstone & Foreign Key Safety
-- Make task_id nullable in google_calendar_event_links so deletion tombstones persist
alter table public.google_calendar_event_links alter column task_id drop not null;
alter table public.google_calendar_event_links add column if not exists deleted_remotely boolean not null default false;

-- 5. Add index on sync jobs for prioritized worker processing
create index if not exists idx_gcal_jobs_worker on public.google_calendar_sync_jobs (status, next_attempt_at, attempts);
