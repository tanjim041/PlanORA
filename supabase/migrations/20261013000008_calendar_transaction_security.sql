-- Prompt 9.5 corrective migration. Additive: do not edit already applied history.
-- Apply the whole file as one transaction. No external API calls are performed.
begin;

-- Recover legacy credentials (including installations using the old combined file)
-- before removing the owner-readable columns and their obsolete NOT NULL constraint.
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public'
             and table_name = 'google_calendar_connections' and column_name = 'encrypted_refresh_token') then
    insert into public.google_calendar_credentials
      (user_id, encrypted_refresh_token, access_token, token_expires_at, created_at, updated_at)
    select user_id, encrypted_refresh_token, access_token, token_expires_at, created_at, updated_at
      from public.google_calendar_connections where nullif(encrypted_refresh_token, '') is not null
    on conflict (user_id) do update set
      encrypted_refresh_token = excluded.encrypted_refresh_token,
      access_token = excluded.access_token, token_expires_at = excluded.token_expires_at,
      updated_at = excluded.updated_at
    where excluded.updated_at >= google_calendar_credentials.updated_at;
    alter table public.google_calendar_connections drop column encrypted_refresh_token;
    alter table public.google_calendar_connections drop column if exists access_token;
    alter table public.google_calendar_connections drop column if exists token_expires_at;
  end if;
end $$;

revoke all on public.google_calendar_credentials, public.google_calendar_oauth_states from public, anon, authenticated;
grant all on public.google_calendar_credentials, public.google_calendar_oauth_states to service_role;
-- Metadata is readable by its owner under existing RLS; mutations are server-only.
revoke all on public.google_calendar_connections, public.google_calendar_event_links,
  public.google_calendar_sync_jobs from public, anon, authenticated;
grant select on public.google_calendar_connections, public.google_calendar_event_links,
  public.google_calendar_sync_jobs to authenticated;
grant all on public.google_calendar_connections, public.google_calendar_event_links,
  public.google_calendar_sync_jobs to service_role;

alter table public.google_calendar_oauth_states add column session_binding_hash text;
update public.google_calendar_oauth_states set used = true where session_binding_hash is null;
alter table public.google_calendar_oauth_states add constraint oauth_binding_hash_valid
  check (session_binding_hash is null or session_binding_hash ~ '^[0-9a-f]{64}$');

create function public.create_calendar_oauth_state(p_user_id uuid, p_state text,
  p_binding_hash text, p_redirect_path text) returns void
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if p_user_id is null or p_state is null or length(p_state) < 32
     or p_binding_hash is null or p_binding_hash !~ '^[0-9a-f]{64}$'
     or p_redirect_path is distinct from '/settings' then
    raise exception 'Invalid OAuth state parameters';
  end if;
  insert into public.google_calendar_oauth_states
    (user_id, state, session_binding_hash, redirect_path, expires_at)
  values (p_user_id, p_state, p_binding_hash, p_redirect_path, clock_timestamp() + interval '10 minutes');
end $$;

create function public.consume_calendar_oauth_state(p_user_id uuid, p_state text,
  p_binding_hash text) returns table(redirect_path text)
language sql security definer set search_path = pg_catalog, public as $$
  update public.google_calendar_oauth_states s set used = true
  where s.user_id = p_user_id and s.state = p_state and s.session_binding_hash = p_binding_hash
    and not s.used and s.expires_at > clock_timestamp()
  returning s.redirect_path;
$$;
revoke all on function public.create_calendar_oauth_state(uuid,text,text,text),
  public.consume_calendar_oauth_state(uuid,text,text) from public, anon, authenticated;
grant execute on function public.create_calendar_oauth_state(uuid,text,text,text),
  public.consume_calendar_oauth_state(uuid,text,text) to service_role;

