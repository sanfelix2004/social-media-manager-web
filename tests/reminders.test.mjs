import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { asUser, openDb } from '../dev/db.mjs'
import { reminderMail, testMail } from '../supabase/functions/promemoria/message.ts'

let db
let token
let ws
const id = {}
const q = (who, sql, params) => asUser(db, id[who], (tx) => tx.query(sql, params)).then((r) => r.rows)
const server = (sql, params) => db.transaction(async (tx) => {
  await tx.exec('set local role service_role')
  return (await tx.query(sql, params)).rows
})
const claim = () => server('select * from claim_reminders($1)', [token])
const add = async (who, workspace, title, when, status = 'approved') =>
  (await q(who, `insert into contents (workspace_id, title, scheduled_at, status) values ($1, $2, now() + $3::interval, $4) returning id`,
    [workspace, title, when, status]))[0].id

before(async () => {
  db = await openDb()
  for (const name of ['owner', 'client', 'stranger']) {
    id[name] = (await db.query('insert into auth.users (email) values ($1) returning id', [`${name}@regia.test`])).rows[0].id
  }
  ws = (await q('owner', "select create_workspace('Pizzeria', '#2f5bff') as id"))[0].id
  await db.query('insert into private.mail_senders values ($1)', [id.owner])
  token = (await db.query('select token from private.reminder_config')).rows[0].token
  await q('owner', "update workspaces set client_email = 'Cliente@regia.test' where id = $1", [ws])
  const [invite] = await q('owner', "select * from create_invite($1, 'client')", [ws])
  await q('client', 'select accept_invite($1)', [invite.token])
})
after(() => db.close())

test('si ricordano solo le uscite entro due ore, una volta, a gestore e cliente', async () => {
  const soon = await add('owner', ws, 'Tra poco', '90 minutes')
  await add('owner', ws, 'Troppo presto', '3 hours')
  await add('owner', ws, 'Già passato', '-5 minutes')
  await add('owner', ws, 'Già pubblicato', '30 minutes', 'done')
  const rows = await claim()
  assert.deepEqual(rows.map((r) => r.content_id), [soon])
  assert.deepEqual(rows[0].recipients.sort(), ['cliente@regia.test', 'owner@regia.test'])
  assert.deepEqual(await claim(), [])
  // Invio fallito: torna in coda.
  await server('select release_reminder($1, $2)', [token, soon])
  assert.equal((await claim()).length, 1)
  // Data spostata: si ricorda di nuovo.
  await q('owner', "update contents set scheduled_at = now() + interval '1 hour' where id = $1", [soon])
  assert.equal((await claim()).length, 1)
})

test('lo stesso indirizzo scritto due volte riceve una sola email', async () => {
  await q('owner', "update workspaces set client_email = 'OWNER@regia.test' where id = $1", [ws])
  await add('owner', ws, 'Doppio', '1 hour')
  assert.deepEqual((await claim())[0].recipients, ['owner@regia.test'])
})

test('il link del cliente entra solo nell’email che riceve anche lui', async () => {
  const [{ token: link }] = await q('owner', 'select * from new_client_link($1)', [ws])
  await q('owner', "update workspaces set client_email = 'cliente@regia.test' where id = $1", [ws])
  await add('owner', ws, 'Con link', '1 hour')
  const [row] = await claim()
  assert.equal(row.client_token, link)
  assert.ok(reminderMail(row).text.includes(`https://vato24.it/smm/#cliente=${link}`))
  await q('owner', 'update workspaces set client_email = null where id = $1', [ws])
  await add('owner', ws, 'Solo gestore', '1 hour')
  assert.equal((await claim())[0].client_token, null)
  await q('owner', "update workspaces set client_email = 'cliente@regia.test' where id = $1", [ws])
  await q('owner', 'select remove_client_link($1)', [ws])
  await add('owner', ws, 'Link spento', '1 hour')
  const [off] = await claim()
  assert.equal(off.client_token, null)
  assert.match(reminderMail(off).text, /Calendario: https:\/\/vato24\.it\/smm\/$/)
})

test('senza indirizzi non parte niente', async () => {
  await q('owner', 'update workspaces set client_email = null, reminder_email = null where id = $1', [ws])
  await add('owner', ws, 'Nessuno', '1 hour')
  assert.deepEqual(await claim(), [])
})

test('un estraneo registrato non può usare la casella', async () => {
  const [{ id: other }] = await q('stranger', "select create_workspace('Spam', '#2f5bff') as id")
  await q('stranger', "update workspaces set client_email = 'vittima@regia.test' where id = $1", [other])
  await add('stranger', other, 'Compra ora', '1 hour')
  assert.deepEqual((await claim()).filter((r) => r.workspace === 'Spam'), [])
  assert.equal((await q('stranger', 'select reminders_active($1) as a', [other]))[0].a, false)
  await assert.rejects(q('stranger', 'select reminder_test_target($1)', [other]), /non sono attivi/)
  await assert.rejects(q('stranger', 'select reminder_test_target($1)', [ws]), /Solo titolare/)
  for (const sql of ['select * from private.mail_senders', 'select * from private.reminder_config', 'insert into private.mail_senders values (auth.uid())']) {
    await assert.rejects(q('stranger', sql), /permission denied/, sql)
  }
})

test('solo il server prenota i promemoria, e solo con la chiave giusta', async () => {
  for (const who of ['owner', 'nobody']) {
    await assert.rejects(q(who, 'select * from claim_reminders($1)', [token]), /permission denied/)
    await assert.rejects(q(who, 'select release_reminder($1, $2)', [token, ws]), /permission denied/)
  }
  await assert.rejects(server("select * from claim_reminders('inventata')"), /Non autorizzato/)
})

test('la prova va al gestore, mai al cliente, e il cliente non può chiederla', async () => {
  await q('owner', "update workspaces set reminder_email = 'owner@regia.test', client_email = 'cliente@regia.test' where id = $1", [ws])
  assert.deepEqual((await q('owner', 'select reminder_test_target($1) as t', [ws]))[0].t, { workspace: 'Pizzeria', email: 'owner@regia.test' })
  await assert.rejects(q('client', 'select reminder_test_target($1)', [ws]), /Solo titolare/)
})

test('l’email riporta l’ora italiana, d’inverno e d’estate', () => {
  const base = { content_id: '1', title: 'Reel', kind: 'video', platforms: ['instagram', 'tiktok'], workspace: 'Pizzeria', recipients: ['a@regia.test'] }
  const winter = reminderMail({ ...base, scheduled_at: '2027-01-02T17:40:00Z' })
  assert.equal(winter.subject, 'Pizzeria: alle 18:40 esce “Reel”')
  assert.match(winter.text, /Quando: sabato 2 gennaio alle 18:40/)
  assert.match(winter.text, /Dove: Instagram, TikTok/)
  assert.match(reminderMail({ ...base, scheduled_at: '2027-07-02T17:40:00Z' }).subject, /19:40/)
  assert.deepEqual(testMail('Pizzeria', 'a@regia.test').to, ['a@regia.test'])
})
