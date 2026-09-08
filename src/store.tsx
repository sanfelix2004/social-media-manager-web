import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from './auth'
import { emptyState, normalizeState, userStateKey } from './persist'
import type { AppState, Company, Video } from './types'

type SaveStatus = 'idle' | 'saving' | 'saved'

type Store = AppState & {
  saveStatus: SaveStatus
  addVideo: (video: Video) => void
  updateVideo: (id: string, patch: Partial<Video>) => void
  deleteVideo: (id: string) => void
  addCompany: (company: Company) => void
  updateCompany: (id: string, patch: Partial<Company>) => void
  deleteCompany: (id: string) => void
}

const StoreContext = createContext<Store | null>(null)

function loadState(email: string): AppState {
  try {
    const raw = localStorage.getItem(userStateKey(email))
    if (!raw) return emptyState()
    return normalizeState(JSON.parse(raw))
  } catch {
    return emptyState()
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [state, setState] = useState<AppState>(emptyState)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')

  useEffect(() => {
    if (!user) {
      setState(emptyState())
      setSaveStatus('idle')
      return
    }
    setState(loadState(user.email))
  }, [user])

  function commit(next: AppState) {
    setState(next)
    if (!user) return
    localStorage.setItem(userStateKey(user.email), JSON.stringify(next))
    setSaveStatus('saved')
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
    }
  }, [state, saveStatus, user])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): Store {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used within StoreProvider')
  return ctx
}