-- Keep deletion links and queued jobs after task removal. Nullable alone did not do this.
alter table public.google_calendar_event_links drop constraint google_calendar_event_links_task_id_fkey;
alter table public.google_calendar_event_links add constraint google_calendar_event_links_task_id_fkey
  foreign key (task_id) references public.tasks(id) on delete set null;
alter table public.google_calendar_sync_jobs drop constraint google_calendar_sync_jobs_task_id_fkey;
alter table public.google_calendar_sync_jobs add constraint google_calendar_sync_jobs_task_id_fkey
  foreign key (task_id) references public.tasks(id) on delete set null;
alter table public.google_calendar_event_links
  add column base_payload jsonb, add column base_task_updated_at timestamptz,
  add column conflict_remote jsonb, add column source_task_id uuid, add column local_payload jsonb;
-- Durable source identity is intentionally not a foreign key. It distinguishes an
-- old remote event awaiting deletion from a restored task with the same local ID.
update public.google_calendar_event_links set source_task_id=task_id where task_id is not null;
update public.google_calendar_event_links l set source_task_id=(j.payload->>'taskId')::uuid
  from public.google_calendar_sync_jobs j
  where l.source_task_id is null and j.user_id=l.user_id
    and j.payload->>'googleEventId'=l.google_event_id
    and j.payload->>'calendarId'=l.calendar_id
    and j.payload->>'taskId' ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
create index gcal_link_source_task on public.google_calendar_event_links(user_id,source_task_id);
create function public.preserve_calendar_link_source() returns trigger
language plpgsql set search_path=pg_catalog,public as $$
begin
  if new.task_id is not null then new.source_task_id:=new.task_id;
  elsif tg_op='UPDATE' then new.source_task_id:=coalesce(old.source_task_id,old.task_id,new.source_task_id);
  end if;
  return new;
end $$;
create trigger preserve_calendar_link_source before insert or update of task_id,source_task_id
  on public.google_calendar_event_links for each row execute function public.preserve_calendar_link_source();
alter table public.google_calendar_sync_jobs add column lease_token uuid,
  add column lease_expires_at timestamptz, add column dedupe_key text;
create unique index gcal_job_dedupe on public.google_calendar_sync_jobs(user_id,dedupe_key)
  where dedupe_key is not null;
alter table public.tasks add column timezone text;
alter table public.google_calendar_connections add column last_sync_attempt_at timestamptz,
  add column sync_page_token text, add column sync_page_base_token text,
  add column calendar_selected boolean not null default false;
-- Existing installations already selected a destination under the previous flow.
update public.google_calendar_connections set calendar_selected=true;
alter table public.tasks drop constraint tasks_recurrence_check;
alter table public.tasks add constraint tasks_recurrence_check
  check (recurrence in ('none','daily','weekdays','weekly','monthly','yearly','custom'));

-- RLS on user_id alone must not permit a child to reference another user's task.
-- Validate existing rows too: inconsistent legacy references block this transaction
-- for operator review instead of silently deleting or transferring private data.
alter table public.tasks add constraint tasks_id_owner_unique unique(id,user_id);
alter table public.recurrence_rules add constraint recurrence_rules_task_owner_fk
  foreign key(task_id,user_id) references public.tasks(id,user_id) on delete cascade;
alter table public.task_occurrences add constraint task_occurrences_task_owner_fk
  foreign key(task_id,user_id) references public.tasks(id,user_id) on delete cascade;
alter table public.reminder_jobs add constraint reminder_jobs_task_owner_fk
  foreign key(task_id,user_id) references public.tasks(id,user_id) on delete cascade;
alter table public.task_occurrences add constraint task_occurrences_id_task_owner_unique unique(id,task_id,user_id);
alter table public.reminder_jobs add constraint reminder_jobs_occurrence_owner_fk
  foreign key(occurrence_id,task_id,user_id) references public.task_occurrences(id,task_id,user_id) on delete cascade;

