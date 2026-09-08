import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Session, SupabaseClient, User } from '@supabase/supabase-js'
import {
  createCloudClient,
  readCloudConfig,
  writeCloudConfig,
  type CloudConfig,
  type Org,
} from './lib/cloud'

const ORG_KEY = 'regia-active-org'

type AuthCtx = {
  loading: boolean
  configured: boolean
  client: SupabaseClient | null
  user: User | null
  profileName: string
  orgs: Org[]
  org: Org | null
  error: string | null
  configure: (config: CloudConfig) => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  signUp: (name: string, email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  createOrg: (name: string) => Promise<void>
  joinOrg: (code: string) => Promise<void>
  selectOrg: (id: string | null) => void
}

const AuthContext = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<CloudConfig | null>(() => readCloudConfig())
  const [client, setClient] = useState<SupabaseClient | null>(() =>
    config ? createCloudClient(config) : null,
  )
  const [session, setSession] = useState<Session | null>(null)
  const [orgs, setOrgs] = useState<Org[]>([])
  const [orgId, setOrgId] = useState<string | null>(() => localStorage.getItem(ORG_KEY))
  const [profileName, setProfileName] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const user = session?.user ?? null
  const org = orgId ? orgs.find((o) => o.id === orgId) ?? null : null

  const loadOrgs = useCallback(
    async (sb: SupabaseClient, uid: string) => {
      const { data: profile } = await sb.from('profiles').select('full_name').eq('id', uid).maybeSingle()
      setProfileName((profile?.full_name as string | undefined) || '')
      const { data: rows, error: membershipError } = await sb
        .from('memberships')
        .select('org_id, organizations ( id, name, invite_code )')
        .eq('user_id', uid)
      if (membershipError) throw membershipError
      const list: Org[] = []
      for (const row of rows ?? []) {
        const o = row.organizations as unknown as Org | Org[] | null
        const item = Array.isArray(o) ? o[0] : o
        if (item?.id) list.push({ id: item.id, name: item.name, invite_code: item.invite_code })
      }
      setOrgs(list)
      const saved = localStorage.getItem(ORG_KEY)
      if (saved && list.some((x) => x.id === saved)) setOrgId(saved)
      else if (list[0]) {
        setOrgId(list[0].id)
        localStorage.setItem(ORG_KEY, list[0].id)
      } else setOrgId(null)
    },
    [],
  )

  useEffect(() => {
    if (!client) {
      setLoading(false)
      return
    }
    let alive = true
    client.auth.getSession().then(async ({ data }) => {
      if (!alive) return
      setSession(data.session)
      if (data.session?.user) {
        try {
          await loadOrgs(client, data.session.user.id)
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Impossibile caricare le organizzazioni')
        }
      }
      setLoading(false)
    })
    const { data: sub } = client.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      if (next?.user) {
        void loadOrgs(client, next.user.id)
      } else {
        setOrgs([])
        setOrgId(null)
        setProfileName('')
      }
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [client, loadOrgs])

  const value = useMemo<AuthCtx>(() => {
    return {
      loading,
      configured: Boolean(config && client),
      client,
      user,
      profileName,
      orgs,
      org,
      error,
      configure: async (next) => {
        setError(null)
        writeCloudConfig(next)
        setConfig(next)
        setClient(createCloudClient(next))
        setLoading(true)
      },
      signIn: async (email, password) => {
        if (!client) throw new Error('Cloud non configurato')
        setError(null)
        const { error: err } = await client.auth.signInWithPassword({ email, password })
        if (err) throw err
      },
      signUp: async (name, email, password) => {
        if (!client) throw new Error('Cloud non configurato')
        setError(null)
        const { data, error: err } = await client.auth.signUp({
          email,
          password,
          options: { data: { full_name: name } },
        })
        if (err) throw err
        if (!data.session) {
          throw new Error(
            'Account creato. Se non accedi in automatico, spegni “Confirm email” in Supabase → Authentication.',
          )
        }
      },
      signOut: async () => {
        if (!client) return
        await client.auth.signOut()
        localStorage.removeItem(ORG_KEY)
        setOrgs([])
        setOrgId(null)
      },
      createOrg: async (name) => {
        if (!client) throw new Error('Cloud non configurato')
        setError(null)
        const { data, error: err } = await client.rpc('create_organization', { org_name: name })
        if (err) throw err
        const created = data as Org
        setOrgs((prev) => [...prev, created])
        setOrgId(created.id)
        localStorage.setItem(ORG_KEY, created.id)
      },
      joinOrg: async (code) => {
        if (!client) throw new Error('Cloud non configurato')
        setError(null)
        const { data, error: err } = await client.rpc('join_organization', { code })
        if (err) throw err
        const joined = data as Org
        setOrgs((prev) => (prev.some((o) => o.id === joined.id) ? prev : [...prev, joined]))
        setOrgId(joined.id)
        localStorage.setItem(ORG_KEY, joined.id)
      },
      selectOrg: (id) => {
        setOrgId(id)
        if (id) localStorage.setItem(ORG_KEY, id)
        else localStorage.removeItem(ORG_KEY)
      },
    }
  }, [client, config, error, loading, org, orgs, profileName, user])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthCtx {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
