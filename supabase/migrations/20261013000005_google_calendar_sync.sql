-- ============================================================================
-- Migration: 20261013000005_google_calendar_sync.sql
-- Prompt 9: Google Calendar API & Automatic Synchronization
-- Creates tables, indexes, and RLS policies for Google Calendar integration
-- ============================================================================

-- 1. Google Calendar Connections Table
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

-- Index for user lookup
create index if not exists idx_gcal_conn_user on public.google_calendar_connections (user_id);

-- Enable RLS
alter table public.google_calendar_connections enable row level security;

-- RLS Policies for google_calendar_connections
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


-- 2. Google Calendar Event Links Table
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

-- Indexes for performance
create index if not exists idx_gcal_links_user on public.google_calendar_event_links (user_id);
create index if not exists idx_gcal_links_task on public.google_calendar_event_links (task_id);
create index if not exists idx_gcal_links_event on public.google_calendar_event_links (google_event_id);

-- Enable RLS
alter table public.google_calendar_event_links enable row level security;

-- RLS Policies for google_calendar_event_links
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


-- 3. Google Calendar Sync Jobs Table (Durable Queue)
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

-- Index for queue polling
create index if not exists idx_gcal_jobs_poll on public.google_calendar_sync_jobs (status, next_attempt_at);
create index if not exists idx_gcal_jobs_user on public.google_calendar_sync_jobs (user_id);

-- Enable RLS
alter table public.google_calendar_sync_jobs enable row level security;

-- RLS Policies for google_calendar_sync_jobs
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