-- Enforce list ownership even for direct PostgREST writes, without trusting UI checks.
-- Existing invalid list references retain the task and move it to Inbox.
update public.tasks t set list_id = 'inbox' where list_id <> 'inbox' and not exists
  (select 1 from public.task_lists l where l.id::text = t.list_id and l.user_id = t.user_id);
create function public.check_task_list_owner() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if new.list_id <> 'inbox' then
    perform 1 from public.task_lists l where l.id::text = new.list_id
      and l.user_id = new.user_id for key share;
    if not found then raise exception 'Task list does not belong to task owner'; end if;
  end if;
  return new;
end $$;
create trigger task_list_owner before insert or update of list_id,user_id on public.tasks
  for each row execute function public.check_task_list_owner();
create function public.reassign_deleted_list_tasks() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  update public.tasks set list_id = 'inbox' where user_id = old.user_id and list_id = old.id::text;
  return old;
end $$;
create trigger reassign_deleted_list_tasks before delete on public.task_lists
  for each row execute function public.reassign_deleted_list_tasks();

-- Durable transactional outbox, including direct task/subtask mutations.
create function public.enqueue_task_calendar_change() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  t public.tasks%rowtype; c public.google_calendar_connections%rowtype;
  l public.google_calendar_event_links%rowtype; v_action text; v_payload jsonb;
begin
  if current_setting('planora.calendar_inbound', true) = 'true' then
    return coalesce(new,old);
  end if;
  t := case when tg_op = 'DELETE' then old else new end;
  -- Profile/account cascades remove authorization and credentials as a unit.
  -- Do not insert jobs referencing a profile which is itself being deleted.
  if not exists(select 1 from public.profiles where id=t.user_id) then return coalesce(new,old); end if;
  if tg_op = 'UPDATE' and
     (to_jsonb(new) - array['updated_at','synced_with_google','synced_at','external_event_id']) =
     (to_jsonb(old) - array['updated_at','synced_with_google','synced_at','external_event_id']) then
    return new;
  end if;
  select * into c from public.google_calendar_connections where user_id = t.user_id;
  if not found then return coalesce(new,old); end if;
  select * into l from public.google_calendar_event_links where user_id=t.user_id and task_id=t.id;
  if tg_op = 'DELETE' then
    if t.start_date is null and t.due_date is null and l.id is null then return old; end if;
    v_action := 'delete';
    v_payload := jsonb_build_object('taskId',t.id,'linkId',l.id,
      'googleEventId',coalesce(l.google_event_id,'p'||replace(t.id::text,'-','')),
      'calendarId',coalesce(l.calendar_id,c.calendar_id));
  else
    if t.start_date is null and t.due_date is null and l.id is null then return new; end if;
    v_action := case when tg_op='INSERT' then 'create' else 'update' end;
    v_payload := jsonb_build_object('taskId',t.id);
  end if;
  insert into public.google_calendar_sync_jobs(user_id,task_id,action,payload,dedupe_key)
  values(t.user_id,t.id,v_action,v_payload,'task:'||t.id::text||':'||txid_current()::text)
  on conflict(user_id,dedupe_key) where dedupe_key is not null do update
    set action=excluded.action,payload=excluded.payload;
  return coalesce(new,old);
end $$;
create trigger calendar_task_change after insert or update on public.tasks
  for each row execute function public.enqueue_task_calendar_change();
-- BEFORE DELETE captures event IDs before ON DELETE SET NULL changes links.
create trigger calendar_task_delete before delete on public.tasks
  for each row execute function public.enqueue_task_calendar_change();

