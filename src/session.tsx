import type { User } from '@supabase/supabase-js'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { APP_URL, messageOf, must, supabase } from './backend'
import { markImported, markStarted, readLegacy, startedWorkspace } from './legacy'
import { WORKSPACE_COLORS } from './lib'
import type { Workspace } from './types'

const ACTIVE_KEY = 'regia-active-workspace'
const INVITE_KEY = 'regia-pending-invite'

/** Il codice viaggia dopo il #: il browser non lo manda a nessun server. */
export const inviteLink = (token: string) => `${APP_URL}#invito=${token}`

function takeInviteFromUrl(): string | null {
  const token = new URLSearchParams(window.location.hash.slice(1)).get('invito')
  if (token) {
    // Resta da parte mentre la persona si registra o conferma l'email.
    localStorage.setItem(INVITE_KEY, token)
    window.history.replaceState(null, '', window.location.pathname)
  }
  return localStorage.getItem(INVITE_KEY)
}

const initialInvite = takeInviteFromUrl()
const openedFromRecovery = new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery'

type SessionCtx = {
  /** undefined: ancora in caricamento. */
  user: User | null | undefined
  workspaces: Workspace[] | undefined
  workspace: Workspace | null
  loadError: string | null
  inviteToken: string | null
  recovering: boolean
  finishRecovery: () => void
  dropInvite: () => void
  selectWorkspace: (id: string) => void
  refreshWorkspaces: () => Promise<void>
  createWorkspace: (name: string, color: string) => Promise<string>
  /** Crea un'azienda per ognuna di quelle rimaste nel browser, con i suoi contenuti. */
  importLegacy: () => Promise<void>
  acceptInvite: (token: string) => Promise<void>
  signOut: () => Promise<void>
}

const SessionContext = createContext<SessionCtx | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [loaded, setLoaded] = useState<{ userId: string; list: Workspace[] } | null>(null)
  const [activeId, setActiveId] = useState(() => localStorage.getItem(ACTIVE_KEY))
  const [inviteToken, setInviteToken] = useState(initialInvite)
  const [recovering, setRecovering] = useState(openedFromRecovery)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      // Stesso utente, stesso oggetto: il rinnovo del token non deve ricaricare tutto.
      setUser((old) => (old && old.id === session?.user.id && event === 'TOKEN_REFRESHED' ? old : (session?.user ?? null)))
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // Se il link d'invito si apre in una scheda che ha già Regia, cambia solo l'hash.
  useEffect(() => {
    const onHash = () => setInviteToken(takeInviteFromUrl())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const userId = user?.id
  const refreshWorkspaces = useCallback(async () => {
    if (!userId) return
    const read = () => must(supabase.from('workspaces').select('*').order('created_at'))
    try {
      const list = await read().catch(async (error: { code?: string }) => {
        if (!error.code?.startsWith('PGRST30')) throw error
        // Accesso non più valido: si prova a rinnovarlo, altrimenti si torna al login.
        const { error: expired } = await supabase.auth.refreshSession()
        if (!expired) return read()
        await supabase.auth.signOut({ scope: 'local' })
        return null
      })
      if (!list) return
      const next = { userId, list: list as Workspace[] }
      // Niente di nuovo, stesso oggetto: evita di ridisegnare tutto a ogni controllo.
      setLoaded((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next))
      setLoadError(null)
    } catch (error) {
      setLoadError(messageOf(error))
    }
  }, [userId])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- lo stato cambia dopo la risposta del server
    void refreshWorkspaces()
  }, [refreshWorkspaces])

  const value = useMemo<SessionCtx>(() => {
    const workspaces = loaded && loaded.userId === userId ? loaded.list : undefined
    const selectWorkspace = (id: string) => {
      localStorage.setItem(ACTIVE_KEY, id)
      setActiveId(id)
    }
    const dropInvite = () => {
      localStorage.removeItem(INVITE_KEY)
      setInviteToken(null)
    }
    return {
      user,
      workspaces,
      workspace: workspaces?.find((w) => w.id === activeId) ?? workspaces?.[0] ?? null,
      loadError,
      inviteToken,
      recovering,
      finishRecovery: () => setRecovering(false),
      dropInvite,
      selectWorkspace,
      refreshWorkspaces,
      createWorkspace: async (name, color) => {
        const id = (await must(supabase.rpc('create_workspace', { ws_name: name, ws_color: color }))) as string
        await refreshWorkspaces()
        selectWorkspace(id)
        return id
      },
      importLegacy: async () => {
        let first: string | null = null
        try {
          for (const [i, company] of readLegacy().entries()) {
            let id = startedWorkspace(company.id)
            // Ripresa dopo un'interruzione: l'azienda può esserci già, con o senza contenuti.
            if (id && (await must(supabase.from('workspaces').select('id').eq('id', id))).length === 0) id = undefined
            if (!id) {
              const color = company.color ?? WORKSPACE_COLORS[i % WORKSPACE_COLORS.length]
              id = (await must(supabase.rpc('create_workspace', { ws_name: company.name, ws_color: color }))) as string
              markStarted(company.id, id)
            }
            const workspace_id = id
            const already = await must(supabase.from('contents').select('id').eq('workspace_id', workspace_id).limit(1))
            if (company.contents.length > 0 && already.length === 0) {
              await must(supabase.from('contents').insert(company.contents.map((c) => ({ ...c, workspace_id }))).select('id'))
            }
            markImported(company.id)
            first ??= id
          }
        } finally {
          // Solo alla fine: appena esiste un'azienda, la pagina che ha avviato l'importazione sparisce.
          await refreshWorkspaces()
          if (first) selectWorkspace(first)
        }
      },
      acceptInvite: async (token) => {
        const id = (await must(supabase.rpc('accept_invite', { invite_token: token }))) as string
        await refreshWorkspaces()
        selectWorkspace(id)
        dropInvite()
      },
      signOut: async () => {
        // "local": esce da questo dispositivo, non da tutti gli altri.
        await supabase.auth.signOut({ scope: 'local' })
      },
    }
  }, [user, userId, loaded, activeId, inviteToken, recovering, loadError, refreshWorkspaces])

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionCtx {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession va usato dentro SessionProvider')
  return ctx
}
