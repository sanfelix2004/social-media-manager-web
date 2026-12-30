import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { asUser, openDb } from '../dev/db.mjs'

let db
const id = {}
let ws

async function signUp(name) {
  const { rows } = await db.query(
    'insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id',
    [`${name}@regia.test`, { full_name: name }],
  )
  id[name] = rows[0].id
}
const q = (who, sql, params) => asUser(db, id[who], (tx) => tx.query(sql, params)).then((r) => r.rows)
const invite = async (who, role) => (await q(who, 'select * from create_invite($1, $2)', [ws, role]))[0]
const accept = (who, token) => q(who, 'select accept_invite($1) as ws', [token])
const roleOf = async (who) =>
  (await db.query('select role from members where workspace_id = $1 and user_id = $2', [ws, id[who]])).rows[0]?.role
const newContent = async (who, extra = '') =>
  (await q(who, `insert into contents (workspace_id, title, scheduled_at ${extra ? ', status' : ''})
    values ($1, 'Reel', '2027-01-10T10:00Z' ${extra ? `, '${extra}'` : ''}) returning *`, [ws]))[0]

before(async () => {
  db = await openDb()
  for (const name of ['owner', 'admin', 'editor', 'client', 'stranger', 'late']) await signUp(name)
  ws = (await q('owner', "select create_workspace('Pizzeria', '#2f5bff') as id"))[0].id
  for (const role of ['admin', 'editor', 'client']) await accept(role, (await invite('owner', role)).token)
})

after(() => db.close())

test('chi crea l’azienda è titolare e gli inviti danno il ruolo giusto', async () => {
  for (const role of ['owner', 'admin', 'editor', 'client']) assert.equal(await roleOf(role), role)
})

test('un estraneo non vede niente', async () => {
  await newContent('editor')
  for (const table of ['workspaces', 'members', 'invites', 'contents', 'comments']) {
    assert.deepEqual(await q('stranger', `select * from ${table}`), [], table)
  }
  assert.equal((await q('stranger', 'select * from profiles')).length, 1)
  await assert.rejects(newContent('stranger'), /row-level security/)
})

test('chi non ha fatto l’accesso non legge le tabelle e non chiama le funzioni', async () => {
  for (const table of ['profiles', 'workspaces', 'members', 'invites', 'contents', 'comments']) {
    await assert.rejects(q('nobody', `select * from ${table}`), /permission denied/, table)
  }
  await assert.rejects(q('nobody', "select create_workspace('x', '#000000')"), /permission denied/)
  await assert.rejects(q('nobody', "select accept_invite('x')"), /permission denied/)
})

test('non ci si aggiunge da soli e non si cambia ruolo scrivendo nelle tabelle', async () => {
  await assert.rejects(
    q('stranger', "insert into members (workspace_id, user_id, role) values ($1, $2, 'owner')", [ws, id.stranger]),
    /permission denied/,
  )
  await assert.rejects(q('editor', "update members set role = 'owner'"), /permission denied/)
  await assert.rejects(q('editor', "update invites set role = 'admin'"), /permission denied/)
})

test('solo titolare e amministratori invitano; solo il titolare crea amministratori', async () => {
  await assert.rejects(invite('editor', 'editor'), /Solo titolare e amministratori/)
  await assert.rejects(invite('client', 'client'), /Solo titolare e amministratori/)
  await assert.rejects(invite('stranger', 'client'), /Solo titolare e amministratori/)
  await assert.rejects(invite('admin', 'admin'), /Solo il titolare/)
  await assert.rejects(invite('owner', 'owner'), /check constraint/)
  assert.equal((await invite('admin', 'editor')).role, 'editor')
  assert.deepEqual(await q('editor', 'select * from invites'), [])
})

test('un invito vale una volta sola', async () => {
  const { token } = await invite('owner', 'client')
  await accept('stranger', token)
  assert.equal(await roleOf('stranger'), 'client')
  await assert.rejects(accept('late', token), /già stato usato/)
  await q('owner', 'select remove_member($1, $2)', [ws, id.stranger])
  await assert.rejects(accept('stranger', token), /già stato usato/)
})

test('inviti annullati, scaduti o inventati non funzionano', async () => {
  const revoked = await invite('owner', 'editor')
  await q('admin', 'select revoke_invite($1)', [revoked.id])
  await assert.rejects(accept('late', revoked.token), /annullato/)
  const expired = await invite('owner', 'editor')
  await db.query("update invites set expires_at = now() - interval '1 minute' where id = $1", [expired.id])
  await assert.rejects(accept('late', expired.token), /scaduto/)
  await assert.rejects(accept('late', 'inventato'), /non valido/)
  assert.equal(await roleOf('late'), undefined)
})

test('chi è già dentro non consuma l’invito e non cambia ruolo', async () => {
  const { token } = await invite('owner', 'client')
  await accept('owner', token)
  assert.equal(await roleOf('owner'), 'owner')
  assert.equal((await q('nobody', 'select preview_invite($1) as p', [token]))[0].p.state, 'open')
})

