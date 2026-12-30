import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { asUser, openDb } from '../dev/db.mjs'
import { centsToInput, euro, feeAfter, parseEuro, perMonth, yearTotals } from '../src/money.ts'

let db
let ws
const id = {}
const q = (who, sql, params) => asUser(db, id[who], (tx) => tx.query(sql, params)).then((r) => r.rows)
const one = async (sql, params) => (await db.query(sql, params)).rows[0]
const day = async (offset) => (await one('select (current_date + $1::int)::date as d', [offset])).d
const setFee = (who, cents, every, first) => q(who, 'select set_fee($1, $2, $3, $4)', [ws, cents, every, first])
const incomes = () => q('owner', 'select * from incomes order by due_on')

before(async () => {
  db = await openDb()
  for (const name of ['owner', 'admin', 'editor', 'client', 'stranger']) {
    id[name] = (await one('insert into auth.users (email) values ($1) returning id', [`${name}@regia.test`])).id
  }
  ws = (await q('owner', "select create_workspace('Pizzeria', '#2f5bff') as id"))[0].id
  for (const role of ['admin', 'editor', 'client']) {
    const [invite] = await q('owner', 'select * from create_invite($1, $2)', [ws, role])
    await q(role, 'select accept_invite($1)', [invite.token])
  }
})
after(() => db.close())

test('il compenso crea le scadenze fino a un mese avanti, una volta sola', async () => {
  const first = await day(-20)
  await setFee('owner', 20000, 'month', first)
  const rows = await incomes()
  assert.equal(rows[0].due_on, first)
  assert.ok(rows.length >= 2 && rows.length <= 3)
  assert.ok(rows.every((r) => r.amount_cents === 20000 && r.paid_on === null))
  await db.query('select private.fill_incomes()')
  assert.equal((await incomes()).length, rows.length)
  // La prossima scadenza calcolata dall'app è la stessa del database.
  const [fee] = await q('owner', 'select * from fees')
  assert.equal(fee.next_due, feeAfter(rows.at(-1).due_on, 'month', fee.due_day))
})

test('cambiare il compenso non tocca il pagato né l’arretrato', async () => {
  const [late] = await incomes()
  await q('owner', 'update incomes set paid_on = current_date where id = $1', [late.id])
  await setFee('owner', 30000, 'month', await day(1))
  const rows = await incomes()
  assert.deepEqual(rows.filter((r) => r.amount_cents === 20000).map((r) => r.id), [late.id])
  assert.ok(rows.filter((r) => r.amount_cents === 30000).length >= 1)
  await setFee('owner', null, null, null)
  assert.deepEqual((await incomes()).map((r) => r.id), [late.id])
  assert.deepEqual(await q('owner', 'select * from fees'), [])
})

test('una scadenza eliminata non ritorna', async () => {
  await setFee('owner', 10000, 'month', await day(0))
  const [first] = await q('owner', 'select * from incomes where paid_on is null order by due_on')
  await q('owner', 'delete from incomes where id = $1', [first.id])
  await db.query('select private.fill_incomes()')
  assert.deepEqual(await q('owner', 'select * from incomes where plan_due = $1', [first.plan_due]), [])
})

test('gli incassi li vede e li scrive solo il titolare', async () => {
  for (const who of ['admin', 'editor', 'client', 'stranger']) {
    assert.deepEqual(await q(who, 'select * from fees'), [], who)
    assert.deepEqual(await q(who, 'select * from incomes'), [], who)
    assert.deepEqual(await q(who, 'update incomes set paid_on = current_date returning id'), [], who)
    assert.deepEqual(await q(who, 'delete from incomes returning id'), [], who)
    await assert.rejects(q(who, 'insert into incomes (workspace_id, amount_cents, due_on) values ($1, 100, current_date)', [ws]), /row-level security/)
    await assert.rejects(setFee(who, 100, 'month', await day(1)), /Solo il titolare/)
  }
  await assert.rejects(q('nobody', 'select * from incomes'), /permission denied/)
  await assert.rejects(q('owner', "update incomes set plan_due = '2030-01-01'"), /permission denied/)
  await assert.rejects(q('owner', 'update fees set amount_cents = 1'), /permission denied/)
})

test('date assurde e importi a zero vengono rifiutati', async () => {
  await assert.rejects(setFee('owner', 100, 'month', '1990-01-01'), /entro un anno/)
  await assert.rejects(setFee('owner', 0, 'month', await day(1)), /check constraint/)
})

test('logo: solo immagini piccole, mai SVG o indirizzi esterni', async () => {
  const set = (logo) => q('owner', 'update workspaces set logo = $1 where id = $2 returning id', [logo, ws])
  assert.equal((await set('data:image/jpeg;base64,AAAA')).length, 1)
  for (const bad of ['https://example.com/a.png', 'data:image/svg+xml;base64,AAAA', `data:image/png;base64,${'A'.repeat(80001)}`]) {
    await assert.rejects(set(bad), /check constraint/)
  }
})

test('scadenze a fine mese: il 31 si accorcia e poi torna 31, come nel database', async () => {
  assert.equal(feeAfter('2027-01-31', 'month', 31), '2027-02-28')
  assert.equal(feeAfter('2027-02-28', 'month', 31), '2027-03-31')
  assert.equal(feeAfter('2027-11-30', 'quarter', 30), '2028-02-29')
  for (const [due, every, d] of [['2027-01-31', 'month', 31], ['2027-02-28', 'month', 31], ['2027-11-30', 'quarter', 30], ['2028-02-29', 'year', 29]]) {
    assert.equal((await one('select private.fee_after($1, $2, $3) as d', [due, every, d])).d, feeAfter(due, every, d))
  }
})

test('importi scritti all’italiana', () => {
  assert.equal(parseEuro('200'), 20000)
  assert.equal(parseEuro('1.200'), 120000)
  assert.equal(parseEuro('€ 1.200,50'), 120050)
  assert.equal(parseEuro('99.90'), 9990)
  for (const bad of ['', '0', '-5', 'ciao', '1,2,3', '12,345']) assert.equal(parseEuro(bad), null, bad)
  assert.equal(euro(120050).replace(/\s/g, ' '), '1.200,50 €')
  assert.equal(euro(30000).replace(/\s/g, ' '), '300 €')
  assert.equal(parseEuro(centsToInput(120050)), 120050)
})

test('totali dell’anno: pagato nel mese d’incasso, previsto dai compensi', () => {
  const fee = { workspace_id: 'a', amount_cents: 30000, every: 'quarter', due_day: 8, next_due: '2027-02-08' }
  const income = (due_on, paid_on) => ({ id: due_on, workspace_id: 'a', description: '', amount_cents: 10000, due_on, paid_on, plan_due: null })
  const totals = yearTotals([fee], [income('2026-12-08', '2027-01-03'), income('2027-01-08', null)], 2027)
  assert.deepEqual(totals[0], { month: '2027-01', paid: 10000, expected: 10000 })
  assert.deepEqual(totals.filter((m) => m.expected === 30000).map((m) => m.month), ['2027-02', '2027-05', '2027-08', '2027-11'])
  assert.equal(yearTotals([fee], [income('2026-12-08', '2027-01-03')], 2026).every((m) => m.paid + m.expected === 0), true)
  assert.equal(perMonth([fee]), 10000)
})
