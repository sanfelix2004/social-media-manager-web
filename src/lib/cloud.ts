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

export function normalizeState(raw: unknown): AppState {
  const empty: AppState = {
    companies: [],
    videos: [],
    inbox: [],
    tasks: [],
    assets: [],
    templates: [],
    ideas: [],
  }
  if (!raw || typeof raw !== 'object') return empty
  const s = raw as Partial<AppState>
  return {
    companies: Array.isArray(s.companies) ? s.companies : [],
    videos: Array.isArray(s.videos) ? s.videos : [],
    inbox: Array.isArray(s.inbox) ? s.inbox : [],
    tasks: Array.isArray(s.tasks) ? s.tasks : [],
    assets: Array.isArray(s.assets) ? s.assets : [],
    templates: Array.isArray(s.templates) ? s.templates : [],
    ideas: Array.isArray(s.ideas) ? s.ideas : [],
  }
}
