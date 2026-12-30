-- Schede azienda complete (logo, referente) e incassi.
--
-- Il compenso (fees) è la regola: quanto, ogni quanto, da quando. Le scadenze
-- (incomes) sono righe vere, create da qui fino a un mese avanti: si possono
-- correggere una per una senza toccare le altre. Vede e scrive tutto solo il titolare.

alter table public.workspaces
  add column contact_name text not null default '' check (char_length(contact_name) <= 80),
  add column logo text check (
    logo is null or (char_length(logo) <= 80000 and logo ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$')
  );
grant update (contact_name, logo) on public.workspaces to authenticated;

alter table public.contents drop constraint contents_platforms_check;
alter table public.contents add constraint contents_platforms_check
  check (platforms <@ array['instagram', 'tiktok', 'youtube', 'facebook', 'threads', 'linkedin', 'x']);

create table public.fees (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  amount_cents integer not null check (amount_cents between 1 and 100000000),
  every text not null check (every in ('month', 'quarter', 'year')),
  due_day smallint not null check (due_day between 1 and 31),
  -- Prima scadenza non ancora creata in incomes.
  next_due date not null
);

create table public.incomes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  description text not null default '' check (char_length(description) <= 120),
  amount_cents integer not null check (amount_cents between 1 and 100000000),
  due_on date not null,
  paid_on date,
  -- Scadenza del compenso da cui nasce; vuota per le entrate aggiunte a mano.
  plan_due date,
  created_at timestamptz not null default now(),
  unique (workspace_id, plan_due)
);
create index incomes_due_idx on public.incomes (workspace_id, due_on);

alter table public.fees enable row level security;
alter table public.incomes enable row level security;
create policy fees_read on public.fees for select to authenticated
  using (private.role_in(workspace_id) = 'owner');
create policy incomes_read on public.incomes for select to authenticated
  using (private.role_in(workspace_id) = 'owner');
create policy incomes_insert on public.incomes for insert to authenticated
  with check (private.role_in(workspace_id) = 'owner');
create policy incomes_update on public.incomes for update to authenticated
  using (private.role_in(workspace_id) = 'owner') with check (private.role_in(workspace_id) = 'owner');
create policy incomes_delete on public.incomes for delete to authenticated
  using (private.role_in(workspace_id) = 'owner');

revoke all on public.fees, public.incomes from anon, authenticated;
grant select on public.fees, public.incomes to authenticated;
grant insert (id, workspace_id, description, amount_cents, due_on, paid_on) on public.incomes to authenticated;
grant update (description, amount_cents, due_on, paid_on) on public.incomes to authenticated;
grant delete on public.incomes to authenticated;

-- Il 31 diventa l'ultimo giorno nei mesi corti, e torna 31 in quelli lunghi.
create function private.fee_after(due date, every text, due_day integer) returns date
language sql immutable set search_path = '' as $$
  select least(m + (due_day - 1), (m + interval '1 month' - interval '1 day')::date)
  from (select (date_trunc('month', due::timestamp) + case every
    when 'month' then interval '1 month' when 'quarter' then interval '3 months' else interval '1 year' end)::date as m) x
$$;

create function private.fill_incomes(only_ws uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  fee public.fees;
begin
  for fee in select * from public.fees f
    where (only_ws is null or f.workspace_id = only_ws) and f.next_due <= current_date + 31
    for update
  loop
    while fee.next_due <= current_date + 31 loop
      insert into public.incomes (workspace_id, amount_cents, due_on, plan_due)
      values (fee.workspace_id, fee.amount_cents, fee.next_due, fee.next_due)
      on conflict (workspace_id, plan_due) do nothing;
      fee.next_due := private.fee_after(fee.next_due, fee.every, fee.due_day);
    end loop;
    update public.fees set next_due = fee.next_due where workspace_id = fee.workspace_id;
  end loop;
end $$;

-- cents vuoto: il compenso finisce. Le scadenze passate e quelle già pagate restano sempre.
create function private.set_fee(ws uuid, cents integer, every text, first_due date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(private.role_in(ws), '') <> 'owner' then
    raise exception 'Solo il titolare gestisce i compensi' using errcode = 'P0001';
  end if;
  if cents is not null and (first_due is null or first_due not between current_date - 366 and current_date + 366) then
    raise exception 'Scegli una prima scadenza entro un anno da oggi' using errcode = 'P0001';
  end if;
  delete from public.incomes i
  where i.workspace_id = ws and i.plan_due is not null and i.paid_on is null
    and (i.plan_due > current_date or i.plan_due >= first_due);
  delete from public.fees f where f.workspace_id = ws;
  if cents is null then return; end if;
  insert into public.fees (workspace_id, amount_cents, every, due_day, next_due)
  values (ws, cents, set_fee.every, extract(day from first_due), first_due);
  perform private.fill_incomes(ws);
end $$;

create function public.set_fee(ws uuid, cents integer, every text, first_due date) returns void
language sql set search_path = '' as $$ select private.set_fee(ws, cents, every, first_due) $$;

revoke execute on function
  private.fee_after(date, text, integer), private.fill_incomes(uuid),
  private.set_fee(uuid, integer, text, date), public.set_fee(uuid, integer, text, date)
  from public, anon, authenticated;
grant execute on function
  private.set_fee(uuid, integer, text, date), public.set_fee(uuid, integer, text, date)
  to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.fees, public.incomes;
  end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    perform cron.schedule('regia-incassi', '10 3 * * *', 'select private.fill_incomes()');
  end if;
end $$;
