import assert from 'node:assert/strict'
import { test } from 'node:test'
import { legacySummary, markImported, markStarted, readLegacy, startedWorkspace, toContent } from '../src/legacy.ts'
import { blankContent, changedFields, cloneOnto, defaultTime, initialsFrom, similarContents, textOn } from '../src/lib.ts'

const day = new Date(2027, 0, 15)
const base = { ...blankContent(day), title: 'Reel pizza' }

test('si salvano solo i campi cambiati', () => {
  assert.deepEqual(changedFields(base, { ...base }), {})
  assert.deepEqual(changedFields(base, { ...base, platforms: [...base.platforms].reverse() }), {})
  // Il database restituisce le date con un fuso scritto in modo diverso: stesso istante, nessuna modifica.
  assert.deepEqual(changedFields({ ...base, scheduled_at: '2027-01-15T09:00:00+00:00' }, { ...base, scheduled_at: '2027-01-15T09:00:00.000Z' }), {})
  assert.deepEqual(changedFields(base, { ...base, status: 'done' }), { status: 'done' })
})

test('la copia tiene l’ora, cambia giorno e riparte da "Da fare"', () => {
  const copy = cloneOnto({ ...base, id: 'x', status: 'done' }, new Date(2027, 6, 1))
  const when = new Date(copy.scheduled_at)
  assert.deepEqual([when.getMonth(), when.getDate(), when.getHours()], [6, 1, 10])
  assert.equal(copy.status, 'todo')
  assert.equal('id' in copy, false)
})

test('un contenuto nuovo non nasce già in ritardo', () => {
  const at = (h, m) => new Date(defaultTime(day, new Date(2027, 0, 15, h, m)))
  assert.equal(at(8, 0).getHours(), 10)
  assert.equal(at(15, 20).getHours(), 16)
  assert.equal(at(23, 30).getDate(), 15)
  assert.equal(new Date(defaultTime(day, new Date(2027, 0, 1))).getHours(), 10)
})

test('i vecchi dati si leggono, quelli rotti si saltano', () => {
  const old = toContent({ title: ' Vecchio ', format: 'carousel', status: 'published', platforms: ['instagram', 'boh'], scheduledAt: '2026-12-10T09:00:00.000Z' })
  assert.deepEqual([old.title, old.kind, old.status, old.platforms], ['Vecchio', 'post', 'done', ['instagram']])
  assert.equal(toContent({ title: 'x', scheduledAt: 'zzz' }), null)
  assert.equal(toContent({ title: '  ', scheduledAt: '2026-12-10' }), null)
  assert.equal(toContent(null), null)
})

test('vecchie aziende: si leggono tutte, spariscono dopo l’importazione e gli originali restano', () => {
  const saved = new Map()
  globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) }
  assert.deepEqual(readLegacy(), [])
  saved.set('regia-companies', JSON.stringify([{ id: 'a', name: 'Bar', color: '#d44512', passwordHash: 'segreto' }, { id: 'b', name: 'Vuota', color: 'rosso' }, { id: 'c', name: ' ' }]))
  saved.set('regia-state-a', JSON.stringify({ videos: [{ title: 'Reel', format: 'reel', scheduledAt: '2027-01-10T09:00:00.000Z' }, { title: '' }] }))
  const list = readLegacy()
  assert.deepEqual(list.map((c) => [c.name, c.color, c.contents.length]), [['Bar', '#d44512', 1], ['Vuota', null, 0]])
  assert.equal(JSON.stringify(list).includes('segreto'), false)
  assert.equal(legacySummary(list), '2 aziende e 1 contenuto')
  markStarted('a', 'nuova')
  assert.equal(startedWorkspace('a'), 'nuova')
  assert.equal(readLegacy().length, 2)
  markImported('a')
  assert.deepEqual(readLegacy().map((c) => c.id), ['b'])
  assert.ok(saved.has('regia-state-a'))
})

test('suggerimenti: ignorano accenti e maiuscole, senza doppioni', () => {
  const list = ['Caffè del lunedì', 'caffe del lunedi', 'Pizza'].map((title, i) => ({ ...base, id: String(i), title }))
  assert.equal(similarContents(list, 'CAFFE', 'video').length, 1)
  assert.equal(similarContents(list, 'zzz', 'video').length, 0)
})

test('testo leggibile sui colori e iniziali', () => {
  assert.equal(textOn('#ffb800'), '#101c16')
  assert.equal(textOn('#2f5bff'), '#ffffff')
  assert.deepEqual([initialsFrom('Marta Rossi Bianchi'), initialsFrom('Gino'), initialsFrom('')], ['MR', 'GI', ''])
})
