// Postgres in WebAssembly con lo stretto necessario di Supabase (ruoli, auth.users, auth.uid()).
// Serve ai test dei permessi e a `npm run dev:local`: non finisce mai in produzione.
import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const MIGRATIONS = new URL('../supabase/migrations/', import.meta.url)

const BOOTSTRAP = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
grant usage on schema auth, public to anon, authenticated, service_role;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  password_hash text,
  raw_user_meta_data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated;
-- Come su Supabase: di default ogni nuovo oggetto in public è aperto ai due ruoli.
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
`

export async function openDb(dataDir) {
  const db = await PGlite.create({
    dataDir,
    // Come la API di Supabase: una data senza ora resta testo, senza fusi orari di mezzo.
    parsers: { 1082: (value) => value },
  })
  const { rows } = await db.query("select 1 from pg_roles where rolname = 'authenticated'")
  if (rows.length === 0) await db.exec(BOOTSTRAP)
  // I database locali nati prima di questo registro avevano solo la prima migrazione.
  await db.exec(`create table if not exists auth.dev_migrations as
    select '20261230100000_workspaces_and_invites.sql' as file where to_regclass('public.workspaces') is not null`)
  if ((await db.query("select 1 from pg_roles where rolname = 'service_role'")).rows.length === 0) {
    await db.exec('create role service_role nologin bypassrls; grant usage on schema auth, public to service_role')
  }
  const done = new Set((await db.query('select file from auth.dev_migrations')).rows.map((r) => r.file))
  for (const file of (await readdir(MIGRATIONS)).filter((f) => f.endsWith('.sql') && !done.has(f)).sort()) {
    await db.exec(await readFile(new URL(file, MIGRATIONS), 'utf8'))
    await db.query('insert into auth.dev_migrations values ($1)', [file])
  }
  return db
}

/** Esegue `run` con i permessi di un utente (o anonimo), come farebbe la API di Supabase. */
export function asUser(db, userId, run) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ''])
    await tx.exec(`set local role ${userId ? 'authenticated' : 'anon'}`)
    return run(tx)
  })
}
