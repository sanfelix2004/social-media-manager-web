-- Il promemoria porta il cliente dritto al suo calendario, se l'azienda ha un link attivo.
-- Cambiano le colonne restituite: la funzione va ricreata, con gli stessi permessi.

drop function public.claim_reminders(text);
drop function private.claim_reminders(text);

create function private.claim_reminders(given text)
returns table (content_id uuid, title text, kind text, platforms text[], scheduled_at timestamptz, workspace text, recipients text[], client_token text)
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
    array(select distinct lower(e) from unnest(array[w.reminder_email, w.client_email]) e where e is not null),
    case when w.client_email is not null then (select l.token from public.client_links l where l.workspace_id = w.id) end;
end $$;

create function public.claim_reminders(given text)
returns table (content_id uuid, title text, kind text, platforms text[], scheduled_at timestamptz, workspace text, recipients text[], client_token text)
language sql set search_path = '' as $$ select * from private.claim_reminders(given) $$;

revoke execute on function private.claim_reminders(text), public.claim_reminders(text) from public, anon, authenticated;
grant execute on function private.claim_reminders(text), public.claim_reminders(text) to service_role;
