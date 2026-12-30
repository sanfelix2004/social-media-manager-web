import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { allRows, messageOf, must, supabase } from './backend'
import { canManage } from './lib'
import { useSession } from './session'
import { useToast } from './toast'
import type { Comment, Content, ContentFields, Invite, Member, Person, Profile, Role, Workspace } from './types'

type Data = { contents: Content[]; comments: Comment[]; people: Person[]; invites: Invite[] }

type WorkspaceCtx = Data & {
  workspace: Workspace
  me: Person
  personName: (id: string | null) => string
  addContents: (list: ContentFields[]) => Promise<boolean>
  updateContent: (id: string, patch: Partial<ContentFields>) => Promise<boolean>
  deleteContent: (id: string) => Promise<boolean>
  reviewContent: (id: string, approve: boolean, note?: string) => Promise<boolean>
  addComment: (contentId: string, body: string) => Promise<boolean>
  deleteComment: (id: string) => Promise<boolean>
  createInvite: (role: Invite['role'], label: string) => Promise<Invite>
  revokeInvite: (id: string) => Promise<boolean>
  setRole: (userId: string, role: Role) => Promise<boolean>
  removePerson: (userId: string) => Promise<boolean>
  reload: () => Promise<void>
}

const WorkspaceContext = createContext<WorkspaceCtx | null>(null)
const POLL_MS = 30_000

async function fetchAll(workspaceId: string, userId: string): Promise<Data> {
  const [contents, comments, members, profiles] = await Promise.all([
    allRows<Content>('contents', workspaceId),
    allRows<Comment>('comments', workspaceId),
    must(supabase.from('members').select('*').eq('workspace_id', workspaceId).order('created_at')) as Promise<Member[]>,
    must(supabase.from('profiles').select('*')) as Promise<Profile[]>,
  ])
  const byId = new Map(profiles.map((p) => [p.id, p]))
  const people = members.map((m) => ({
    ...m,
    name: byId.get(m.user_id)?.full_name || byId.get(m.user_id)?.email || 'Senza nome',
    email: byId.get(m.user_id)?.email ?? '',
  }))
  const mine = people.find((p) => p.user_id === userId)
  const invites = mine && canManage(mine.role) ? await allRows<Invite>('invites', workspaceId) : []
  return { contents, comments, people, invites }
}

/** Va montato con key={workspace.id}: cambiare azienda riparte da zero, senza mescolare i dati. */
export function WorkspaceProvider({ workspace, fallback, children }: {
  workspace: Workspace
  fallback: (error: string | null, retry: () => void) => ReactNode
  children: ReactNode
}) {
  const { user, refreshWorkspaces } = useSession()
  const toast = useToast()
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  const userId = user?.id ?? ''
  /** Cresce a ogni scrittura: una lettura partita prima è vecchia e va scartata. */
  const writes = useRef({ count: 0, open: 0 })

  const reload = useCallback(async () => {
    if (writes.current.open > 0) return
    const startedAt = writes.current.count
    try {
      const next = await fetchAll(workspace.id, userId)
      if (writes.current.count !== startedAt) return
      // Rimosso dall'azienda mentre l'app era aperta: si torna all'elenco.
      if (!next.people.some((p) => p.user_id === userId)) return void (await refreshWorkspaces())
      setData(next)
      setError(null)
    } catch (e) {
      setError(messageOf(e))
    }
  }, [workspace.id, userId, refreshWorkspaces])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- lo stato cambia dopo la risposta del server
    void reload()
    let timer = 0
    const soon = () => {
      window.clearTimeout(timer)
      // Anche nome, colore e aziende nuove possono cambiare da un altro dispositivo.
      timer = window.setTimeout(() => { void reload(); void refreshWorkspaces() }, 250)
    }
    const filter = `workspace_id=eq.${workspace.id}`
    const channel = supabase.channel(`workspace-${workspace.id}`)
    for (const table of ['contents', 'comments', 'members']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table, filter }, soon)
    }
    channel.subscribe()
    // Rete di sicurezza se il tempo reale si interrompe (le cancellazioni non passano dal filtro).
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
  }, [workspace.id, reload, refreshWorkspaces])

  const value = useMemo<WorkspaceCtx | null>(() => {
    const me = data?.people.find((p) => p.user_id === userId)
    if (!data || !me) return null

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
    const patchContent = (id: string, patch: Partial<Content>) => (d: Data) => ({
      ...d, contents: d.contents.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    })

    return {
      ...data,
      workspace,
      me,
      reload,
      personName: (id) => data.people.find((p) => p.user_id === id)?.name ?? 'Ex collaboratore',
      addContents: (list) =>
        write(
          () => must(supabase.from('contents').insert(list.map((c) => ({ ...c, workspace_id: workspace.id }))).select()),
          undefined,
          (d, rows) => ({ ...d, contents: [...d.contents, ...(rows as Content[])] }),
        ),
      updateContent: (id, patch) =>
        write(
          async () => {
            const rows = (await must(supabase.from('contents').update(patch).eq('id', id).select())) as Content[]
            // Le regole del database rispondono "zero righe", non un errore.
            if (rows.length === 0) throw { code: 'P0001', message: 'Contenuto eliminato o non modificabile.' }
            return rows[0]
          },
          patchContent(id, patch),
          (d, row) => patchContent(id, row)(d),
        ),
      deleteContent: (id) =>
        write(
          () => must(supabase.from('contents').delete().eq('id', id).select('id')),
          (d) => ({ ...d, contents: d.contents.filter((c) => c.id !== id) }),
          (d) => d,
        ),
      reviewContent: (id, approve, note = '') =>
        write(
          async () => must(supabase.rpc('review_content', { content: id, approve, note })),
          patchContent(id, { status: approve ? 'approved' : 'todo' }),
        ),
      addComment: (contentId, body) =>
        write(
          () => must(supabase.from('comments').insert({ content_id: contentId, body }).select()),
          undefined,
          (d, rows) => ({ ...d, comments: [...d.comments, ...(rows as Comment[])] }),
        ),
      deleteComment: (id) =>
        write(
          () => must(supabase.from('comments').delete().eq('id', id).select('id')),
          (d) => ({ ...d, comments: d.comments.filter((c) => c.id !== id) }),
          (d) => d,
        ),
      createInvite: async (role, label) => {
        const invite = (await must(
          supabase.rpc('create_invite', { ws: workspace.id, invite_role: role, invite_label: label }),
        )) as Invite
        await reload()
        return invite
      },
      revokeInvite: (id) => write(async () => must(supabase.rpc('revoke_invite', { invite_id: id }))),
      setRole: (member, role) =>
        write(async () => must(supabase.rpc('set_member_role', { ws: workspace.id, member, new_role: role }))),
      removePerson: (member) =>
        write(async () => must(supabase.rpc('remove_member', { ws: workspace.id, member }))),
    }
  }, [data, userId, workspace, reload, toast])

  if (!value) return fallback(error, () => void reload())
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace(): WorkspaceCtx {
  const ctx = useContext(WorkspaceContext)
  if (!ctx) throw new Error('useWorkspace va usato dentro WorkspaceProvider')
  return ctx
}
