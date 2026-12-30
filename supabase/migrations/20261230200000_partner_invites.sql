-- Invito per un socio: un solo link lo fa Titolare di tutte le aziende di chi lo invita.
--
-- Tabella separata da invites, che leggono anche gli amministratori: con un link da
-- socio in mano un amministratore potrebbe farsi titolare da solo.

create table public.partner_invites (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  label text not null default '' check (char_length(label) <= 120),
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by uuid references public.profiles (id) on delete set null,
  accepted_at timestamptz,
  revoked_at timestamptz
);
create index partner_invites_created_by_idx on public.partner_invites (created_by);
create index partner_invites_accepted_by_idx on public.partner_invites (accepted_by);

alter table public.partner_invites enable row level security;
create policy partner_invites_read on public.partner_invites for select to authenticated
  using (created_by = (select auth.uid()));
revoke all on public.partner_invites from anon, authenticated;
grant select on public.partner_invites to authenticated;

create function private.create_partner_invite(invite_label text) returns public.partner_invites
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  made public.partner_invites;
begin
  if not exists (select 1 from public.members m where m.user_id = me and m.role = 'owner') then
    raise exception 'Solo chi è titolare può invitare un socio' using errcode = 'P0001';
  end if;
  if (select count(*) from public.partner_invites i
      where i.created_by = me and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()) >= 10 then
    raise exception 'Hai già 10 inviti in attesa: annullane qualcuno' using errcode = 'P0001';
  end if;
  insert into public.partner_invites (token, label, created_by)
  values (replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), btrim(coalesce(invite_label, '')), me)
  returning * into made;
  return made;
end $$;

create function private.revoke_partner_invite(invite_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.partner_invites set revoked_at = now()
  where id = invite_id and created_by = auth.uid() and accepted_at is null;
  if not found then
    raise exception 'Non puoi annullare questo invito' using errcode = 'P0001';
  end if;
end $$;

create or replace function private.preview_invite(invite_token text) returns json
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
  union all
  select json_build_object(
    'workspace_id', null,
    'workspace', '',
    'color', '',
    'role', 'owner',
    'invited_by', coalesce(p.full_name, ''),
    'state', s.state,
    -- I nomi servono solo a chi può ancora accettare.
    'companies', case when s.state = 'open' then (
      select coalesce(json_agg(json_build_object('name', w.name, 'color', w.color) order by w.created_at), '[]'::json)
      from public.members m join public.workspaces w on w.id = m.workspace_id
      where m.user_id = i.created_by and m.role = 'owner'
    ) else '[]'::json end
  )
  from public.partner_invites i
  join public.profiles p on p.id = i.created_by
  cross join lateral (select case
    when i.accepted_at is not null then 'accepted'
    when i.revoked_at is not null then 'revoked'
    when i.expires_at <= now() then 'expired'
    else 'open' end as state) s
  where i.token = invite_token
$$;

create function private.accept_partner_invite(invite_token text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  found_invite public.partner_invites;
begin
  if me is null then raise exception 'Devi prima accedere' using errcode = 'P0001'; end if;
  select * into found_invite from public.partner_invites where token = invite_token for update;
  if found_invite.id is null then
    raise exception 'Invito non valido' using errcode = 'P0001';
  end if;
  if found_invite.created_by = me then
    raise exception 'Questo link è per il tuo socio: mandalo a lui' using errcode = 'P0001';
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
  -- Conta di che cosa è titolare adesso chi invita, non quando ha creato il link.
  insert into public.members (workspace_id, user_id, role)
  select m.workspace_id, me, 'owner' from public.members m
  where m.user_id = found_invite.created_by and m.role = 'owner'
  on conflict (workspace_id, user_id) do update set role = 'owner';
  if not found then
    raise exception 'Chi ti ha invitato non è più titolare di nessuna azienda' using errcode = 'P0001';
  end if;
  update public.partner_invites set accepted_by = me, accepted_at = now() where id = found_invite.id;
end $$;

create function public.create_partner_invite(invite_label text default '') returns public.partner_invites
language sql set search_path = '' as $$ select private.create_partner_invite(invite_label) $$;
create function public.revoke_partner_invite(invite_id uuid) returns void
language sql set search_path = '' as $$ select private.revoke_partner_invite(invite_id) $$;
create function public.accept_partner_invite(invite_token text) returns void
language sql set search_path = '' as $$ select private.accept_partner_invite(invite_token) $$;

revoke execute on function
  private.create_partner_invite(text), private.revoke_partner_invite(uuid), private.accept_partner_invite(text),
  public.create_partner_invite(text), public.revoke_partner_invite(uuid), public.accept_partner_invite(text)
  from public, anon, authenticated;
grant execute on function
  private.create_partner_invite(text), private.revoke_partner_invite(uuid), private.accept_partner_invite(text),
  public.create_partner_invite(text), public.revoke_partner_invite(uuid), public.accept_partner_invite(text)
  to authenticated;