create function public.enqueue_subtask_calendar_change() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
declare t public.tasks%rowtype; v_task_id uuid;
begin
  if current_setting('planora.calendar_inbound',true) = 'true' then return coalesce(new,old); end if;
  v_task_id := case when tg_op='DELETE' then old.task_id else new.task_id end;
  select * into t from public.tasks where id=v_task_id for update;
  if not found then return coalesce(new,old); end if;
  update public.tasks set updated_at=clock_timestamp() where id=t.id;
  if exists(select 1 from public.google_calendar_connections where user_id=t.user_id)
    and (t.start_date is not null or t.due_date is not null or exists(
      select 1 from public.google_calendar_event_links where user_id=t.user_id and task_id=t.id)) then
    insert into public.google_calendar_sync_jobs(user_id,task_id,action,payload,dedupe_key)
    values(t.user_id,t.id,'update',jsonb_build_object('taskId',t.id),'task:'||t.id::text||':'||txid_current()::text)
    on conflict(user_id,dedupe_key) where dedupe_key is not null do nothing;
  end if;
  return coalesce(new,old);
end $$;
create trigger calendar_subtask_change after insert or update or delete on public.subtasks
  for each row execute function public.enqueue_subtask_calendar_change();

create function public.enqueue_calendar_connection_tasks() returns trigger
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
  if not new.calendar_selected or new.status='disconnected' then return new; end if;
  if tg_op='UPDATE' and old.calendar_selected and old.status<>'disconnected' then return new; end if;
  insert into public.google_calendar_sync_jobs(user_id,task_id,action,payload,dedupe_key)
  select t.user_id,t.id,'update',jsonb_build_object('taskId',t.id),
    'connect:'||new.id::text||':'||t.id::text||':'||txid_current()::text
  from public.tasks t where t.user_id=new.user_id and
    (t.start_date is not null or t.due_date is not null or exists(
      select 1 from public.google_calendar_event_links l where l.user_id=t.user_id and l.task_id=t.id))
  on conflict(user_id,dedupe_key) where dedupe_key is not null do nothing;
  return new;
end $$;
create trigger calendar_connection_backfill after insert or update of calendar_selected,status
  on public.google_calendar_connections for each row execute function public.enqueue_calendar_connection_tasks();

