import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { allRows, messageOf, must, supabase } from './backend'
import { useSession } from './session'
import { useToast } from './toast'
import type {
  ClientLink, Comment, Company, Content, ContentFields, Every, Fee, Income, IncomeFields, Invite, Member, PartnerInvite, Person, Profile, Role,
} from './types'

/** Tutto quello che posso vedere, di tutte le aziende: le regole del database scelgono le righe. */
type Data = {
  contents: Content[]
  comments: Comment[]
  members: Member[]
  profiles: Profile[]
  invites: Invite[]
  /** Solo quelli creati da me. */
  partnerInvites: PartnerInvite[]
  /** Solo delle aziende che gestisco. */
  clientLinks: ClientLink[]
  fees: Fee[]
  incomes: Income[]
}
type NewContent = ContentFields & { workspace_id: string }

export type DataCtx = Data & {
  me: { id: string; name: string; email: string }
  companies: Company[]
  personName: (id: string | null) => string
  addContents: (list: NewContent[]) => Promise<boolean>
  updateContent: (id: string, patch: Partial<ContentFields>) => Promise<boolean>
  deleteContent: (id: string) => Promise<boolean>
  reviewContent: (id: string, approve: boolean, note?: string) => Promise<boolean>
  addComment: (contentId: string, body: string) => Promise<boolean>
  deleteComment: (id: string) => Promise<boolean>
  createInvite: (companyId: string, role: Invite['role'], label: string) => Promise<Invite>
  revokeInvite: (id: string) => Promise<boolean>
  createPartnerInvite: (label: string) => Promise<PartnerInvite>
  revokePartnerInvite: (id: string) => Promise<boolean>
  setRole: (companyId: string, userId: string, role: Role) => Promise<boolean>
  removePerson: (companyId: string, userId: string) => Promise<boolean>
  /** Se il link c'è già lo cambia, e il vecchio smette di funzionare. */
  newClientLink: (companyId: string) => Promise<boolean>
  removeClientLink: (companyId: string) => Promise<boolean>
  /** null: il compenso finisce, le scadenze già passate restano. */
  setFee: (companyId: string, fee: { amount_cents: number; every: Every; first_due: string } | null) => Promise<boolean>
  addIncome: (income: IncomeFields) => Promise<boolean>
  updateIncome: (id: string, patch: Partial<Omit<IncomeFields, 'workspace_id'>>) => Promise<boolean>
  deleteIncome: (id: string) => Promise<boolean>
  reload: () => Promise<void>
}

export const DataContext = createContext<DataCtx | null>(null)
const POLL_MS = 30_000
const TABLES = ['contents', 'comments', 'members', 'fees', 'incomes']

async function fetchAll(): Promise<Data> {
  const [contents, comments, members, profiles, invites, partnerInvites, clientLinks, fees, incomes] = await Promise.all([
    allRows<Content>('contents'),
    allRows<Comment>('comments'),
    allRows<Member>('members', 'workspace_id', 'user_id'),
    allRows<Profile>('profiles'),
    allRows<Invite>('invites'),
    allRows<PartnerInvite>('partner_invites'),
    allRows<ClientLink>('client_links', 'workspace_id'),
    allRows<Fee>('fees', 'workspace_id'),
    allRows<Income>('incomes'),
  ])
  return { contents, comments, members, profiles, invites, partnerInvites, clientLinks, fees, incomes }
}