test('l’anteprima mostra l’azienda a chi ha il link, senza id né email', async () => {
  const { token } = await invite('owner', 'client')
  const [{ p }] = await q('nobody', 'select preview_invite($1) as p', [token])
  assert.deepEqual(p, { workspace_id: null, workspace: 'Pizzeria', color: '#2f5bff', role: 'client', invited_by: 'owner', state: 'open' })
  assert.equal((await q('nobody', "select preview_invite('boh') as p"))[0].p, null)
})

test('il cliente guarda, commenta e approva ma non modifica', async () => {
  const item = await newContent('editor', 'review')
  assert.deepEqual(await q('client', "update contents set title = 'x' where id = $1 returning id", [item.id]), [])
  assert.deepEqual(await q('client', 'delete from contents where id = $1 returning id', [item.id]), [])
  await assert.rejects(newContent('client'), /row-level security/)
  await assert.rejects(q('client', "select review_content($1, false, '')", [item.id]), /cosa va cambiato/)
  await q('client', "select review_content($1, false, 'Logo più grande')", [item.id])
  const [after] = await q('editor', 'select status from contents where id = $1', [item.id])
  assert.equal(after.status, 'todo')
  const [comment] = await q('editor', 'select * from comments where content_id = $1', [item.id])
  assert.equal(comment.body, 'Logo più grande')
  assert.equal(comment.author_id, id.client)
  await assert.rejects(q('client', 'select review_content($1, true)', [item.id]), /non è più da approvare/)
  await q('editor', "update contents set status = 'review' where id = $1", [item.id])
  await q('client', 'select review_content($1, true)', [item.id])
  assert.equal((await q('client', 'select status from contents where id = $1', [item.id]))[0].status, 'approved')
  await assert.rejects(q('stranger', 'select review_content($1, true)', [item.id]), /non trovato/)
})

test('non si commenta a nome d’altri, né da fuori', async () => {
  const item = await newContent('editor')
  await assert.rejects(
    q('client', "insert into comments (content_id, author_id, body) values ($1, $2, 'x')", [item.id, id.owner]),
    /permission denied/,
  )
  await assert.rejects(q('stranger', "insert into comments (content_id, body) values ($1, 'x')", [item.id]), /non trovato/)
  const [mine] = await q('client', "insert into comments (content_id, body) values ($1, 'ok') returning *", [item.id])
  assert.deepEqual(await q('editor', 'delete from comments where id = $1 returning id', [mine.id]), [])
  assert.equal((await q('admin', 'delete from comments where id = $1 returning id', [mine.id])).length, 1)
})

test('ruoli: l’amministratore non tocca titolari e amministratori', async () => {
  await assert.rejects(q('admin', "select set_member_role($1, $2, 'client')", [ws, id.owner]), /Solo il titolare/)
  await assert.rejects(q('admin', "select set_member_role($1, $2, 'admin')", [ws, id.editor]), /Solo il titolare/)
  await assert.rejects(q('admin', 'select remove_member($1, $2)', [ws, id.owner]), /Non puoi rimuovere/)
  await assert.rejects(q('editor', 'select remove_member($1, $2)', [ws, id.client]), /Non puoi rimuovere/)
  await assert.rejects(q('stranger', 'select remove_member($1, $2)', [ws, id.client]), /non trovata/)
  await q('admin', "select set_member_role($1, $2, 'client')", [ws, id.editor])
  await q('admin', "select set_member_role($1, $2, 'editor')", [ws, id.editor])
  assert.equal(await roleOf('editor'), 'editor')
})

test('un’azienda non resta mai senza titolare', async () => {
  await assert.rejects(q('owner', 'select remove_member($1, $2)', [ws, id.owner]), /almeno un titolare/)
  await assert.rejects(q('owner', "select set_member_role($1, $2, 'client')", [ws, id.owner]), /almeno un titolare/)
})

test('chi esce perde accesso e assegnazioni', async () => {
  await accept('late', (await invite('owner', 'editor')).token)
  const item = await newContent('owner')
  await q('owner', 'update contents set assignee_id = $1 where id = $2', [id.late, item.id])
  await q('late', 'select remove_member($1, $2)', [ws, id.late])
  assert.deepEqual(await q('late', 'select id from contents'), [])
  assert.equal((await q('owner', 'select assignee_id from contents where id = $1', [item.id]))[0].assignee_id, null)
  await assert.rejects(q('owner', 'update contents set assignee_id = $1 where id = $2', [id.late, item.id]), /non fa parte/)
})

test('spostare la data riattiva il promemoria, segnarlo inviato no', async () => {
  const item = await newContent('editor')
  const claim = 'update contents set reminder_sent_at = now() where id = $1 and reminder_sent_at is null returning *'
  assert.equal((await q('owner', claim, [item.id]))[0].updated_by, id.editor)
  assert.equal((await q('admin', claim, [item.id])).length, 0)
  const [moved] = await q('editor', "update contents set scheduled_at = '2027-02-01T10:00Z' where id = $1 returning *", [item.id])
  assert.equal(moved.reminder_sent_at, null)
})

test('solo il titolare elimina l’azienda, e porta via tutto', async () => {
  assert.deepEqual(await q('admin', 'delete from workspaces where id = $1 returning id', [ws]), [])
  assert.equal((await q('owner', 'delete from workspaces where id = $1 returning id', [ws])).length, 1)
  assert.equal((await db.query('select count(*)::int as n from contents')).rows[0].n, 0)
})
