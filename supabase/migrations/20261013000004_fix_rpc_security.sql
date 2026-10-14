-- ============================================================================
-- Migration: 20261013000004_fix_rpc_security.sql
-- Prompt 8.5: Critical Remediation for Privileged RPC Authorization
-- Fixes NULL-authentication vulnerability in delete_custom_list_and_reassign_tasks
-- ============================================================================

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

-- Restrict function execution privileges: block anonymous / public access
revoke all on function public.delete_custom_list_and_reassign_tasks(uuid, uuid) from public;
revoke all on function public.delete_custom_list_and_reassign_tasks(uuid, uuid) from anon;
grant execute on function public.delete_custom_list_and_reassign_tasks(uuid, uuid) to authenticated;
grant execute on function public.delete_custom_list_and_reassign_tasks(uuid, uuid) to service_role;
