import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toContent } from '../src/legacy.ts'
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
