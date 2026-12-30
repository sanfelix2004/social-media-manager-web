-- Link per il cliente: apre il calendario di una sola azienda, senza account.
--
-- Chi ha il link può leggere, commentare e rispondere ai contenuti da approvare, come il
-- ruolo "client". Non passa dalle policy: risponde solo a queste funzioni, che escono con
-- i soli campi elencati qui. Mai incassi, email, persone o altre aziende.

create table public.client_links (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  token text not null unique,
  created_at timestamptz not null default now()
);
alter table public.client_links enable row level security;
create policy client_links_read on public.client_links for select to authenticated
  using (private.role_in(workspace_id) in ('owner', 'admin'));
revoke all on public.client_links from anon, authenticated;
grant select on public.client_links to authenticated;

-- Scritto dal link e non da un account. Nessuno può impostarlo da fuori.
alter table public.comments add column from_client boolean not null default false;

-- Crea il link; se c'è già lo cambia, e quello vecchio smette di funzionare.
create function private.new_client_link(ws uuid) returns public.client_links
language plpgsql security definer set search_path = '' as $$
declare
  made public.client_links;
begin
  if coalesce(private.role_in(ws), '') not in ('owner', 'admin') then
    raise exception 'Solo titolare e amministratori gestiscono il link del cliente' using errcode = 'P0001';
  end if;
  insert into public.client_links (workspace_id, token)
  values (ws, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
  on conflict (workspace_id) do update set token = excluded.token, created_at = now()
  returning * into made;
  return made;
end $$;

create function private.remove_client_link(ws uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(private.role_in(ws), '') not in ('owner', 'admin') then
    raise exception 'Solo titolare e amministratori gestiscono il link del cliente' using errcode = 'P0001';
  end if;
  delete from public.client_links where workspace_id = ws;
end $$;

create function private.client_calendar(link_token text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'company', json_build_object('id', w.id, 'name', w.name, 'color', w.color, 'logo', w.logo),
    'contents', (select coalesce(json_agg(json_build_object(
      'id', c.id, 'workspace_id', c.workspace_id, 'title', c.title, 'kind', c.kind, 'platforms', c.platforms,
      'status', c.status, 'scheduled_at', c.scheduled_at, 'caption', c.caption, 'link', c.link
    ) order by c.scheduled_at), '[]'::json) from public.contents c where c.workspace_id = w.id),
    'comments', (select coalesce(json_agg(json_build_object(
      'id', m.id, 'workspace_id', m.workspace_id, 'content_id', m.content_id, 'body', m.body,
      'created_at', m.created_at, 'from_client', m.from_client, 'author', p.full_name
    ) order by m.created_at), '[]'::json)
      from public.comments m left join public.profiles p on p.id = m.author_id where m.workspace_id = w.id)
  )
  from public.client_links l join public.workspaces w on w.id = l.workspace_id
  where l.token = link_token
$$;

-- L'azienda del link, se il contenuto è suo e non si sta esagerando con i messaggi.
create function private.check_client_link(link_token text, content uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ws uuid;
begin
  -- "for update": i messaggi dallo stesso link si contano uno alla volta.
  select l.workspace_id into ws from public.client_links l where l.token = link_token for update;
  if ws is null then
    raise exception 'Questo link non è più attivo. Chiedine uno nuovo.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.contents c where c.id = content and c.workspace_id = ws) then
    raise exception 'Contenuto non trovato' using errcode = 'P0001';
  end if;
  if (select count(*) from public.comments m
      where m.workspace_id = ws and m.from_client and m.created_at > now() - interval '1 day') >= 100 then
    raise exception 'Troppi messaggi per oggi. Riprova domani.' using errcode = 'P0001';
  end if;
end $$;

create function private.client_comment(link_token text, content uuid, body text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_client_link(link_token, content);
  insert into public.comments (content_id, body, from_client) values (content, btrim(client_comment.body), true);
end $$;

-- Una sola regola per chi risponde con un account e per chi risponde dal link.
create function private.apply_review(content uuid, approve boolean, note text, by_link boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  item public.contents;
begin
  select * into item from public.contents where id = content for update;
  if item.status <> 'review' then
    raise exception 'Questo contenuto non è più da approvare' using errcode = 'P0001';
  end if;
  if not approve and btrim(coalesce(note, '')) = '' then
    raise exception 'Scrivi cosa va cambiato' using errcode = 'P0001';
  end if;
  if btrim(coalesce(note, '')) <> '' then
    insert into public.comments (content_id, body, from_client) values (content, btrim(note), by_link);
  end if;
  update public.contents set status = case when approve then 'approved' else 'todo' end where id = content;
end $$;

create or replace function private.review_content(content uuid, approve boolean, note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.contents c where c.id = content and private.role_in(c.workspace_id) is not null) then
    raise exception 'Contenuto non trovato' using errcode = 'P0001';
  end if;
  perform private.apply_review(content, approve, note, false);
end $$;

create function private.client_review(link_token text, content uuid, approve boolean, note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_client_link(link_token, content);
  perform private.apply_review(content, approve, note, true);
end $$;

create function public.new_client_link(ws uuid) returns public.client_links
language sql set search_path = '' as $$ select private.new_client_link(ws) $$;
create function public.remove_client_link(ws uuid) returns void
language sql set search_path = '' as $$ select private.remove_client_link(ws) $$;
create function public.client_calendar(link_token text) returns json
language sql stable set search_path = '' as $$ select private.client_calendar(link_token) $$;
create function public.client_comment(link_token text, content uuid, body text) returns void
language sql set search_path = '' as $$ select private.client_comment(link_token, content, body) $$;
create function public.client_review(link_token text, content uuid, approve boolean, note text default '') returns void
language sql set search_path = '' as $$ select private.client_review(link_token, content, approve, note) $$;

revoke execute on function
  private.new_client_link(uuid), private.remove_client_link(uuid), private.client_calendar(text),
  private.check_client_link(text, uuid), private.client_comment(text, uuid, text),
  private.apply_review(uuid, boolean, text, boolean), private.client_review(text, uuid, boolean, text),
  public.new_client_link(uuid), public.remove_client_link(uuid), public.client_calendar(text),
  public.client_comment(text, uuid, text), public.client_review(text, uuid, boolean, text)
  from public, anon, authenticated;
grant execute on function
  private.new_client_link(uuid), private.remove_client_link(uuid),
  public.new_client_link(uuid), public.remove_client_link(uuid)
  to authenticated;
grant execute on function
  private.client_calendar(text), private.client_comment(text, uuid, text), private.client_review(text, uuid, boolean, text),
  public.client_calendar(text), public.client_comment(text, uuid, text), public.client_review(text, uuid, boolean, text)
  to anon, authenticated;