-- A single PostgREST RPC call is one PostgreSQL transaction: constraint failures
-- roll back parent, children, and all outbox rows together.
create function public.save_task_atomic(p_task jsonb,p_subtasks jsonb default null,p_create boolean default false)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_user uuid := auth.uid(); v_id uuid; t public.tasks%rowtype;
  v_patch jsonb; v_sub jsonb; v_index integer := 0; v_result jsonb;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_task) <> 'object' then raise exception 'Task object required'; end if;
  if p_task ? 'user_id' and (p_task->>'user_id')::uuid is distinct from v_user then
    raise exception 'Task owner mismatch';
  end if;
  v_id := (p_task->>'id')::uuid;
  if v_id is null then raise exception 'Task ID required'; end if;
  if p_subtasks is not null and jsonb_typeof(p_subtasks)<>'array' then raise exception 'Subtask array required'; end if;
  if p_create then
    insert into public.tasks(id,user_id,title) values(v_id,v_user,p_task->>'title');
  end if;
  select * into t from public.tasks where id=v_id and user_id=v_user for update;
  if not found then raise exception 'Task does not exist or access denied'; end if;
  select coalesce(jsonb_object_agg(key,value),'{}'::jsonb) into v_patch from jsonb_each(p_task)
    where key=any(array['title','description','list_id','completed','completed_at','priority','is_important',
      'in_my_day','start_date','start_time','due_date','due_time','end_date','end_time','is_all_day',
      'crosses_midnight','duration_minutes','recurrence','reminder_setting','timezone',
      'is_recurring','reminder_offset','reminder_channel']);
  t := jsonb_populate_record(t,v_patch);
  update public.tasks set title=t.title, description=t.description,list_id=t.list_id,
    completed=t.completed,completed_at=t.completed_at,priority=t.priority,is_important=t.is_important,
    in_my_day=t.in_my_day,start_date=t.start_date,start_time=t.start_time,due_date=t.due_date,
    due_time=t.due_time,end_date=t.end_date,end_time=t.end_time,is_all_day=t.is_all_day,
    crosses_midnight=t.crosses_midnight,duration_minutes=t.duration_minutes,recurrence=t.recurrence,
    reminder_setting=t.reminder_setting,timezone=t.timezone,is_recurring=t.is_recurring,
    reminder_offset=t.reminder_offset,reminder_channel=t.reminder_channel where id=v_id;
  if p_subtasks is not null then
    delete from public.subtasks where task_id=v_id;
    for v_sub in select value from jsonb_array_elements(p_subtasks) loop
      insert into public.subtasks(id,task_id,title,completed,sort_order)
      values(coalesce((v_sub->>'id')::uuid,gen_random_uuid()),v_id,v_sub->>'title',
        coalesce((v_sub->>'completed')::boolean,false),v_index);
      v_index := v_index+1;
    end loop;
  end if;
  if p_task ? 'recurrence_rule' then
    if p_task->'recurrence_rule' = 'null'::jsonb then
      delete from public.recurrence_rules where task_id=v_id and user_id=v_user;
    else
      v_sub:=p_task->'recurrence_rule';
      insert into public.recurrence_rules(task_id,user_id,frequency,interval_val,days_of_week,
        day_of_month,month_of_year,end_type,end_date,end_count)
      values(v_id,v_user,v_sub->>'frequency',coalesce((v_sub->>'interval_val')::integer,1),
        case when jsonb_typeof(v_sub->'days_of_week')='array' then
          array(select jsonb_array_elements_text(v_sub->'days_of_week')::integer) else null end,
        (v_sub->>'day_of_month')::integer,(v_sub->>'month_of_year')::integer,
        coalesce(v_sub->>'end_type','never'),(v_sub->>'end_date')::date,(v_sub->>'end_count')::integer)
      on conflict(task_id) do update set frequency=excluded.frequency,interval_val=excluded.interval_val,
        days_of_week=excluded.days_of_week,day_of_month=excluded.day_of_month,month_of_year=excluded.month_of_year,
        end_type=excluded.end_type,end_date=excluded.end_date,end_count=excluded.end_count,updated_at=clock_timestamp();
    end if;
  end if;
  select to_jsonb(x)||jsonb_build_object('subtasks',coalesce((select jsonb_agg(s order by s.sort_order)
    from public.subtasks s where s.task_id=x.id),'[]'::jsonb),'recurrence_rule',
    (select to_jsonb(r) from public.recurrence_rules r where r.task_id=x.id)) into v_result from public.tasks x where x.id=v_id;
  return v_result;
end $$;
create function public.delete_task_atomic(p_task_id uuid) returns void
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  delete from public.tasks where id=p_task_id and user_id=auth.uid();
end $$;
revoke all on function public.save_task_atomic(jsonb,jsonb,boolean),public.delete_task_atomic(uuid) from public, anon;
grant execute on function public.save_task_atomic(jsonb,jsonb,boolean),public.delete_task_atomic(uuid) to authenticated;

-- Queue leasing is atomic, recovers crashed workers, and fences stale completion writes.
create function public.claim_calendar_sync_jobs(p_user_id uuid default null,p_limit integer default 10,
  p_lease_seconds integer default 120) returns setof public.google_calendar_sync_jobs
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  update public.google_calendar_sync_jobs set status='failed',
    last_error='Worker lease expired after final attempt',lease_token=null,lease_expires_at=null,
    updated_at=clock_timestamp()
    where (p_user_id is null or user_id=p_user_id) and status='processing'
      and attempts>=5 and lease_expires_at<clock_timestamp();
  return query
  with candidates as (
    select id from public.google_calendar_sync_jobs
    where (p_user_id is null or user_id=p_user_id) and attempts<5 and
      ((status in ('pending','failed') and next_attempt_at<=clock_timestamp()) or
       (status='processing' and lease_expires_at<clock_timestamp()))
    order by next_attempt_at,created_at,id for update skip locked limit greatest(1,least(p_limit,50))
  ) update public.google_calendar_sync_jobs j set status='processing',attempts=attempts+1,
      lease_token=gen_random_uuid(),lease_expires_at=clock_timestamp()+make_interval(secs=>greatest(30,least(p_lease_seconds,600))),
      updated_at=clock_timestamp() from candidates c where j.id=c.id returning j.*;
