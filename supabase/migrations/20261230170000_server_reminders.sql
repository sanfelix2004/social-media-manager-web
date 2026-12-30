-- Promemoria inviati dal server, anche con Regia chiusa.
--
-- Ogni 5 minuti pg_cron chiama private.ring_reminders(): se qualcosa esce entro
-- due ore, sveglia la Edge Function "promemoria", che prenota e spedisce.
-- Le registrazioni sono aperte a tutti, la casella che spedisce no: partono email
-- solo per le aziende con un titolare elencato in private.mail_senders.

alter table public.workspaces add column client_email text
  check (client_email is null or client_email ~ '^[^@\s/?#]+@[^@\s/?#]+\.[^@\s/?#]+$');
grant update (client_email) on public.workspaces to authenticated;

create table private.mail_senders (
  user_id uuid primary key references public.profiles (id) on delete cascade
);
create table private.reminder_config (
  only_row boolean primary key default true check (only_row),
  function_url text,
  token text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
insert into private.reminder_config default values;
alter table private.mail_senders enable row level security;
alter table private.reminder_config enable row level security;
revoke all on private.mail_senders, private.reminder_config from public, anon, authenticated;

create index contents_reminder_idx on public.contents (scheduled_at)
  where reminder_sent_at is null and status <> 'done';

create function private.can_send_mail(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    join private.mail_senders s on s.user_id = m.user_id
    where m.workspace_id = ws and m.role = 'owner'
  )
$$;

create function private.due_reminders() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select c.id from public.contents c
  join public.workspaces w on w.id = c.workspace_id
  where c.reminder_sent_at is null and c.status <> 'done'
    and c.scheduled_at > now() and c.scheduled_at <= now() + interval '2 hours'
    and coalesce(w.reminder_email, w.client_email) is not null
    and private.can_send_mail(w.id)
$$;

create function private.check_reminder_token(given text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.reminder_config c where c.token = given) then
    raise exception 'Non autorizzato' using errcode = '42501';
  end if;
end $$;

-- Prenota prima di spedire: due giri sovrapposti non mandano la stessa email.
create function private.claim_reminders(given text)
returns table (content_id uuid, title text, kind text, platforms text[], scheduled_at timestamptz, workspace text, recipients text[])
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.check_reminder_token(given);
  return query
  with due as (
    select c.id from public.contents c
    where c.id in (select private.due_reminders())
    order by c.scheduled_at limit 20
    for update skip locked
  )
  update public.contents c set reminder_sent_at = now()
  from due, public.workspaces w
  where c.id = due.id and c.reminder_sent_at is null and w.id = c.workspace_id
  returning c.id, c.title, c.kind, c.platforms, c.scheduled_at, w.name,
    array(select distinct lower(e) from unnest(array[w.reminder_email, w.client_email]) e where e is not null);
end $$;

-- Invio non riuscito: si riprova al giro dopo.
create function private.release_reminder(given text, content uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_reminder_token(given);
  update public.contents set reminder_sent_at = null where id = content;
end $$;

create function private.reminders_active(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.role_in(ws) is not null and private.can_send_mail(ws)
$$;

-- La prova arriva solo a chi gestisce l'azienda, mai al cliente.
create function private.reminder_test_target(ws uuid) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  found_ws public.workspaces;
begin
  if coalesce(private.role_in(ws), '') not in ('owner', 'admin') then
    raise exception 'Solo titolare e amministratori possono mandare una prova' using errcode = 'P0001';
  end if;
  if not private.can_send_mail(ws) then
    raise exception 'I promemoria via email non sono attivi per questa azienda' using errcode = 'P0001';
  end if;
  select * into found_ws from public.workspaces where id = ws;
  if found_ws.reminder_email is null then
    raise exception 'Scrivi e salva prima la tua email' using errcode = 'P0001';
  end if;
  return json_build_object('workspace', found_ws.name, 'email', found_ws.reminder_email);
end $$;

create function private.ring_reminders() returns void
language plpgsql security definer set search_path = '' as $$
declare
  config private.reminder_config;
begin
  select * into config from private.reminder_config;
  if config.function_url is null or not exists (select 1 from private.due_reminders()) then return; end if;
  perform net.http_post(
    url := config.function_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-regia-token', config.token),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
end $$;

create function public.claim_reminders(given text)
returns table (content_id uuid, title text, kind text, platforms text[], scheduled_at timestamptz, workspace text, recipients text[])
language sql set search_path = '' as $$ select * from private.claim_reminders(given) $$;
create function public.release_reminder(given text, content uuid) returns void
language sql set search_path = '' as $$ select private.release_reminder(given, content) $$;
create function public.reminders_active(ws uuid) returns boolean
language sql stable set search_path = '' as $$ select private.reminders_active(ws) $$;
create function public.reminder_test_target(ws uuid) returns json
language sql stable set search_path = '' as $$ select private.reminder_test_target(ws) $$;

revoke execute on function
  private.can_send_mail(uuid), private.due_reminders(), private.check_reminder_token(text),
  private.claim_reminders(text), private.release_reminder(text, uuid), private.reminders_active(uuid),
  private.reminder_test_target(uuid), private.ring_reminders(),
  public.claim_reminders(text), public.release_reminder(text, uuid),
  public.reminders_active(uuid), public.reminder_test_target(uuid)
  from public, anon, authenticated;

grant usage on schema private to service_role;
grant execute on function
  private.claim_reminders(text), private.release_reminder(text, uuid),
  public.claim_reminders(text), public.release_reminder(text, uuid)
  to service_role;
grant execute on function
  private.reminders_active(uuid), private.reminder_test_target(uuid),
  public.reminders_active(uuid), public.reminder_test_target(uuid)
  to authenticated;

-- Solo dove l'orologio esiste: i test girano su un Postgres senza pg_cron.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule('regia-promemoria', '*/5 * * * *', 'select private.ring_reminders()');
  end if;
end $$;
