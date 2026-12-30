// Versioni precedenti di Regia tenevano tutto nel browser. Qui si legge quello che è rimasto,
// per portarlo in un'azienda condivisa. Le password locali non vengono lette né trasferite.
import { PLATFORMS } from './lib.ts'
import type { ContentFields, Kind, Platform } from './types'

export type LegacyCompany = { id: string; name: string; color: string | null; contents: ContentFields[] }

const KIND_OF_FORMAT: Record<string, Kind> = { story: 'story', post: 'post', carousel: 'post' }

function parse(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

export function toContent(raw: unknown): ContentFields | null {
  if (!isObject(raw) || typeof raw.title !== 'string' || !raw.title.trim()) return null
  const when = Date.parse(String(raw.scheduledAt))
  if (Number.isNaN(when)) return null
  const platforms = Array.isArray(raw.platforms) ? raw.platforms : []
  return {
    title: raw.title.trim().slice(0, 200),
    kind: KIND_OF_FORMAT[String(raw.format)] ?? 'video',
    platforms: PLATFORMS.filter((p): p is Platform => platforms.includes(p)),
    status: raw.status === 'done' || raw.status === 'published' ? 'done' : 'todo',
    scheduled_at: new Date(when).toISOString(),
    caption: '',
    link: '',
    assignee_id: null,
  }
}

// Gli originali non si toccano: si segna solo cosa è già passato nel database.
const PROGRESS_KEY = 'regia-imported'
type Progress = Record<string, { workspace?: string; done?: boolean }>

const progress = (): Progress => {
  const saved = parse(PROGRESS_KEY)
  return isObject(saved) ? (saved as Progress) : {}
}

function note(companyId: string, change: Progress[string]) {
  const all = progress()
  localStorage.setItem(PROGRESS_KEY, JSON.stringify({ ...all, [companyId]: { ...all[companyId], ...change } }))
}

/** Le aziende della vecchia versione non ancora importate, anche quelle senza contenuti. */
export function readLegacy(): LegacyCompany[] {
  const companies = parse('regia-companies')
  if (!Array.isArray(companies)) return []
  const imported = progress()
  return companies.filter(isObject).flatMap((c) => {
    const id = String(c.id)
    if (typeof c.name !== 'string' || !c.name.trim() || imported[id]?.done) return []
    const state = parse(`regia-state-${id}`)
    const videos = isObject(state) && Array.isArray(state.videos) ? state.videos : []
    const color = typeof c.color === 'string' && /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : null
    return [{ id, name: c.name.trim().slice(0, 80), color, contents: videos.map(toContent).filter((v) => v !== null) }]
  })
}

/** L'azienda nuova creata da un tentativo interrotto: si riprende da lì invece di farne una doppia. */
export const startedWorkspace = (companyId: string) => progress()[companyId]?.workspace
export const markStarted = (companyId: string, workspace: string) => note(companyId, { workspace })
/** Da chiamare solo a importazione riuscita. */
export const markImported = (companyId: string) => note(companyId, { done: true })

const count = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`)
export const contentCount = (n: number) => count(n, 'contenuto', 'contenuti')
export function legacySummary(companies: LegacyCompany[]): string {
  return `${count(companies.length, 'azienda', 'aziende')} e ${contentCount(companies.reduce((n, c) => n + c.contents.length, 0))}`
}