end
$$;
create function public.finish_calendar_sync_job(p_job_id uuid,p_lease_token uuid,p_error text default null,
  p_next_attempt_at timestamptz default null) returns boolean
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  update public.google_calendar_sync_jobs set
    status=case when p_error is null then 'completed' when attempts>=5 then 'failed' else 'pending' end,
    last_error=p_error,next_attempt_at=coalesce(p_next_attempt_at,clock_timestamp()),
    lease_token=null,lease_expires_at=null,updated_at=clock_timestamp()
    where id=p_job_id and status='processing' and lease_token=p_lease_token and lease_expires_at>clock_timestamp();
  return found;
end $$;
create table public.google_calendar_sync_locks(
  user_id uuid primary key references public.profiles(id) on delete cascade,
  lease_token uuid not null,lease_expires_at timestamptz not null
);
alter table public.google_calendar_sync_locks enable row level security;
revoke all on public.google_calendar_sync_locks from public,anon,authenticated;
grant all on public.google_calendar_sync_locks to service_role;
create function public.acquire_calendar_sync_lock(p_user_id uuid,p_lease_seconds integer default 120) returns uuid
language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_token uuid;
begin
  perform 1 from public.google_calendar_connections where user_id=p_user_id for update;
  if not found then return null; end if;
  insert into public.google_calendar_sync_locks(user_id,lease_token,lease_expires_at)
  values(p_user_id,gen_random_uuid(),clock_timestamp()+make_interval(secs=>greatest(30,least(p_lease_seconds,600))))
  on conflict(user_id) do update set lease_token=excluded.lease_token,lease_expires_at=excluded.lease_expires_at
    where google_calendar_sync_locks.lease_expires_at<clock_timestamp()
  returning lease_token into v_token;
  return v_token;
