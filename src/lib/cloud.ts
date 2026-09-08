import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { AppState } from '../types'

export type Org = {
  id: string
  name: string
  invite_code: string
  state?: AppState
}

export type CloudConfig = {
  url: string
  anonKey: string
}

const CONFIG_KEY = 'regia-supabase-config'

export function readCloudConfig(): CloudConfig | null {
  const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  if (envUrl && envKey) return { url: envUrl, anonKey: envKey }
  try {
    const raw = localStorage.getItem(CONFIG_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CloudConfig
    if (parsed.url && parsed.anonKey) return parsed
  } catch {
    /* ignore */
  }
  return null
}

export function writeCloudConfig(config: CloudConfig) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config))
}

export function clearCloudConfig() {
  localStorage.removeItem(CONFIG_KEY)
}

export function createCloudClient(config: CloudConfig): SupabaseClient {
  return createClient(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  })
}

export function orgCacheKey(orgId: string): string {
  return `regia-org-state-${orgId}`
}

export function emptyState(): AppState {
  return { companies: [], videos: [] }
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
