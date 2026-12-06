import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseTaskRepository } from '@/services/supabase/supabase-task-repository';

// Real PostgreSQL (WASM), not a mock query builder. This verifies SQL transactions,
// constraints, RLS and grants locally; it is not a live Supabase/Google test.
const USER = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const TASK = '33333333-3333-4333-8333-333333333333';
const SUB = '44444444-4444-4444-8444-444444444444';
const LINK = '55555555-5555-4555-8555-555555555555';
const LIST = '66666666-6666-4666-8666-666666666666';
let db: PGlite;
let migratedCredentials: Array<{user_id:string;encrypted_refresh_token:string}>;
const bootstrapSQL = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  grant usage on schema public,auth to anon,authenticated,service_role;
  grant execute on function auth.uid() to anon,authenticated,service_role;
  alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
`;

async function asUser(id = USER) {
  await db.exec(`reset role; set role authenticated; select set_config('request.jwt.claim.sub','${id}',false);`);
}
async function scalar<T = unknown>(sql: string, params: unknown[] = []): Promise<T> {
  const result = await db.query<Record<string, T>>(sql, params);
  return Object.values(result.rows[0])[0];
}
async function save(patch: Record<string, unknown>, subtasks: unknown = [], create = true) {
  return scalar<Record<string, unknown>>('select public.save_task_atomic($1::jsonb,$2::jsonb,$3)',
    [JSON.stringify({ id: TASK, title: 'Before', start_date: '2026-10-14', ...patch }),
      subtasks === null ? null : JSON.stringify(subtasks), create]);
}

describe('Calendar corrective migration executed by PostgreSQL', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(bootstrapSQL);
    const directory = path.resolve('supabase/migrations');
    for (const file of (await readdir(directory)).filter((name) => /^\d+_.+\.sql$/.test(name)).sort()) {
      let sql = await readFile(path.join(directory, file), 'utf8');
      // PGlite has built-in gen_random_uuid; the optional pgcrypto extension bundle is not needed.
      sql = sql.replace(/create extension if not exists "pgcrypto";/i, '');
      await db.exec(sql);
      if (file.includes('000005_')) {
        await db.exec(`insert into auth.users(id,email) values('${USER}','legacy@example.test'),('${OTHER}','combined@example.test');
          insert into google_calendar_connections(user_id,encrypted_refresh_token,access_token)
          values('${USER}','legacy-encrypted-fixture','legacy-access-fixture');`);
      }
      if (file.includes('000007_')) {
        // Simulate tokens left in metadata by the prior combined-file upgrade path.
        await db.exec(`insert into google_calendar_connections(user_id,encrypted_refresh_token,access_token)
          values('${OTHER}','combined-encrypted-fixture','combined-access-fixture');`);
      }
    }
    migratedCredentials=(await db.query<{user_id:string;encrypted_refresh_token:string}>(
      'select user_id,encrypted_refresh_token from google_calendar_credentials order by user_id')).rows;
  }, 30_000);

  beforeEach(async () => {
    await db.exec(`reset role; truncate auth.users cascade;
      insert into auth.users(id,email) values('${USER}','owner@example.test'),('${OTHER}','other@example.test');
      insert into public.google_calendar_connections(user_id,calendar_selected) values('${USER}',true);`);
    await asUser();
  });
  afterAll(async () => { await db?.close(); });

  it('preserves credentials from both numbered and old combined migration upgrade paths', () => {
    expect(migratedCredentials).toEqual([
      {user_id:USER,encrypted_refresh_token:'legacy-encrypted-fixture'},
      {user_id:OTHER,encrypted_refresh_token:'combined-encrypted-fixture'},
    ]);
  });

  it('executes the generated combined schema on a fresh database', async () => {
    const fresh = new PGlite();
    try {
      await fresh.exec(bootstrapSQL);
      const sql = (await readFile(path.resolve('supabase/migrations/combined_migration.sql'),'utf8'))
        .replace(/create extension if not exists "pgcrypto";/i,'');
      await fresh.exec(sql);
      const result=await fresh.query<{available:boolean}>("select to_regprocedure('public.save_task_atomic(jsonb,jsonb,boolean)') is not null as available");
      expect(result.rows[0].available).toBe(true);
      const access=await fresh.query<{allowed:boolean}>("select has_table_privilege('authenticated','public.google_calendar_credentials','SELECT') as allowed");
      expect(access.rows[0].allowed).toBe(false);
    } finally { await fresh.close(); }
  },20_000);

  it('rolls back parent, subtask replacement and outbox if a child fails', async () => {
    await save({}, [{ id: SUB, title: 'Existing child' }]);
    const jobsBefore = await scalar('select count(*)::int from google_calendar_sync_jobs');
    await expect(save({ title: 'Should roll back' }, [{ id: SUB, title: '' }], false)).rejects.toThrow();
    expect(await scalar('select title from tasks where id=$1', [TASK])).toBe('Before');
    expect(await scalar('select title from subtasks where id=$1', [SUB])).toBe('Existing child');
    expect(await scalar('select count(*)::int from google_calendar_sync_jobs')).toBe(jobsBefore);
    await db.exec('reset role; delete from tasks; delete from google_calendar_sync_jobs;');
    await asUser();
    await expect(save({}, [{ title: '' }])).rejects.toThrow();
    expect(await scalar('select count(*)::int from tasks')).toBe(0);
    expect(await scalar('select count(*)::int from google_calendar_sync_jobs')).toBe(0);
  });

  it('runs the actual repository create/update/delete path through transactional PostgreSQL RPCs', async () => {
    const client={
      auth:{ getUser:async()=>({data:{user:{id:USER}}}) },
      rpc:async(name:string,args:Record<string,unknown>)=>{
        try {
          const data=name==='save_task_atomic'
            ? await scalar('select save_task_atomic($1::jsonb,$2::jsonb,$3)',[
              JSON.stringify(args.p_task),args.p_subtasks===null?null:JSON.stringify(args.p_subtasks),args.p_create])
            : await scalar('select delete_task_atomic($1)',[args.p_task_id]);
          return {data,error:null};
        } catch(error) { return {data:null,error}; }
      },
    } as unknown as SupabaseClient;
    const repository=new SupabaseTaskRepository(client);
    const created=await repository.createTask({
      id:TASK,title:'Created via repository',completed:false,priority:'high',listId:'inbox',
      startDate:'2026-10-14',startTime:'12:00',timezone:'Asia/Dhaka',isImportant:false,inMyDay:false,
      subtasks:[{id:SUB,title:'Child',completed:false}],createdAt:new Date().toISOString(),
      repeat:'weekly',recurrenceRule:{frequency:'weekly',interval:2,endType:'never'},
    });
    expect(created.subtasks[0].id).toBe(SUB);
    expect(created.timezone).toBe('Asia/Dhaka');
    expect(created.recurrenceRule?.interval).toBe(2);
    await expect(repository.updateTask(TASK,{title:'Rollback',subtasks:[{id:SUB,title:' ',completed:true}]})).rejects.toThrow();
    expect(await scalar('select title from tasks where id=$1',[TASK])).toBe('Created via repository');
    const updated=await repository.updateTask(TASK,{title:'Saved',startTime:undefined,subtasks:[{id:SUB,title:'Child',completed:true}]});
    expect(updated.startTime).toBeUndefined();
    expect(updated.subtasks[0].completed).toBe(true);
    await repository.deleteTask(TASK);
    expect(await scalar('select count(*)::int from tasks')).toBe(0);
    expect(await scalar('select count(*)::int from google_calendar_sync_jobs where action=\'delete\'')).toBe(1);
  });

  it('rejects cross-owner tasks and list references at database level', async () => {
    await db.exec(`reset role; insert into task_lists(id,user_id,name) values('${LIST}','${OTHER}','Private');`);
    await asUser();
    await expect(save({ list_id: LIST })).rejects.toThrow(/owner/);
    await save({});
    await asUser(OTHER);
    await expect(save({ title: 'Forged' }, null, false)).rejects.toThrow(/access denied/);
    await expect(db.query('update tasks set list_id=$1 where id=$2', [LIST, TASK])).resolves.toMatchObject({ affectedRows: 0 });
    await asUser();
    await expect(db.query('update tasks set list_id=$1 where id=$2', [LIST, TASK])).rejects.toThrow(/owner/);
  });

  it('rejects cross-owner recurrence, occurrence, and reminder references', async () => {
    await save({});
    await asUser(OTHER);
    await expect(db.query("insert into recurrence_rules(task_id,user_id,frequency) values($1,$2,'daily')",[TASK,OTHER])).rejects.toThrow(/foreign key/);
    await expect(db.query("insert into task_occurrences(task_id,user_id,occurrence_date) values($1,$2,'2026-10-14')",[TASK,OTHER])).rejects.toThrow(/foreign key/);
    await expect(db.query("insert into reminder_jobs(task_id,user_id,remind_at) values($1,$2,now())",[TASK,OTHER])).rejects.toThrow(/foreign key/);
    await asUser();
    await db.query("insert into task_occurrences(id,task_id,user_id,occurrence_date) values($1,$2,$3,'2026-10-14')",[SUB,TASK,USER]);
    const otherTask='77777777-7777-4777-8777-777777777777';
    await save({id:otherTask});
    await expect(db.query("insert into reminder_jobs(task_id,user_id,occurrence_id,remind_at) values($1,$2,$3,now())",[otherTask,USER,SUB])).rejects.toThrow(/foreign key/);
  });

  it('denies credentials, nonce reads, queue tampering and privileged RPCs to authenticated users', async () => {
    await expect(db.query('select * from google_calendar_credentials')).rejects.toThrow(/permission denied/);
    await expect(db.query('select * from google_calendar_oauth_states')).rejects.toThrow(/permission denied/);
    await expect(db.query('insert into google_calendar_sync_jobs(user_id,action) values($1,$2)',[USER,'delete'])).rejects.toThrow(/permission denied/);
    await expect(db.query('select * from claim_calendar_sync_jobs()')).rejects.toThrow(/permission denied/);
    await expect(db.query('update google_calendar_connections set calendar_id=$1',['victim'])).rejects.toThrow(/permission denied/);
    const columns = await db.query<{column_name: string}>("select column_name from information_schema.columns where table_name='google_calendar_connections'");
    expect(columns.rows.map((row) => row.column_name)).not.toContain('encrypted_refresh_token');
    expect(columns.rows.map((row) => row.column_name)).not.toContain('access_token');
    expect(await scalar('select count(*)::int from google_calendar_connections')).toBe(1);
  });

  it('atomically consumes user/session-bound expiring states once', async () => {
    await db.exec('reset role; set role service_role;');
    const state = 'nonce'.repeat(10), binding = 'a'.repeat(64);
    await db.query('select create_calendar_oauth_state($1,$2,$3,$4)',[USER,state,binding,'/settings']);
    expect((await db.query('select * from consume_calendar_oauth_state($1,$2,$3)',[OTHER,state,binding])).rows).toHaveLength(0);
    expect((await db.query('select * from consume_calendar_oauth_state($1,$2,$3)',[USER,state,'b'.repeat(64)])).rows).toHaveLength(0);
    const first = await db.query('select * from consume_calendar_oauth_state($1,$2,$3)',[USER,state,binding]);
    expect(first.rows).toHaveLength(1);
    expect((await db.query('select * from consume_calendar_oauth_state($1,$2,$3)',[USER,state,binding])).rows).toHaveLength(0);
    await db.query('select create_calendar_oauth_state($1,$2,$3,$4)',[USER,state+'expired',binding,'/settings']);
    await db.exec("update google_calendar_oauth_states set expires_at=clock_timestamp()-interval '1 second';");
    expect((await db.query('select * from consume_calendar_oauth_state($1,$2,$3)',[USER,state+'expired',binding])).rows).toHaveLength(0);
  });

  it('keeps delete payload and link tombstone after cascading child deletion', async () => {
    await save({}, [{id:SUB,title:'Child'}]);
    await db.exec(`reset role; insert into google_calendar_event_links(id,user_id,task_id,google_event_id,calendar_id)
      values('${LINK}','${USER}','${TASK}','remote-event','chosen-calendar');`);
    await asUser();
    await db.query('select delete_task_atomic($1)',[TASK]);
    const { rows } = await db.query<{task_id: string|null,payload: Record<string,unknown>}>('select task_id,payload from google_calendar_sync_jobs where action=\'delete\'');
    expect(rows).toHaveLength(1);
    expect(rows[0].task_id).toBeNull();
    expect(rows[0].payload).toMatchObject({taskId:TASK,googleEventId:'remote-event',calendarId:'chosen-calendar',linkId:LINK});
    expect(await scalar('select task_id from google_calendar_event_links where id=$1',[LINK])).toBeNull();
    expect(await scalar('select source_task_id from google_calendar_event_links where id=$1',[LINK])).toBe(TASK);
    expect(await scalar('select count(*)::int from subtasks')).toBe(0);
    await save({title:'Restored'});
    expect(await scalar('select task_id from google_calendar_event_links where id=$1',[LINK])).toBeNull();
    expect(await scalar('select source_task_id from google_calendar_event_links where id=$1',[LINK])).toBe(TASK);
    expect(await scalar('select payload->>\'googleEventId\' from google_calendar_sync_jobs where action=\'delete\'')).toBe('remote-event');
  });

  it('leases jobs once, reclaims expired work, and fences stale worker completion', async () => {
    await save({});
    await db.exec('reset role; set role service_role;');
    const first = (await db.query<{id:string,lease_token:string,attempts:number}>('select * from claim_calendar_sync_jobs($1,1,120)',[USER])).rows[0];
    expect(first.attempts).toBe(1);
    expect((await db.query('select * from claim_calendar_sync_jobs($1,1,120)',[USER])).rows).toHaveLength(0);
    await db.exec("update google_calendar_sync_jobs set lease_expires_at=clock_timestamp()-interval '1 second';");
    const second = (await db.query<{id:string,lease_token:string,attempts:number}>('select * from claim_calendar_sync_jobs($1,1,120)',[USER])).rows[0];
    expect(second.attempts).toBe(2); expect(second.lease_token).not.toBe(first.lease_token);
    expect(await scalar('select finish_calendar_sync_job($1,$2)',[first.id,first.lease_token])).toBe(false);
    expect(await scalar('select finish_calendar_sync_job($1,$2)',[second.id,second.lease_token])).toBe(true);
    const lease=await scalar<string>('select acquire_calendar_sync_lock($1)',[USER]);
    expect(lease).toBeTruthy();
    expect(await scalar('select acquire_calendar_sync_lock($1)',[USER])).toBeNull();
    expect(await scalar('select release_calendar_sync_lock($1,$2)',[USER,SUB])).toBe(false);
    expect(await scalar('select release_calendar_sync_lock($1,$2)',[USER,lease])).toBe(true);
    await db.exec("update google_calendar_sync_jobs set status='processing',attempts=5,lease_expires_at=clock_timestamp()-interval '1 second';");
    expect((await db.query('select * from claim_calendar_sync_jobs($1)',[USER])).rows).toHaveLength(0);
    expect(await scalar('select status from google_calendar_sync_jobs')).toBe('failed');
  });

  it('rejects calendar switching while durable event work or a worker lease exists', async () => {
    await db.exec('reset role; set role service_role;');
    expect(await scalar<Record<string,unknown>>('select select_calendar_connection($1,$2,$3)',[USER,'chosen','Chosen'])).toMatchObject({calendar_id:'chosen'});
    const lease=await scalar<string>('select acquire_calendar_sync_lock($1)',[USER]);
    await expect(db.query('select select_calendar_connection($1,$2,$3)',[USER,'other','Other'])).rejects.toThrow(/switching/);
    await db.query('select release_calendar_sync_lock($1,$2)',[USER,lease]);
    await asUser(); await save({});
    await db.exec('reset role; set role service_role;');
    // Pending create/update jobs read the selected calendar when executed.
    expect(await scalar<Record<string,unknown>>('select select_calendar_connection($1,$2,$3)',[USER,'other','Other'])).toMatchObject({calendar_id:'other'});
    await db.exec(`insert into google_calendar_event_links(id,user_id,task_id,google_event_id)
      values('${LINK}','${USER}','${TASK}','remote');`);
    await expect(db.query('select select_calendar_connection($1,$2,$3)',[USER,'third','Third'])).rejects.toThrow(/switching/);
    await db.exec('update google_calendar_event_links set deleted_remotely=true;');
    expect(await scalar<Record<string,unknown>>('select select_calendar_connection($1,$2,$3)',[USER,'third','Third'])).toMatchObject({calendar_id:'third'});
    await asUser(); await db.query('select delete_task_atomic($1)',[TASK]);
    await db.exec('reset role; set role service_role;');
    await expect(db.query('select select_calendar_connection($1,$2,$3)',[USER,'other','Other'])).rejects.toThrow(/switching/);
  });

  it('backfills existing tasks only after explicit selection, and retains disconnected changes', async () => {
    await db.exec('reset role; delete from google_calendar_connections;');
    await asUser(); await save({});
    expect(await scalar('select count(*)::int from google_calendar_sync_jobs')).toBe(0);
    await db.exec(`reset role; insert into google_calendar_connections(user_id) values('${USER}'); set role service_role;`);
    expect(await scalar('select calendar_selected from google_calendar_connections')).toBe(false);
    expect(await scalar('select count(*)::int from google_calendar_sync_jobs')).toBe(0);
    await db.query('select select_calendar_connection($1,$2,$3)',[USER,'chosen','Chosen']);
    expect(await scalar('select count(*)::int from google_calendar_sync_jobs')).toBe(1);
    await db.exec("update google_calendar_connections set status='syncing'; update google_calendar_connections set status='connected';");
    expect(await scalar('select count(*)::int from google_calendar_sync_jobs')).toBe(1);
    await db.exec("update google_calendar_connections set status='disconnected';");
    await asUser(); await save({title:'While disconnected'},null,false);
    expect(await scalar('select count(*)::int from google_calendar_sync_jobs')).toBe(2);
    await db.exec("reset role; update google_calendar_connections set status='connected';");
    expect(await scalar('select count(*)::int from google_calendar_sync_jobs')).toBe(3);
  });

  it('applies remote edits transactionally with CAS and suppresses synchronization echo', async () => {
    await save({});
    await db.exec(`reset role; insert into google_calendar_event_links(id,user_id,task_id,google_event_id)
      values('${LINK}','${USER}','${TASK}','remote'); set role service_role;`);
    const revision=await scalar<string>('select updated_at::text from tasks where id=$1',[TASK]);
    const args=[USER,TASK,revision,JSON.stringify({title:'Remote',end_date:'2026-10-14',end_time:'13:30',duration_minutes:90,completed:true}),LINK,'etag','{}','hash',false];
    const jobsBefore=await scalar('select count(*)::int from google_calendar_sync_jobs');
    expect(await scalar('select apply_calendar_remote($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[...args,JSON.stringify({summary:'Remote'})])).toBe(true);
    expect(await scalar('select local_payload from google_calendar_event_links where id=$1',[LINK])).toEqual({summary:'Remote'});
    expect(await scalar('select title from tasks where id=$1',[TASK])).toBe('Remote');
    expect(await scalar('select completed from tasks where id=$1',[TASK])).toBe(true);
    expect(await scalar('select count(*)::int from google_calendar_sync_jobs')).toBe(jobsBefore);
    expect(await scalar('select apply_calendar_remote($1,$2,$3,$4,$5,$6,$7,$8,$9)',args)).toBe(false);
    args[2]=await scalar<string>('select updated_at::text from tasks where id=$1',[TASK]);
    args[8]=true;
    expect(await scalar('select apply_calendar_remote($1,$2,$3,$4,$5,$6,$7,$8,$9)',args)).toBe(true);
    expect(await scalar('select start_date from tasks where id=$1',[TASK])).toBeNull();
    expect(await scalar('select deleted_remotely from google_calendar_event_links where id=$1',[LINK])).toBe(true);
  });

  it('persists recurrence in the task transaction using the actual interval_val column', async () => {
    await save({recurrence:'weekly',recurrence_rule:{frequency:'weekly',interval_val:2,end_type:'never'}});
    expect(await scalar('select interval_val from recurrence_rules where task_id=$1',[TASK])).toBe(2);
    await expect(save({title:'Rollback',recurrence_rule:{frequency:'invalid'}},null,false)).rejects.toThrow();
    expect(await scalar('select title from tasks where id=$1',[TASK])).toBe('Before');
  });

  it('allows account deletion cascades without inserting jobs for the removed owner', async () => {
    await save({}, [{id:SUB,title:'Child'}]);
    await db.exec(`reset role; insert into google_calendar_event_links(id,user_id,task_id,google_event_id)
      values('${LINK}','${USER}','${TASK}','remote');`);
    await db.query('delete from auth.users where id=$1',[USER]);
    expect(await scalar('select count(*)::int from tasks')).toBe(0);
    expect(await scalar('select count(*)::int from google_calendar_event_links')).toBe(0);
    expect(await scalar('select count(*)::int from google_calendar_sync_jobs')).toBe(0);
  });
});