end $$;
create function public.release_calendar_sync_lock(p_user_id uuid,p_lease_token uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  delete from public.google_calendar_sync_locks where user_id=p_user_id and lease_token=p_lease_token;
  return found;
end $$;
revoke all on function public.claim_calendar_sync_jobs(uuid,integer,integer),
  public.finish_calendar_sync_job(uuid,uuid,text,timestamptz),public.acquire_calendar_sync_lock(uuid,integer),
  public.release_calendar_sync_lock(uuid,uuid) from public,anon,authenticated;
grant execute on function public.claim_calendar_sync_jobs(uuid,integer,integer),
  public.finish_calendar_sync_job(uuid,uuid,text,timestamptz),public.acquire_calendar_sync_lock(uuid,integer),
  public.release_calendar_sync_lock(uuid,uuid) to service_role;

-- Compare-and-set protects edits made while Google's response was in flight.
create function public.apply_calendar_remote(p_user_id uuid,p_task_id uuid,p_expected_updated_at timestamptz,
  p_updates jsonb,p_link_id uuid,p_etag text,p_payload jsonb,p_hash text,p_deleted boolean default false,
  p_local_payload jsonb default null)
returns boolean language plpgsql security definer set search_path=pg_catalog,public as $$
declare t public.tasks%rowtype; v_patch jsonb; v_prior text;
begin
  select * into t from public.tasks where id=p_task_id and user_id=p_user_id for update;
  if not found or t.updated_at is distinct from p_expected_updated_at then return false; end if;
  perform 1 from public.google_calendar_event_links where id=p_link_id and user_id=p_user_id and task_id=p_task_id for update;
  if not found then return false; end if;
  select coalesce(jsonb_object_agg(key,value),'{}'::jsonb) into v_patch from jsonb_each(p_updates)
    where key=any(array['title','description','priority','completed','completed_at','start_date','start_time','due_date','due_time',
      'end_date','end_time','is_all_day','crosses_midnight','timezone','duration_minutes']);
  t:=jsonb_populate_record(t,v_patch);
  if p_deleted then
    t.start_date:=null; t.start_time:=null; t.due_date:=null; t.due_time:=null;
    t.end_date:=null; t.end_time:=null;
  end if;
  v_prior:=current_setting('planora.calendar_inbound',true);
  perform set_config('planora.calendar_inbound','true',true);
  update public.tasks set title=t.title,description=t.description,priority=t.priority,
    completed=t.completed,completed_at=t.completed_at,
    start_date=t.start_date,start_time=t.start_time,due_date=t.due_date,due_time=t.due_time,
    end_date=t.end_date,end_time=t.end_time,is_all_day=t.is_all_day,crosses_midnight=t.crosses_midnight,
    timezone=t.timezone,duration_minutes=t.duration_minutes,synced_with_google=not p_deleted,
    synced_at=clock_timestamp(),external_event_id=case when p_deleted then null else external_event_id end
    where id=p_task_id returning * into t;
  update public.google_calendar_event_links set etag=p_etag,base_payload=p_payload,sync_hash=p_hash,
    local_payload=p_local_payload,
    base_task_updated_at=t.updated_at,conflict_remote=null,deleted_remotely=p_deleted,
    status='synced',error_message=null,last_synced_at=clock_timestamp(),updated_at=clock_timestamp()
    where id=p_link_id;
  perform set_config('planora.calendar_inbound',coalesce(v_prior,''),true);
  return true;
end $$;
revoke all on function public.apply_calendar_remote(uuid,uuid,timestamptz,jsonb,uuid,text,jsonb,text,boolean,jsonb)
  from public,anon,authenticated;
grant execute on function public.apply_calendar_remote(uuid,uuid,timestamptz,jsonb,uuid,text,jsonb,text,boolean,jsonb) to service_role;

create function public.select_calendar_connection(p_user_id uuid,p_calendar_id text,p_calendar_name text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare c public.google_calendar_connections%rowtype;
begin
  select * into c from public.google_calendar_connections where user_id=p_user_id for update;
  if not found then raise exception 'Calendar connection required'; end if;
  if nullif(trim(p_calendar_id),'') is null then raise exception 'Calendar ID required'; end if;
  if c.calendar_id is distinct from p_calendar_id then
    if exists(select 1 from public.google_calendar_sync_locks where user_id=p_user_id and lease_expires_at>clock_timestamp())
      or exists(select 1 from public.google_calendar_event_links where user_id=p_user_id and not deleted_remotely)
      or exists(select 1 from public.google_calendar_sync_jobs where user_id=p_user_id and
        action='delete' and status<>'completed') then
      raise exception 'Disconnect and finish existing calendar synchronization before switching calendars';
    end if;
  end if;
  update public.google_calendar_connections set calendar_id=p_calendar_id,calendar_name=p_calendar_name,
    calendar_selected=true,
    next_sync_token=case when c.calendar_id is distinct from p_calendar_id then null else next_sync_token end,
    sync_page_token=case when c.calendar_id is distinct from p_calendar_id then null else sync_page_token end,
    sync_page_base_token=case when c.calendar_id is distinct from p_calendar_id then null else sync_page_base_token end,
    updated_at=clock_timestamp() where user_id=p_user_id returning * into c;
  return to_jsonb(c);
end $$;
revoke all on function public.select_calendar_connection(uuid,text,text) from public,anon,authenticated;
grant execute on function public.select_calendar_connection(uuid,text,text) to service_role;

-- Trigger-only functions are not callable application RPCs.
revoke all on function public.check_task_list_owner(),public.reassign_deleted_list_tasks(),
  public.enqueue_task_calendar_change(),public.enqueue_subtask_calendar_change(),
  public.preserve_calendar_link_source(),public.enqueue_calendar_connection_tasks() from public,anon,authenticated;
commit;
