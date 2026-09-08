import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from './auth'
import { normalizeState, companyStateKey } from './persist'
import type { AppState, Video } from './types'

type SaveStatus = 'idle' | 'saving' | 'saved'

type Store = AppState & {
  saveStatus: SaveStatus
  addVideo: (video: Video) => void
  updateVideo: (id: string, patch: Partial<Video>) => void
  deleteVideo: (id: string) => void
}

const StoreContext = createContext<Store | null>(null)

function loadVideos(companyId: string): Video[] {
  try {
    const raw = localStorage.getItem(companyStateKey(companyId))
    if (!raw) return []
    return normalizeState(JSON.parse(raw)).videos.filter((v) => v.companyId === companyId || !v.companyId)
  } catch {
    return []
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { company } = useAuth()
  const [videos, setVideos] = useState<Video[]>([])
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')

  useEffect(() => {
    if (!company) {
      setVideos([])
      setSaveStatus('idle')
      return
    }
    setVideos(loadVideos(company.id).map((v) => ({ ...v, companyId: company.id })))
  }, [company])

  function commit(nextVideos: Video[]) {
    setVideos(nextVideos)
    if (!company) return
    localStorage.setItem(
      companyStateKey(company.id),
      JSON.stringify({ companies: [company], videos: nextVideos }),
    )
    setSaveStatus('saved')
  }

  const value = useMemo<Store>(() => {
    return {
      companies: company ? [company] : [],
      videos,
      saveStatus,
      addVideo: (video) =>
        commit([...videos, { ...video, companyId: company?.id ?? video.companyId, reminderSent: false }]),
      updateVideo: (id, patch) =>
        commit(
          videos.map((v) => {
            if (v.id !== id) return v
            const next = { ...v, ...patch, companyId: company?.id ?? v.companyId }
            if (patch.scheduledAt && patch.scheduledAt !== v.scheduledAt) next.reminderSent = false
            return next
          }),
        ),
      deleteVideo: (id) => commit(videos.filter((v) => v.id !== id)),
    }
  }, [videos, saveStatus, company])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): Store {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used within StoreProvider')
  return ctx
}
