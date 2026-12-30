-- Regia: aziende condivise, ruoli, inviti, contenuti, commenti.
--
-- Ruoli dentro un'azienda:
--   owner   Titolare        tutto, compreso eliminare l'azienda
--   admin   Amministratore  contenuti, persone, impostazioni
--   editor  Collaboratore   crea e modifica i contenuti
--   client  Cliente         guarda, commenta, approva
--
-- Regole di scrittura: le tabelle sono protette da RLS; tutto ciò che tocca
-- persone e inviti passa da funzioni che controllano il ruolo di chi chiama.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

-- ───────────────────────── Tabelle ─────────────────────────

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null default '' check (char_length(full_name) <= 80),
  created_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  color text not null default '#2f5bff' check (color ~ '^#[0-9a-fA-F]{6}$'),
  reminder_email text check (reminder_email is null or reminder_email ~ '^[^@\s/?#]+@[^@\s/?#]+\.[^@\s/?#]+$'),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'editor', 'client')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index members_user_idx on public.members (user_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  token text not null unique,
  role text not null check (role in ('admin', 'editor', 'client')),
  label text not null default '' check (char_length(label) <= 120),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by uuid references public.profiles (id) on delete set null,
  accepted_at timestamptz,
  revoked_at timestamptz
);
create index invites_workspace_idx on public.invites (workspace_id);
create index invites_created_by_idx on public.invites (created_by);
create index invites_accepted_by_idx on public.invites (accepted_by);

create table public.contents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  kind text not null default 'video' check (kind in ('video', 'post', 'story')),
  platforms text[] not null default '{}'
    check (platforms <@ array['instagram', 'tiktok', 'youtube', 'facebook', 'linkedin', 'x']),
  status text not null default 'todo' check (status in ('todo', 'review', 'approved', 'done')),
  scheduled_at timestamptz not null,
  caption text not null default '' check (char_length(caption) <= 5000),
  link text not null default '' check (link = '' or (link ~* '^https?://' and char_length(link) <= 2000)),
  assignee_id uuid references public.profiles (id) on delete set null,
  reminder_sent_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index contents_calendar_idx on public.contents (workspace_id, scheduled_at);
create index contents_assignee_idx on public.contents (assignee_id);
create index contents_created_by_idx on public.contents (created_by);
create index contents_updated_by_idx on public.contents (updated_by);
create index workspaces_created_by_idx on public.workspaces (created_by);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.contents (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index comments_content_idx on public.comments (content_id, created_at);
create index comments_workspace_idx on public.comments (workspace_id);
create index comments_author_idx on public.comments (author_id);

-- ───────────────────────── Chi sono io qui? ─────────────────────────
-- security definer perché leggono "members" dall'interno delle policy di
-- "members" stessa: senza, la policy richiamerebbe sé stessa all'infinito.

create function private.role_in(ws uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.role from public.members m
  where m.workspace_id = ws and m.user_id = (select auth.uid())
$$;

create function private.shares_workspace(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members mine
    join public.members theirs on theirs.workspace_id = mine.workspace_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = other
  )
$$;

create function private.is_member(ws uuid, who uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.workspace_id = ws and m.user_id = who)
$$;

-- ───────────────────────── RLS ─────────────────────────

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.contents enable row level security;
alter table public.comments enable row level security;

create policy profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_workspace(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy workspaces_read on public.workspaces for select to authenticated
  using (private.role_in(id) is not null);
create policy workspaces_update on public.workspaces for update to authenticated
  using (private.role_in(id) in ('owner', 'admin'))
  with check (private.role_in(id) in ('owner', 'admin'));
create policy workspaces_delete on public.workspaces for delete to authenticated
  using (private.role_in(id) = 'owner');

create policy members_read on public.members for select to authenticated
  using (private.role_in(workspace_id) is not null);

create policy invites_read on public.invites for select to authenticated
  using (private.role_in(workspace_id) in ('owner', 'admin'));

create policy contents_read on public.contents for select to authenticated
  using (private.role_in(workspace_id) is not null);
create policy contents_insert on public.contents for insert to authenticated
  with check (private.role_in(workspace_id) in ('owner', 'admin', 'editor'));
create policy contents_update on public.contents for update to authenticated
  using (private.role_in(workspace_id) in ('owner', 'admin', 'editor'))
  with check (private.role_in(workspace_id) in ('owner', 'admin', 'editor'));
create policy contents_delete on public.contents for delete to authenticated
  using (private.role_in(workspace_id) in ('owner', 'admin', 'editor'));

create policy comments_read on public.comments for select to authenticated
  using (private.role_in(workspace_id) is not null);
create policy comments_insert on public.comments for insert to authenticated
  with check (author_id = (select auth.uid()) and private.role_in(workspace_id) is not null);
create policy comments_delete on public.comments for delete to authenticated
  using (author_id = (select auth.uid()) or private.role_in(workspace_id) in ('owner', 'admin'));

-- Permessi minimi: niente per chi non ha fatto l'accesso, e solo le colonne utili.
revoke all on public.profiles, public.workspaces, public.members, public.invites,
  public.contents, public.comments from anon, authenticated;
grant select on public.profiles, public.workspaces, public.members, public.invites,
  public.contents, public.comments to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant update (name, color, reminder_email) on public.workspaces to authenticated;
grant delete on public.workspaces, public.contents, public.comments to authenticated;
grant insert (id, workspace_id, title, kind, platforms, status, scheduled_at, caption, link, assignee_id)
  on public.contents to authenticated;
grant update (title, kind, platforms, status, scheduled_at, caption, link, assignee_id, reminder_sent_at)
  on public.contents to authenticated;
grant insert (id, content_id, body) on public.comments to authenticated;

-- ───────────────────────── Trigger ─────────────────────────

create function private.on_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, ''), '@', 1)), 80)
  )
  on conflict (id) do nothing;
  return new;
