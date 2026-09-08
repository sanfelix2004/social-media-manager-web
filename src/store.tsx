import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from './auth'
import { normalizeState, orgCacheKey } from './lib/cloud'
import { emptyState } from './seed'
import type {
  AppState,
  Asset,
  CaptionTemplate,
  Company,
  Idea,
  InboxItem,
  Task,
  TaskColumn,
  Video,
} from './types'

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

type Store = AppState & {
  saveStatus: SaveStatus
  addVideo: (video: Video) => void
  updateVideo: (id: string, patch: Partial<Video>) => void
  deleteVideo: (id: string) => void
  addCompany: (company: Company) => void
  updateCompany: (id: string, patch: Partial<Company>) => void
  deleteCompany: (id: string) => void
  addInbox: (item: InboxItem) => void
  replyInbox: (id: string, reply: string) => void
  addTask: (task: Task) => void
  moveTask: (id: string, column: TaskColumn) => void
  deleteTask: (id: string) => void
  addAsset: (asset: Asset) => void
  addTemplate: (template: CaptionTemplate) => void
  addIdea: (idea: Idea) => void
  deleteIdea: (id: string) => void
}

const StoreContext = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const { client, org } = useAuth()
  const [state, setState] = useState<AppState>(emptyState)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const timer = useRef<number | null>(null)
  const orgId = org?.id ?? null

  useEffect(() => {
    if (!client || !orgId) {
      setState(emptyState())
      return
    }
    const cached = localStorage.getItem(orgCacheKey(orgId))
    if (cached) {
      try {
        setState(normalizeState(JSON.parse(cached)))
      } catch {
        setState(emptyState())
      }
    } else {
      setState(emptyState())
    }
    let alive = true
    void client
      .from('organizations')
      .select('state')
      .eq('id', orgId)
      .single()
      .then(({ data, error }) => {
        if (!alive || error || !data) return
        const next = normalizeState(data.state)
        setState(next)
        localStorage.setItem(orgCacheKey(orgId), JSON.stringify(next))
      })
    return () => {
      alive = false
    }
  }, [client, orgId])

  function commit(next: AppState) {
    setState(next)
    if (!client || !orgId) return
    localStorage.setItem(orgCacheKey(orgId), JSON.stringify(next))
    if (timer.current) window.clearTimeout(timer.current)
    setSaveStatus('saving')
    const id = orgId
    timer.current = window.setTimeout(() => {
      void client
        .from('organizations')
        .update({ state: next, updated_at: new Date().toISOString() })
        .eq('id', id)
        .then(({ error }) => {
          setSaveStatus(error ? 'error' : 'saved')
        })
    }, 450)
  }

  const value = useMemo<Store>(() => {
    return {
      ...state,
      saveStatus,
      addVideo: (video) => commit({ ...state, videos: [...state.videos, video] }),
      updateVideo: (id, patch) =>
        commit({
          ...state,
          videos: state.videos.map((v) => (v.id === id ? { ...v, ...patch } : v)),
        }),
      deleteVideo: (id) => commit({ ...state, videos: state.videos.filter((v) => v.id !== id) }),
      addCompany: (company) => commit({ ...state, companies: [...state.companies, company] }),
      updateCompany: (id, patch) =>
        commit({
          ...state,
          companies: state.companies.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        }),
      deleteCompany: (id) =>
        commit({
          ...state,
          companies: state.companies.filter((c) => c.id !== id),
          videos: state.videos.filter((v) => v.companyId !== id),
        }),
      addInbox: (item) => commit({ ...state, inbox: [item, ...state.inbox] }),
      replyInbox: (id, reply) =>
        commit({
          ...state,
          inbox: state.inbox.map((i) => (i.id === id ? { ...i, replied: true, reply } : i)),
        }),
      addTask: (task) => commit({ ...state, tasks: [...state.tasks, task] }),
      moveTask: (id, column) =>
        commit({
          ...state,
          tasks: state.tasks.map((t) => (t.id === id ? { ...t, column } : t)),
        }),
      deleteTask: (id) => commit({ ...state, tasks: state.tasks.filter((t) => t.id !== id) }),
      addAsset: (asset) => commit({ ...state, assets: [...state.assets, asset] }),
      addTemplate: (template) =>
        commit({ ...state, templates: [...state.templates, template] }),
      addIdea: (idea) => commit({ ...state, ideas: [...state.ideas, idea] }),
      deleteIdea: (id) => commit({ ...state, ideas: state.ideas.filter((i) => i.id !== id) }),
    }
  }, [state, saveStatus, client, orgId])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): Store {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used within StoreProvider')
  return ctx
}

export function useCompany(id: string): Company | undefined {
  const { companies } = useStore()
  return companies.find((c) => c.id === id)
}
