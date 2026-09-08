-- Incolla questo file nell'SQL Editor di Supabase (https://supabase.com/dashboard) e premi Run.
-- Poi in Authentication → Providers → Email: spegni "Confirm email".

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique,
  state jsonb not null default '{"companies":[],"videos":[],"inbox":[],"tasks":[],"assets":[],"templates":[],"ideas":[]}'::jsonb,
  created_by uuid references auth.users (id),
  updated_at timestamptz not null default now()
);

create table if not exists public.memberships (
  user_id uuid not null references auth.users (id) on delete cascade,
  org_id uuid not null references public.organizations (id) on delete cascade,
  role text not null default 'member',
  created_at timestamptz not null default now(),
  primary key (user_id, org_id)
);

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.memberships enable row level security;

drop policy if exists "profiles_own" on public.profiles;
create policy "profiles_own" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "memberships_own_select" on public.memberships;
create policy "memberships_own_select" on public.memberships
  for select using (auth.uid() = user_id);

drop policy if exists "memberships_own_insert" on public.memberships;
create policy "memberships_own_insert" on public.memberships
  for insert with check (auth.uid() = user_id);

drop policy if exists "orgs_member_select" on public.organizations;
create policy "orgs_member_select" on public.organizations
  for select using (
    exists (
      select 1 from public.memberships m
      where m.org_id = organizations.id and m.user_id = auth.uid()
    )
  );

drop policy if exists "orgs_member_update" on public.organizations;
create policy "orgs_member_update" on public.organizations
  for update using (
    exists (
      select 1 from public.memberships m
      where m.org_id = organizations.id and m.user_id = auth.uid()
    )
  );

drop policy if exists "orgs_create" on public.organizations;
create policy "orgs_create" on public.organizations
  for insert with check (auth.uid() = created_by);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', '')
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(excluded.full_name, public.profiles.full_name);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.create_organization(org_name text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  oid uuid;
  code text;
begin
  if auth.uid() is null then
    raise exception 'Non autenticato';
  end if;
  code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.organizations (name, invite_code, created_by)
  values (trim(org_name), code, auth.uid())
  returning id into oid;
  insert into public.memberships (user_id, org_id, role)
  values (auth.uid(), oid, 'owner');
  return json_build_object('id', oid, 'name', trim(org_name), 'invite_code', code);
end;
$$;

create or replace function public.join_organization(code text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.organizations%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Non autenticato';
  end if;
  select * into rec
  from public.organizations
  where invite_code = upper(trim(code));
  if rec.id is null then
    raise exception 'Codice organizzazione non valido';
  end if;
  insert into public.memberships (user_id, org_id, role)
  values (auth.uid(), rec.id, 'member')
  on conflict do nothing;
  return json_build_object('id', rec.id, 'name', rec.name, 'invite_code', rec.invite_code);
end;
$$;

grant execute on function public.create_organization(text) to authenticated;
grant execute on function public.join_organization(text) to authenticated;

grant select, insert, update on public.organizations to authenticated;
grant select, insert on public.memberships to authenticated;
grant select, insert, update on public.profiles to authenticated;