end $$;
create trigger regia_new_user after insert on auth.users
  for each row execute function private.on_new_user();

create function private.on_email_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end $$;
create trigger regia_email_change after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.on_email_change();

create function private.stamp_content() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
  elsif new.scheduled_at is distinct from old.scheduled_at then
    -- Data spostata: il promemoria va rimandato.
    new.reminder_sent_at := null;
  end if;
  if new.assignee_id is not null
    and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id)
    and not private.is_member(new.workspace_id, new.assignee_id) then
    raise exception 'La persona assegnata non fa parte dell''azienda' using errcode = 'P0001';
  end if;
  -- Segnare il promemoria come inviato non è una modifica di qualcuno.
  if tg_op = 'UPDATE' and new.reminder_sent_at is distinct from old.reminder_sent_at
    and new.scheduled_at = old.scheduled_at then
    return new;
  end if;
  new.updated_at := now();
  -- auth.uid() è vuoto quando la modifica arriva da una cancellazione a cascata.
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end $$;
create trigger stamp_content before insert or update on public.contents
  for each row execute function private.stamp_content();

create function private.stamp_comment() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.author_id := auth.uid();
  new.created_at := now();
  -- Letto con i permessi di chi scrive: contenuto non visibile → azienda nulla → rifiutato.
  select c.workspace_id into new.workspace_id from public.contents c where c.id = new.content_id;
  if new.workspace_id is null then
    raise exception 'Contenuto non trovato' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger stamp_comment before insert on public.comments
  for each row execute function private.stamp_comment();

-- ───────────────────────── Operazioni ─────────────────────────
-- La logica privilegiata sta in "private" (non esposta dalla API); in "public"
-- ci sono solo involucri senza privilegi.

