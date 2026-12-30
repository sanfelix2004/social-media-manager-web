import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { asUser, openDb } from '../dev/db.mjs'

let db
const id = {}
const ws = {}
const q = (who, sql, params) => asUser(db, id[who], (tx) => tx.query(sql, params)).then((r) => r.rows)
const invite = async (who = 'owner') => (await q(who, "select * from create_partner_invite('Socio')"))[0]
const accept = (who, token) => q(who, 'select accept_partner_invite($1)', [token])
const preview = async (who, token) => (await q(who, 'select preview_invite($1) as p', [token]))[0].p
const roles = async (who) => (await db.query(
  'select w.name, m.role from members m join workspaces w on w.id = m.workspace_id where m.user_id = $1 order by w.name', [id[who]])).rows

before(async () => {
  db = await openDb()
  for (const name of ['owner', 'partner', 'admin', 'stranger', 'other']) {
    id[name] = (await db.query('insert into auth.users (email) values ($1) returning id', [`${name}@regia.test`])).rows[0].id
  }
  const create = async (who, name) => (await q(who, "select create_workspace($1, '#2f5bff') as id", [name]))[0].id
  for (const name of ['Bar', 'Chef']) ws[name] = await create('owner', name)
  ws.Altrui = await create('other', 'Altrui')
  const join = async (host, company, who, role) => {
    const [i] = await q(host, 'select * from create_invite($1, $2)', [ws[company], role])
    await q(who, 'select accept_invite($1)', [i.token])
  }
  await join('owner', 'Bar', 'admin', 'admin')
  await join('owner', 'Bar', 'partner', 'client')
  // Chi invita qui è solo collaboratore: il socio non deve entrarci.
  await join('other', 'Altrui', 'owner', 'editor')
})
after(() => db.close())

test('un link solo: titolare di tutte e sole le aziende di chi invita', async () => {
  const { token } = await invite()
  const p = await preview('nobody', token)
  assert.equal(p.state, 'open')
  assert.deepEqual(p.companies.map((c) => c.name), ['Bar', 'Chef'])
  await accept('partner', token)
  assert.deepEqual(await roles('partner'), [{ name: 'Bar', role: 'owner' }, { name: 'Chef', role: 'owner' }])
  await q('owner', "select set_fee($1, 100, 'month', current_date)", [ws.Chef])
  assert.equal((await q('partner', 'select * from fees')).length, 1)
  await assert.rejects(accept('stranger', token), /già stato usato/)
  assert.deepEqual((await preview('stranger', token)).companies, [])
  assert.deepEqual(await roles('stranger'), [])
})

test('il link lo legge e lo annulla solo chi lo ha creato', async () => {
  const made = await invite()
  for (const who of ['admin', 'partner', 'stranger']) {
    assert.deepEqual(await q(who, 'select * from partner_invites'), [], who)
    await assert.rejects(q(who, 'select revoke_partner_invite($1)', [made.id]), /Non puoi annullare/)
  }
  await assert.rejects(q('nobody', 'select * from partner_invites'), /permission denied/)
  await assert.rejects(accept('nobody', made.token), /permission denied/)
  await assert.rejects(q('owner', "update partner_invites set expires_at = now() + interval '1 year'"), /permission denied/)
  await q('owner', 'select revoke_partner_invite($1)', [made.id])
  await assert.rejects(accept('stranger', made.token), /annullato/)
})

test('chi non è titolare di niente non può invitare soci', async () => {
  for (const who of ['admin', 'stranger']) await assert.rejects(invite(who), /Solo chi è titolare/)
})

test('link scaduto, inventato o aperto da chi lo ha creato', async () => {
  const made = await invite()
  await assert.rejects(accept('owner', made.token), /per il tuo socio/)
  await db.query("update partner_invites set expires_at = now() - interval '1 minute' where id = $1", [made.id])
  await assert.rejects(accept('stranger', made.token), /scaduto/)
  await assert.rejects(accept('stranger', 'boh'), /non valido/)
  assert.deepEqual(await roles('stranger'), [])
})

test('se nel frattempo chi invita perde tutto, il link non apre niente', async () => {
  const { token } = await invite('other')
  await db.query("update members set role = 'client' where user_id = $1", [id.other])
  await assert.rejects(accept('stranger', token), /non è più titolare/)
  assert.deepEqual(await roles('stranger'), [])
})
