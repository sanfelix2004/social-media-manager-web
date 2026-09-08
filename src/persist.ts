import type { AppState } from './types'

const STORAGE_VERSION = '3'
const VERSION_KEY = 'regia-storage-version'

export function wipeRegiaStorage() {
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i)
    if (key?.startsWith('regia-')) keys.push(key)
  }
  for (const key of keys) localStorage.removeItem(key)
}

export function migrateStorage() {
  if (localStorage.getItem(VERSION_KEY) === STORAGE_VERSION) return
  wipeRegiaStorage()
  localStorage.setItem(VERSION_KEY, STORAGE_VERSION)
}

export function emptyState(): AppState {
  return { companies: [], videos: [] }
}

export function companyStateKey(companyId: string): string {
  return `regia-state-${companyId}`
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
}

function normalizeStatus(value: unknown): AppState['videos'][number]['status'] {
  return value === 'published' || value === 'done' ? 'done' : 'todo'
}

export function normalizeState(raw: unknown): AppState {
  const empty = emptyState()
  const s = asRecord(raw)
  if (!s) return empty

  const companies = (Array.isArray(s.companies) ? s.companies : [])
    .map((item) => {
      const c = asRecord(item)
      if (!c || typeof c.id !== 'string' || typeof c.name !== 'string') return null
      const name = c.name
      return {
        id: c.id,
        name,
        color: typeof c.color === 'string' ? c.color : '#d44512',
        initials:
          typeof c.initials === 'string' && c.initials
            ? c.initials
            : name.slice(0, 2).toUpperCase(),
      }
    })
    .filter((c): c is NonNullable<typeof c> => Boolean(c))

  const videos = (Array.isArray(s.videos) ? s.videos : [])
    .map((item) => {
      const v = asRecord(item)
      if (!v || typeof v.id !== 'string' || typeof v.title !== 'string') return null
      const format =
        v.format === 'story' ||
        v.format === 'post' ||
        v.format === 'carousel' ||
        v.format === 'youtube' ||
        v.format === 'tiktok' ||
        v.format === 'reel'
          ? v.format
          : 'reel'
      return {
        id: v.id,
        companyId: typeof v.companyId === 'string' ? v.companyId : '',
        title: v.title,
        platforms: Array.isArray(v.platforms) ? (v.platforms as AppState['videos'][number]['platforms']) : ['instagram'],
        status: normalizeStatus(v.status),
        scheduledAt: typeof v.scheduledAt === 'string' ? v.scheduledAt : new Date().toISOString(),
        format,
      }
    })
    .filter((v): v is NonNullable<typeof v> => Boolean(v))

  return { companies, videos }
}
