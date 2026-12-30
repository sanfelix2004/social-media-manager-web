// Versioni precedenti di Regia tenevano tutto nel browser. Qui si legge quello che è rimasto,
// per portarlo in un'azienda condivisa. Le password locali non vengono lette né trasferite.
import { PLATFORMS } from './lib.ts'
import type { ContentFields, Kind, Platform } from './types'

export type LegacyCompany = { id: string; name: string; contents: ContentFields[] }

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

export function readLegacy(): LegacyCompany[] {
  const companies = parse('regia-companies')
  if (!Array.isArray(companies)) return []
  return companies.filter(isObject).flatMap((c) => {
    const state = parse(`regia-state-${String(c.id)}`)
    const videos = isObject(state) && Array.isArray(state.videos) ? state.videos : []
    const contents = videos.map(toContent).filter((v) => v !== null)
    return contents.length > 0 ? [{ id: String(c.id), name: String(c.name), contents }] : []
  })
}

/** Da chiamare solo a importazione riuscita. */
export function forgetLegacy(companyId: string) {
  localStorage.removeItem(`regia-state-${companyId}`)
}