export function DataProvider({ fallback, children }: {
  fallback: (error: string | null, retry: () => void) => ReactNode
  children: ReactNode
}) {
  const { user, workspaces, refreshWorkspaces } = useSession()
  const toast = useToast()
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  const userId = user?.id ?? ''
  const listed = (workspaces ?? []).map((w) => w.id).sort().join()
  /** Cresce a ogni scrittura: una lettura partita prima è vecchia e va scartata. */
  const writes = useRef({ count: 0, open: 0 })

  const reload = useCallback(async () => {
    if (writes.current.open > 0) return
    const startedAt = writes.current.count
    try {
      const next = await fetchAll()
      if (writes.current.count !== startedAt) return
      setData(next)
      setError(null)
      // Entrato o rimosso da un'azienda mentre l'app era aperta: si aggiorna anche l'elenco.
      const mine = next.members.filter((m) => m.user_id === userId).map((m) => m.workspace_id).sort().join()
      if (mine !== listed) await refreshWorkspaces()
    } catch (e) {
      setError(messageOf(e))
    }
  }, [userId, listed, refreshWorkspaces])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- lo stato cambia dopo la risposta del server
    void reload()
    let timer = 0
    const soon = () => {
      window.clearTimeout(timer)
      // Anche nome, colore e logo possono cambiare da un altro dispositivo.
      timer = window.setTimeout(() => { void reload(); void refreshWorkspaces() }, 250)
    }
    const channel = supabase.channel('regia')
    for (const table of TABLES) channel.on('postgres_changes', { event: '*', schema: 'public', table }, soon)
    channel.subscribe()
    // Rete di sicurezza se il tempo reale si interrompe.
    const poll = window.setInterval(() => document.visibilityState === 'visible' && soon(), POLL_MS)
    const onVisible = () => document.visibilityState === 'visible' && soon()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', soon)
    return () => {
      window.clearTimeout(timer)
      window.clearInterval(poll)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', soon)
      void supabase.removeChannel(channel)
    }
  }, [reload, refreshWorkspaces])

  const value = useMemo<DataCtx | null>(() => {
    if (!data) return null
    const names = new Map(data.profiles.map((p) => [p.id, p.full_name || p.email || 'Senza nome']))
    const roles = new Map(data.members.filter((m) => m.user_id === userId).map((m) => [m.workspace_id, m.role]))
    const email = data.profiles.find((p) => p.id === userId)?.email ?? ''

    /** Mostra subito la modifica, poi la scrive; se fallisce avvisa e rilegge lo stato vero. */
    async function write<T>(run: () => Promise<T>, optimistic?: (d: Data) => Data, settle?: (d: Data, result: T) => Data) {
      writes.current.count += 1
      writes.current.open += 1
      if (optimistic) setData((d) => d && optimistic(d))
      let ok = true
      try {
        const result = await run()
        if (settle) setData((d) => d && settle(d, result))
      } catch (e) {
        ok = false
        toast(messageOf(e), 'error')
      }
      writes.current.count += 1
      writes.current.open -= 1
      if (!ok || !settle) await reload()
      return ok
    }

    type Rows = 'contents' | 'comments' | 'incomes'
    const patched = (table: Rows, id: string, patch: object) => (d: Data) =>
      ({ ...d, [table]: d[table].map((row) => (row.id === id ? { ...row, ...patch } : row)) }) as Data
    const insert = (table: Rows, rows: object | object[]) =>
      write(
        () => must(supabase.from(table).insert(rows).select()),
        undefined,
        (d, made) => ({ ...d, [table]: [...d[table], ...(made as object[])] }) as Data,
      )
    const update = (table: Rows, id: string, patch: object) =>
      write(
        async () => {
          const rows = await must(supabase.from(table).update(patch).eq('id', id).select())
          // Le regole del database rispondono "zero righe", non un errore.
          if (rows.length === 0) throw { code: 'P0001', message: 'Non c’è più o non puoi modificarlo.' }
          return rows[0] as object
        },
        patched(table, id, patch),
        (d, row) => patched(table, id, row)(d),
      )
    const remove = (table: Rows, id: string) =>
      write(
        () => must(supabase.from(table).delete().eq('id', id).select('id')),
        (d) => ({ ...d, [table]: d[table].filter((row) => row.id !== id) }) as Data,
        (d) => d,
      )
    const call = (name: string, args: object) => write(async () => must(supabase.rpc(name, args)))

    return {
      ...data,
      me: { id: userId, name: names.get(userId) ?? '', email },
      companies: (workspaces ?? []).flatMap((w) => {
        const role = roles.get(w.id)
        return role ? [{ ...w, role }] : []
      }),
      personName: (id) => (id && names.get(id)) || 'Ex collaboratore',
      reload,
      addContents: (list) => insert('contents', list),
      updateContent: (id, patch) => update('contents', id, patch),
      deleteContent: (id) => remove('contents', id),
      reviewContent: (id, approve, note = '') =>
        write(
          async () => must(supabase.rpc('review_content', { content: id, approve, note })),
          patched('contents', id, { status: approve ? 'approved' : 'todo' }),
        ),
      addComment: (content_id, body) => insert('comments', { content_id, body }),
      deleteComment: (id) => remove('comments', id),
      createInvite: async (ws, invite_role, invite_label) => {
        const invite = (await must(supabase.rpc('create_invite', { ws, invite_role, invite_label }))) as Invite
        await reload()
        return invite
      },
      revokeInvite: (id) => call('revoke_invite', { invite_id: id }),
      createPartnerInvite: async (invite_label) => {
        const invite = (await must(supabase.rpc('create_partner_invite', { invite_label }))) as PartnerInvite
        await reload()
        return invite
      },
      revokePartnerInvite: (id) => call('revoke_partner_invite', { invite_id: id }),
      setRole: (ws, member, new_role) => call('set_member_role', { ws, member, new_role }),
      removePerson: (ws, member) => call('remove_member', { ws, member }),
      newClientLink: (ws) => call('new_client_link', { ws }),
      removeClientLink: (ws) => call('remove_client_link', { ws }),
      setFee: (ws, fee) =>
        call('set_fee', { ws, cents: fee?.amount_cents ?? null, every: fee?.every ?? null, first_due: fee?.first_due ?? null }),
      addIncome: (income) => insert('incomes', income),
      updateIncome: (id, patch) => update('incomes', id, patch),
      deleteIncome: (id) => remove('incomes', id),
    }
  }, [data, userId, workspaces, reload, toast])

  if (!value) return fallback(error, () => void reload())
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData(): DataCtx {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData va usato dentro DataProvider')
  return ctx
}

// ─── Una sola azienda ───

type CompanyCtx = {
  company: Company
  /** Io in questa azienda. */
  me: Person
  people: Person[]
}

const CompanyContext = createContext<CompanyCtx | null>(null)

/** I pannelli qui dentro lavorano sull'azienda `company`, senza sapere delle altre. */
export function CompanyScope({ company, children }: { company: Company; children: ReactNode }) {
  const { members, profiles, me } = useData()
  const value = useMemo<CompanyCtx | null>(() => {
    const byId = new Map(profiles.map((p) => [p.id, p]))
    const people = members
      .filter((m) => m.workspace_id === company.id)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((m) => {
        const profile = byId.get(m.user_id)
        return { ...m, name: profile?.full_name || profile?.email || 'Senza nome', email: profile?.email ?? '' }
      })
    const mine = people.find((p) => p.user_id === me.id)
    return mine ? { company, people, me: mine } : null
  }, [company, members, profiles, me.id])
  return value ? <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider> : null
}

export function useCompany(): CompanyCtx {
  const ctx = useContext(CompanyContext)
  if (!ctx) throw new Error('useCompany va usato dentro CompanyScope')
  return ctx
}
