-- Additive mobile notification support. Existing journal tables are untouched.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create schema if not exists clara_private;
revoke all on schema clara_private from public,anon,authenticated;
create table clara_private.push_config(id boolean primary key default true check(id), public_key text not null, private_key text not null);
create table clara_private.dispatch_tokens(token uuid primary key, expires_at timestamptz not null);
alter table clara_private.push_config enable row level security;
alter table clara_private.dispatch_tokens enable row level security;
revoke all on all tables in schema clara_private from public,anon,authenticated;
grant usage on schema clara_private to service_role;
grant all on all tables in schema clara_private to service_role;
create table public.mini_clara_push_subscriptions(
 owner_id uuid not null references auth.users(id) on delete cascade,
 device_id uuid not null, subscription jsonb not null check(jsonb_typeof(subscription)='object' and octet_length(subscription::text)<8192),
 updated_at timestamptz not null default now(),last_test_at timestamptz not null default '1970-01-01',primary key(owner_id,device_id)
);
create table public.mini_clara_reminders(
 owner_id uuid not null references auth.users(id) on delete cascade,device_id uuid not null,task_id uuid,
 version bigint not null,activity_at timestamptz,finish_at timestamptz,updated_at timestamptz not null default now(),
 primary key(owner_id,device_id)
);
alter table public.mini_clara_push_subscriptions enable row level security;
alter table public.mini_clara_reminders enable row level security;
create policy own_push on public.mini_clara_push_subscriptions for all to authenticated using((select auth.uid())=owner_id) with check((select auth.uid())=owner_id);
create policy own_reminders on public.mini_clara_reminders for all to authenticated using((select auth.uid())=owner_id) with check((select auth.uid())=owner_id);
grant select,insert,update,delete on public.mini_clara_push_subscriptions to authenticated;
grant select,insert,update on public.mini_clara_reminders to authenticated;
revoke all on public.mini_clara_push_subscriptions,public.mini_clara_reminders from anon;
create index clara_activity_due on public.mini_clara_reminders(activity_at) where activity_at is not null;
create index clara_finish_due on public.mini_clara_reminders(finish_at) where finish_at is not null;
create or replace function public.mini_clara_schedule_reminder(p_device uuid,p_task uuid,p_version bigint,p_activity timestamptz,p_finish timestamptz)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Authentication required';end if;
 if p_activity>now()+interval '25 hours' or p_finish>now()+interval '25 hours' then raise exception 'Deadline too far';end if;
 insert into public.mini_clara_reminders(owner_id,device_id,task_id,version,activity_at,finish_at)
 values(auth.uid(),p_device,p_task,p_version,p_activity,p_finish)
 on conflict(owner_id,device_id) do update set task_id=excluded.task_id,version=excluded.version,activity_at=excluded.activity_at,finish_at=excluded.finish_at,updated_at=now()
 where excluded.version>public.mini_clara_reminders.version;
end $$;
revoke all on function public.mini_clara_schedule_reminder(uuid,uuid,bigint,timestamptz,timestamptz) from public,anon;
grant execute on function public.mini_clara_schedule_reminder(uuid,uuid,bigint,timestamptz,timestamptz) to authenticated;
-- Service-only functions: never expose push private keys or dispatch credentials to clients.
create or replace function public.mini_clara_push_config(p_public text default null,p_private text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if p_public is not null and p_private is not null then
 insert into clara_private.push_config(id,public_key,private_key) values(true,p_public,p_private) on conflict(id) do nothing;end if;
 select jsonb_build_object('publicKey',public_key,'privateKey',private_key) into result from clara_private.push_config where id=true;return result;
end $$;
create or replace function public.mini_clara_claim_notifications(p_token uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare allowed uuid;result jsonb;
begin
 delete from clara_private.dispatch_tokens where token=p_token and expires_at>now() returning token into allowed;
 if allowed is null then raise exception 'Invalid dispatch token';end if;
 with due as (
 select owner_id,device_id,task_id,version,activity_at,finish_at from public.mini_clara_reminders
 where (activity_at<=now() or finish_at<=now()) for update skip locked
 ), claimed as (
 update public.mini_clara_reminders r set activity_at=case when r.activity_at<=now() then null else r.activity_at end,finish_at=case when r.finish_at<=now() then null else r.finish_at end
 from due d where r.owner_id=d.owner_id and r.device_id=d.device_id
 returning d.*
 ) select coalesce(jsonb_agg(jsonb_build_object('owner',c.owner_id,'device',c.device_id,'task',c.task_id,'version',c.version,'activity',c.activity_at<=now(),'finish',c.finish_at<=now(),'due',least(c.activity_at,c.finish_at),'subscription',s.subscription)), '[]'::jsonb) into result
 from claimed c join public.mini_clara_push_subscriptions s on s.owner_id=c.owner_id and s.device_id=c.device_id
 where least(c.activity_at,c.finish_at)>now()-interval '10 minutes';
 return result;
end $$;
revoke all on function public.mini_clara_push_config(text,text),public.mini_clara_claim_notifications(uuid) from public,anon,authenticated;
grant execute on function public.mini_clara_push_config(text,text),public.mini_clara_claim_notifications(uuid) to service_role;
create or replace function clara_private.dispatch_due() returns void language plpgsql security definer set search_path='' as $$
declare ticket uuid;
begin
 delete from cron.job_run_details where jobid in(select jobid from cron.job where jobname='mini-clara-mobile-reminders') and end_time<now()-interval '7 days';
 delete from clara_private.dispatch_tokens where expires_at<now();
 if exists(select 1 from public.mini_clara_reminders r join public.mini_clara_push_subscriptions s using(owner_id,device_id) where r.activity_at<=now() or r.finish_at<=now()) then
 ticket:=gen_random_uuid();insert into clara_private.dispatch_tokens values(ticket,now()+interval '2 minutes');
 perform net.http_post(url:='https://dpiawcxcwfordthoqsgr.supabase.co/functions/v1/clara-reminders',headers:='{"Content-Type":"application/json"}'::jsonb,body:=jsonb_build_object('action','dispatch','ticket',ticket),timeout_milliseconds:=20000);
 end if;
end $$;
revoke all on function clara_private.dispatch_due() from public,anon,authenticated;
select cron.schedule('mini-clara-mobile-reminders','* * * * *','select clara_private.dispatch_due();');

-- Restrict direct SQL visibility of ephemeral dispatch tickets in pg_net queues.
revoke all on all tables in schema net from anon,authenticated;
revoke all on all sequences in schema net from anon,authenticated;
