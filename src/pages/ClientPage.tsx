import { useCallback, useEffect, useMemo, useState } from 'react'
import { messageOf, must, supabase } from '../backend'
import { Button, Loading, WorkspaceMark } from '../components/ui'
import { DataContext, type DataCtx } from '../data'
import { useToast } from '../toast'
import type { Comment, Company, Content } from '../types'
import { CalendarPage } from './CalendarPage'

type ClientCalendar = {
  company: Pick<Company, 'id' | 'name' | 'color' | 'logo'>
  contents: Omit<Content, 'assignee_id' | 'reminder_sent_at' | 'created_by' | 'updated_by' | 'created_at' | 'updated_at'>[]
  comments: (Omit<Comment, 'author_id'> & { author: string | null })[]
}

const POLL_MS = 30_000
const VISITOR = 'cliente'
const no = async () => false

/** Il calendario di una sola azienda, aperto dal link e senza account. */
export function ClientPage({ token }: { token: string }) {
  const toast = useToast()
  /** null: il link non è valido o è stato disattivato. */
  const [data, setData] = useState<ClientCalendar | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const next = (await must(supabase.rpc('client_calendar', { link_token: token }))) as ClientCalendar | null
      setData((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next))
      setError(null)
    } catch (e) {
      setError(messageOf(e))
    }
  }, [token])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- lo stato cambia dopo la risposta del server
    void reload()
    const refresh = () => { if (document.visibilityState === 'visible') void reload() }
    const poll = window.setInterval(refresh, POLL_MS)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    return () => {
      window.clearInterval(poll)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [reload])

  const name = data?.company.name
  useEffect(() => {
    if (!name) return
    const before = document.title
    document.title = `${name}, calendario social`
    return () => { document.title = before }
  }, [name])

  // Le stesse schermate di chi ha un account, con i soli poteri del cliente.
  const value = useMemo<DataCtx | null>(() => {
    if (!data) return null
    const send = async (rpc: string, args: object) => {
      let ok = true
      try {
        await must(supabase.rpc(rpc, { link_token: token, ...args }))
      } catch (e) {
        ok = false
        toast(messageOf(e), 'error')
      }
      await reload()
      return ok
    }
    return {
      me: { id: VISITOR, name: 'Cliente', email: '' },
      companies: [{ ...data.company, role: 'client', contact_name: '', client_email: null, reminder_email: null }],
      contents: data.contents.map((c) => ({
        ...c, assignee_id: null, reminder_sent_at: null, created_by: null, updated_by: null, created_at: '', updated_at: '',
      })),
      // Qui l'autore è già un nome: gli id delle persone non escono dal database.
      comments: data.comments.map(({ author, ...c }) => ({ ...c, author_id: author })),
      members: [{ workspace_id: data.company.id, user_id: VISITOR, role: 'client', created_at: '' }],
      profiles: [], invites: [], partnerInvites: [], clientLinks: [], fees: [], incomes: [],
      personName: (author) => author || 'Ex collaboratore',
      reload,
      reviewContent: (content, approve, note = '') => send('client_review', { content, approve, note }),
      addComment: (content, body) => send('client_comment', { content, body }),
      addContents: no, updateContent: no, deleteContent: no, deleteComment: no, revokeInvite: no, revokePartnerInvite: no,
      setRole: no, removePerson: no, newClientLink: no, removeClientLink: no, setFee: no, addIncome: no, updateIncome: no, deleteIncome: no,
      createInvite: () => Promise.reject(new Error('non disponibile')),
      createPartnerInvite: () => Promise.reject(new Error('non disponibile')),
    }
  }, [data, token, reload, toast])

  if (data === undefined) {
    return error
      ? <Loading><div><p className="font-semibold text-ink">{error}</p><Button className="mt-4" onClick={() => void reload()}>Riprova</Button></div></Loading>
      : <Loading />
  }
  if (!data || !value) {
    return <Loading><div><p className="text-lg font-semibold text-ink">Questo link non è più attivo.</p><p className="mt-1">Chiedi a chi segue i tuoi social di mandartene uno nuovo.</p></div></Loading>
  }
  return (
    <DataContext.Provider value={value}>
      <div className="flex h-dvh flex-col">
        <header className="chroma flex items-center gap-3 px-4 py-2.5 md:px-6">
          <WorkspaceMark workspace={data.company} size={36} />
          <p className="min-w-0 truncate bg-chroma pr-1 text-lg font-bold">{data.company.name}</p>
        </header>
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto"><CalendarPage /></main>
      </div>
    </DataContext.Provider>
  )
}
