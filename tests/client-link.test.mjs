import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { asUser, openDb } from '../dev/db.mjs'

let db
const id = {}
const ws = {}
const content = {}
const q = (who, sql, params) => asUser(db, id[who], (tx) => tx.query(sql, params)).then((r) => r.rows)
const newLink = async (who = 'owner', name = 'Bar') => (await q(who, 'select * from new_client_link($1)', [ws[name]]))[0].token
/** "visitor" non ha account: è il ruolo anon. */
const open = async (token) => (await q('visitor', 'select client_calendar($1) as c', [token]))[0].c
const review = (token, item, approve, note = '') => q('visitor', 'select client_review($1, $2, $3, $4)', [token, item, approve, note])
const comment = (token, item, body) => q('visitor', 'select client_comment($1, $2, $3)', [token, item, body])

before(async () => {
  db = await openDb()
  for (const name of ['owner', 'editor', 'client', 'stranger']) {
    id[name] = (await db.query('insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id',
      [`${name}@regia.test`, { full_name: name }])).rows[0].id
  }
  for (const name of ['Bar', 'Chef']) {
    ws[name] = (await q('owner', "select create_workspace($1, '#2f5bff') as id", [name]))[0].id
    content[name] = (await q('owner', "insert into contents (workspace_id, title, status, scheduled_at) values ($1, $2, 'review', now() + interval '1 day') returning id", [ws[name], `Reel ${name}`]))[0].id
  }
  for (const role of ['editor', 'client']) {
    const [i] = await q('owner', 'select * from create_invite($1, $2)', [ws.Bar, role])
    await q(role, 'select accept_invite($1)', [i.token])
  }
  await q('owner', "select set_fee($1, 12345, 'month', current_date)", [ws.Bar])
  await q('owner', "update workspaces set client_email = 'segreta@regia.test' where id = $1", [ws.Bar])
  await q('owner', "insert into comments (content_id, body) values ($1, 'Che ne dici?')", [content.Bar])
})
after(() => db.close())

test('senza account si vede solo quella azienda, senza soldi né email', async () => {
  const c = await open(await newLink())
  assert.equal(c.company.name, 'Bar')
  assert.deepEqual(c.contents.map((x) => x.title), ['Reel Bar'])
  assert.deepEqual(c.comments.map((x) => [x.author, x.body]), [['owner', 'Che ne dici?']])
  const all = JSON.stringify(c)
  for (const secret of ['Chef', '12345', '@regia.test', id.owner, id.editor]) assert.ok(!all.includes(secret), secret)
})

test('un link inventato non apre niente e le tabelle restano chiuse', async () => {
  assert.equal(await open('boh'), null)
  await assert.rejects(review('boh', content.Bar, true), /non è più attivo/)
  for (const table of ['contents', 'comments', 'client_links', 'workspaces', 'incomes']) {
    await assert.rejects(q('visitor', `select * from ${table}`), /permission denied/, table)
  }
  await assert.rejects(q('visitor', 'select private.apply_review($1, true, null, true)', [content.Bar]), /permission denied/)
})

test('dal link si commenta, si chiedono modifiche e si approva, solo nella propria azienda', async () => {
  const token = await newLink()
  await assert.rejects(review(token, content.Chef, true), /non trovato/)
  await assert.rejects(comment(token, content.Chef, 'ciao'), /non trovato/)
  await assert.rejects(review(token, content.Bar, false), /cosa va cambiato/)
  await review(token, content.Bar, false, 'Cambia musica')
  assert.equal((await open(token)).contents[0].status, 'todo')
  await assert.rejects(review(token, content.Bar, true), /non è più da approvare/)
  await q('owner', "update contents set status = 'review' where id = $1", [content.Bar])
  await review(token, content.Bar, true)
  assert.equal((await open(token)).contents[0].status, 'approved')
  await comment(token, content.Bar, '  Bello  ')
  const mine = (await q('owner', 'select body, author_id from comments where from_client order by created_at'))
  assert.deepEqual(mine, [{ body: 'Cambia musica', author_id: null }, { body: 'Bello', author_id: null }])
})

test('link cambiato o disattivato: quello vecchio non funziona più', async () => {
  const old = await newLink()
  const fresh = await newLink()
  assert.equal(await open(old), null)
  assert.ok(await open(fresh))
  await q('owner', 'select remove_client_link($1)', [ws.Bar])
  assert.equal(await open(fresh), null)
})

test('il link lo crea e lo legge solo chi gestisce l’azienda', async () => {
  const token = await newLink()
  for (const who of ['editor', 'client', 'stranger']) {
    await assert.rejects(newLink(who), /Solo titolare/)
    await assert.rejects(q(who, 'select remove_client_link($1)', [ws.Bar]), /Solo titolare/)
    assert.deepEqual(await q(who, 'select * from client_links'), [], who)
  }
  await assert.rejects(newLink('visitor'), /permission denied/)
  assert.ok(await open(token))
})

test('nessuno può fingere un commento del cliente, e i messaggi hanno un tetto', async () => {
  await assert.rejects(q('editor', "insert into comments (content_id, body, from_client) values ($1, 'x', true)", [content.Bar]), /permission denied/)
  const token = await newLink()
  await db.query("insert into comments (content_id, body, from_client) select $1, 'x', true from generate_series(1, 100)", [content.Bar])
  await assert.rejects(comment(token, content.Bar, 'ancora'), /Troppi messaggi/)
})
