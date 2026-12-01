-- Run once in the NEW Mini Clara project. No service-role key is required by clients.
create table if not exists public.mini_clara_categories (
 owner_id uuid not null references auth.users(id) on delete cascade,
 id uuid not null, data jsonb not null,
 revision bigint not null default 1, updated_at timestamptz not null default now(),
 primary key(owner_id,id), check(jsonb_typeof(data)='object')
);
create table if not exists public.mini_clara_records (
 owner_id uuid not null references auth.users(id) on delete cascade,
 id uuid not null, data jsonb not null,
 revision bigint not null default 1, updated_at timestamptz not null default now(),
 primary key(owner_id,id), check(jsonb_typeof(data)='object')
);
create table if not exists public.mini_clara_devices (
 owner_id uuid not null references auth.users(id) on delete cascade,
 id uuid not null, data jsonb not null,
 revision bigint not null default 1, updated_at timestamptz not null default now(),
 primary key(owner_id,id), check(jsonb_typeof(data)='object')
);
create index if not exists mini_clara_categories_sync on public.mini_clara_categories(owner_id,updated_at,id);
create index if not exists mini_clara_records_sync on public.mini_clara_records(owner_id,updated_at,id);
create index if not exists mini_clara_devices_sync on public.mini_clara_devices(owner_id,updated_at,id);
alter table public.mini_clara_categories enable row level security;
alter table public.mini_clara_records enable row level security;
alter table public.mini_clara_devices enable row level security;
drop policy if exists own_devices on public.mini_clara_devices;
create policy own_devices on public.mini_clara_devices for all to authenticated
 using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
drop policy if exists own_categories on public.mini_clara_categories;
create policy own_categories on public.mini_clara_categories for all to authenticated
 using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
drop policy if exists own_records on public.mini_clara_records;
create policy own_records on public.mini_clara_records for all to authenticated
 using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
grant select,insert,update on public.mini_clara_categories,public.mini_clara_records to authenticated;
grant select,insert,update on public.mini_clara_devices to authenticated;
revoke all on public.mini_clara_categories,public.mini_clara_records from anon;
revoke all on public.mini_clara_devices from anon;

-- Revision comparison makes concurrent phone/desktop writes fail rather than overwrite.
create or replace function public.mini_clara_write(p_kind text,p_id uuid,p_data jsonb,p_expected bigint default null)
returns bigint language plpgsql security invoker set search_path=public as $$
declare table_name text; new_revision bigint;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_kind not in ('records','categories','devices') then raise exception 'Invalid kind'; end if;
 if jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>65536 or (p_data->>'id') is distinct from p_id::text then raise exception 'Invalid payload'; end if;
 table_name:='mini_clara_'||p_kind;
 if p_expected is null then
  execute format('insert into public.%I(owner_id,id,data) values($1,$2,$3) on conflict do nothing returning revision',table_name)
   into new_revision using auth.uid(),p_id,p_data;
 else
  execute format('update public.%I set data=$3,revision=revision+1,updated_at=clock_timestamp() where owner_id=$1 and id=$2 and revision=$4 returning revision',table_name)
   into new_revision using auth.uid(),p_id,p_data,p_expected;
 end if;
 if new_revision is null then raise exception 'SYNC_CONFLICT'; end if;
 return new_revision;
end $$;
create or replace function public.mini_clara_now() returns timestamptz language sql security invoker set search_path=public as $$ select clock_timestamp() $$;
revoke execute on function public.mini_clara_write(text,uuid,jsonb,bigint),public.mini_clara_now() from public,anon;
grant execute on function public.mini_clara_write(text,uuid,jsonb,bigint),public.mini_clara_now() to authenticated;