create function private.create_workspace(ws_name text, ws_color text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  ws uuid;
begin
  if me is null then raise exception 'Devi prima accedere' using errcode = 'P0001'; end if;
  insert into public.workspaces (name, color, created_by, reminder_email)
  select btrim(ws_name), ws_color, me, nullif(p.email, '') from public.profiles p where p.id = me
  returning id into ws;
  if ws is null then raise exception 'Profilo non trovato' using errcode = 'P0001'; end if;
  insert into public.members (workspace_id, user_id, role) values (ws, me, 'owner');
  return ws;
end $$;

create function private.create_invite(ws uuid, invite_role text, invite_label text) returns public.invites
language plpgsql security definer set search_path = '' as $$
declare
  mine text := private.role_in(ws);
  made public.invites;
begin
  if mine is null or mine not in ('owner', 'admin') then
    raise exception 'Solo titolare e amministratori possono invitare' using errcode = 'P0001';
  end if;
  if invite_role = 'admin' and mine <> 'owner' then
    raise exception 'Solo il titolare può invitare amministratori' using errcode = 'P0001';
  end if;
  if (select count(*) from public.invites i
      where i.workspace_id = ws and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()) >= 50 then
    raise exception 'Hai già 50 inviti in attesa: annullane qualcuno' using errcode = 'P0001';
  end if;
  insert into public.invites (workspace_id, token, role, label, created_by)
  values (
    ws,
    -- 244 bit casuali: non indovinabile.
    replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
    invite_role, btrim(coalesce(invite_label, '')), auth.uid()
  )
  returning * into made;
  return made;
end $$;

create function private.revoke_invite(invite_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  mine text;
  target public.invites;
begin
  select * into target from public.invites where id = invite_id for update;
  mine := private.role_in(target.workspace_id);
  if mine is null or mine not in ('owner', 'admin') then
    raise exception 'Non puoi annullare questo invito' using errcode = 'P0001';
  end if;
  if target.accepted_at is not null then
    raise exception 'Invito già accettato' using errcode = 'P0001';
  end if;
  update public.invites set revoked_at = now() where id = invite_id;
end $$;

-- Visibile anche senza accesso, ma solo a chi possiede il link.
create function private.preview_invite(invite_token text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'workspace_id', case when private.role_in(w.id) is not null then w.id end,
    'workspace', w.name,
    'color', w.color,
    'role', i.role,
    'invited_by', coalesce(p.full_name, ''),
    'state', case
      when i.accepted_at is not null then 'accepted'
      when i.revoked_at is not null then 'revoked'
      when i.expires_at <= now() then 'expired'
      else 'open' end
  )
  from public.invites i
  join public.workspaces w on w.id = i.workspace_id
  left join public.profiles p on p.id = i.created_by
  where i.token = invite_token
$$;

create function private.accept_invite(invite_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  found_invite public.invites;
begin
  if me is null then raise exception 'Devi prima accedere' using errcode = 'P0001'; end if;
  -- "for update": due persone con lo stesso link non possono entrare insieme.
  select * into found_invite from public.invites where token = invite_token for update;
  if found_invite.id is null then
    raise exception 'Invito non valido' using errcode = 'P0001';
  end if;
  -- Chi è già dentro non consuma l'invito e non cambia ruolo.
  if private.is_member(found_invite.workspace_id, me) then
    return found_invite.workspace_id;
  end if;
  if found_invite.accepted_at is not null then
    raise exception 'Questo invito è già stato usato' using errcode = 'P0001';
  end if;
  if found_invite.revoked_at is not null then
    raise exception 'Questo invito è stato annullato' using errcode = 'P0001';
  end if;
  if found_invite.expires_at <= now() then
    raise exception 'Questo invito è scaduto' using errcode = 'P0001';
  end if;
  insert into public.members (workspace_id, user_id, role)
  values (found_invite.workspace_id, me, found_invite.role);
  update public.invites set accepted_by = me, accepted_at = now() where id = found_invite.id;
  return found_invite.workspace_id;
end $$;

create function private.set_member_role(ws uuid, member uuid, new_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  mine text;
  theirs text;
begin
  -- Blocca l'azienda: due titolari non possono declassarsi a vicenda nello stesso istante.
  perform 1 from public.workspaces where id = ws for update;
  mine := private.role_in(ws);
  select role into theirs from public.members where workspace_id = ws and user_id = member;
  if mine is null or mine not in ('owner', 'admin') then
    raise exception 'Non puoi cambiare i ruoli' using errcode = 'P0001';
  end if;
  if theirs is null then raise exception 'Persona non trovata' using errcode = 'P0001'; end if;
  if mine = 'admin' and (theirs in ('owner', 'admin') or new_role in ('owner', 'admin')) then
    raise exception 'Solo il titolare può gestire titolari e amministratori' using errcode = 'P0001';
  end if;
  if theirs = 'owner' and new_role <> 'owner'
    and (select count(*) from public.members where workspace_id = ws and role = 'owner') = 1 then
    raise exception 'Serve almeno un titolare: nominane prima un altro' using errcode = 'P0001';
  end if;
  update public.members set role = new_role where workspace_id = ws and user_id = member;
end $$;

create function private.remove_member(ws uuid, member uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  mine text;
  theirs text;
begin
  perform 1 from public.workspaces where id = ws for update;
  mine := private.role_in(ws);
  select role into theirs from public.members where workspace_id = ws and user_id = member;
  if mine is null or theirs is null then
    raise exception 'Persona non trovata' using errcode = 'P0001';
  end if;
  if member <> me and not (mine = 'owner' or (mine = 'admin' and theirs in ('editor', 'client'))) then
    raise exception 'Non puoi rimuovere questa persona' using errcode = 'P0001';
  end if;
  if theirs = 'owner'
    and (select count(*) from public.members where workspace_id = ws and role = 'owner') = 1 then
    raise exception 'Serve almeno un titolare: nominane prima un altro' using errcode = 'P0001';
  end if;
  update public.contents set assignee_id = null where workspace_id = ws and assignee_id = member;
  delete from public.members where workspace_id = ws and user_id = member;
end $$;

-- Il cliente non può modificare i contenuti: può solo rispondere a "Da approvare".
create function private.review_content(content uuid, approve boolean, note text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  item public.contents;
begin
  select * into item from public.contents where id = content for update;
  if item.id is null or private.role_in(item.workspace_id) is null then
    raise exception 'Contenuto non trovato' using errcode = 'P0001';
  end if;
  if item.status <> 'review' then
    raise exception 'Questo contenuto non è più da approvare' using errcode = 'P0001';
  end if;
  if not approve and btrim(coalesce(note, '')) = '' then
    raise exception 'Scrivi cosa va cambiato' using errcode = 'P0001';
  end if;
  if btrim(coalesce(note, '')) <> '' then
    insert into public.comments (content_id, body) values (content, btrim(note));
  end if;
  update public.contents set status = case when approve then 'approved' else 'todo' end where id = content;
end $$;

-- Involucri pubblici, senza privilegi propri.
create function public.create_workspace(ws_name text, ws_color text) returns uuid
language sql set search_path = '' as $$ select private.create_workspace(ws_name, ws_color) $$;
create function public.create_invite(ws uuid, invite_role text, invite_label text default '') returns public.invites
language sql set search_path = '' as $$ select private.create_invite(ws, invite_role, invite_label) $$;
create function public.revoke_invite(invite_id uuid) returns void
language sql set search_path = '' as $$ select private.revoke_invite(invite_id) $$;
create function public.preview_invite(invite_token text) returns json
language sql stable set search_path = '' as $$ select private.preview_invite(invite_token) $$;
create function public.accept_invite(invite_token text) returns uuid
language sql set search_path = '' as $$ select private.accept_invite(invite_token) $$;
create function public.set_member_role(ws uuid, member uuid, new_role text) returns void
language sql set search_path = '' as $$ select private.set_member_role(ws, member, new_role) $$;
create function public.remove_member(ws uuid, member uuid) returns void
language sql set search_path = '' as $$ select private.remove_member(ws, member) $$;
create function public.review_content(content uuid, approve boolean, note text default '') returns void
language sql set search_path = '' as $$ select private.review_content(content, approve, note) $$;

-- Postgres concede EXECUTE a tutti per default: si toglie e si ridà solo il necessario.
revoke execute on all functions in schema private from public;
revoke execute on function
  public.create_workspace(text, text), public.create_invite(uuid, text, text), public.revoke_invite(uuid),
  public.preview_invite(text), public.accept_invite(text), public.set_member_role(uuid, uuid, text),
  public.remove_member(uuid, uuid), public.review_content(uuid, boolean, text)
  from public, anon;

grant execute on function
  private.role_in(uuid), private.shares_workspace(uuid), private.is_member(uuid, uuid),
  private.create_workspace(text, text), private.create_invite(uuid, text, text), private.revoke_invite(uuid),
  private.preview_invite(text), private.accept_invite(text), private.set_member_role(uuid, uuid, text),
  private.remove_member(uuid, uuid), private.review_content(uuid, boolean, text),
  public.create_workspace(text, text), public.create_invite(uuid, text, text), public.revoke_invite(uuid),
  public.preview_invite(text), public.accept_invite(text), public.set_member_role(uuid, uuid, text),
  public.remove_member(uuid, uuid), public.review_content(uuid, boolean, text)
  to authenticated;
grant execute on function private.preview_invite(text), private.role_in(uuid), public.preview_invite(text) to anon;

-- ───────────────────────── Tempo reale ─────────────────────────

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.contents, public.comments, public.members;
  end if;
end $$;
