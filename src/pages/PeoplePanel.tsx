import { differenceInCalendarDays, parseISO } from 'date-fns'
import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import { InviteDialog } from '../components/InviteDialog'
import { ClientLinkSection } from './ClientLinkSection'
import { Avatar, Button, Dialog, DialogHeader } from '../components/ui'
import { messageOf } from '../backend'
import { canManage, ROLE_META } from '../lib'
import { useToast } from '../toast'
import type { Invite, Person, Role } from '../types'
import { useCompany, useData } from '../data'

export function PeoplePanel() {
  const { company, me, people } = useCompany()
  const { invites, setRole, removePerson, revokeInvite, createInvite } = useData()
  const toast = useToast()
  const [dialog, setDialog] = useState<{ existing?: Invite } | null>(null)
  const [removing, setRemoving] = useState<Person | null>(null)
  const [now] = useState(() => Date.now())
  const manager = canManage(me.role)
  const waiting = invites.filter((i) => i.workspace_id === company.id && !i.accepted_at && !i.revoked_at).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const owners = people.filter((p) => p.role === 'owner').length

  // Stesse regole del database: qui servono solo a non mostrare comandi che verrebbero rifiutati.
  const manageable = (p: Person) => me.role === 'owner' || (me.role === 'admin' && !canManage(p.role))
  const assignable = (p: Person): Role[] =>
    me.role === 'owner' ? (p.role === 'owner' && owners === 1 ? ['owner'] : ['owner', 'admin', 'editor', 'client']) : ['editor', 'client']

  async function changeRole(p: Person, role: Role) {
    if (await setRole(company.id, p.user_id, role)) toast(`${p.name} ora è ${ROLE_META[role].label.toLowerCase()}`)
  }

  async function renew(invite: Invite) {
    try {
      const fresh = await createInvite(company.id, invite.role, invite.label)
      await revokeInvite(invite.id)
      setDialog({ existing: fresh })
    } catch (error) {
      toast(messageOf(error), 'error')
    }
  }

  return (
    <div className="w-full max-w-4xl">
      {manager ? <ClientLinkSection /> : null}
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg">Chi vede questo calendario</h2>
        {manager ? <Button look="main" onClick={() => setDialog({})}><UserPlus size={18} /> Invita una persona</Button> : null}
      </header>

      <ul className="divide-y divide-line border-y border-line">
        {people.map((p) => (
          <li key={p.user_id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
            <Avatar id={p.user_id} name={p.name} size={40} />
            <div className="min-w-0 flex-1 basis-40">
              <p className="truncate font-semibold">{p.name}{p.user_id === me.user_id ? ' (tu)' : ''}</p>
              <p className="truncate text-sm text-soft">{p.email}</p>
            </div>
            {manageable(p) && assignable(p).length > 1 ? (
              <select aria-label={`Ruolo di ${p.name}`} className="field w-44" value={p.role} onChange={(e) => void changeRole(p, e.target.value as Role)}>
                {assignable(p).map((r) => <option key={r} value={r}>{ROLE_META[r].label}</option>)}
              </select>
            ) : <p className="font-semibold sm:w-44 sm:px-3">{ROLE_META[p.role].label}</p>}
            <div className="w-24 text-right">
              {manageable(p) && p.user_id !== me.user_id ? <Button look="quiet" onClick={() => setRemoving(p)}>Rimuovi</Button> : null}
            </div>
          </li>
        ))}
      </ul>

      {manager ? (
        <section className="mt-10">
          <h2 className="mb-3 text-lg">Inviti in attesa</h2>
          {waiting.length === 0 ? <p className="text-soft">Nessun invito in attesa. Chi inviti compare qui finché non entra.</p> : (
            <ul className="divide-y divide-line border-y border-line">
              {waiting.map((i) => {
                const left = differenceInCalendarDays(parseISO(i.expires_at), new Date())
                const expired = Date.parse(i.expires_at) <= now
                const allowed = me.role === 'owner' || i.role !== 'admin'
                return (
                  <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="truncate font-semibold">{i.label || 'Senza nome'}</p>
                      <p className={`text-sm ${expired ? 'font-semibold text-alarm' : 'text-soft'}`}>
                        {ROLE_META[i.role].label}, {expired ? 'scaduto' : left <= 0 ? 'scade oggi' : left === 1 ? 'scade domani' : `scade tra ${left} giorni`}
                      </p>
                    </div>
                    {expired ? (allowed ? <Button onClick={() => void renew(i)}>Rinnova</Button> : null) : <Button onClick={() => setDialog({ existing: i })}>Manda di nuovo</Button>}
                    <Button look="quiet" onClick={() => void revokeInvite(i.id).then((ok) => ok && toast('Invito annullato'))}>Annulla invito</Button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      ) : null}

      <section className="mt-10">
        <h2 className="mb-3 text-lg">Chi può fare cosa</h2>
        <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {(Object.keys(ROLE_META) as Role[]).map((r) => (
            <div key={r}><dt className="font-semibold">{ROLE_META[r].label}</dt><dd className="text-soft">{ROLE_META[r].can}</dd></div>
          ))}
        </dl>
      </section>

      {dialog ? <InviteDialog key={dialog.existing?.id ?? 'new'} existing={dialog.existing} onClose={() => setDialog(null)} /> : null}
      {removing ? (
        <Dialog label="Rimuovi persona" onClose={() => setRemoving(null)}>
          <DialogHeader title={`Rimuovere ${removing.name}?`} onClose={() => setRemoving(null)} />
          <div className="space-y-5 px-5 pb-5">
            <p>Non vedrà più il calendario di {company.name}. I contenuti che ha creato restano; quelli assegnati a questa persona tornano senza assegnatario.</p>
            <div className="flex justify-end gap-2">
              <Button data-autofocus onClick={() => setRemoving(null)}>Annulla</Button>
              <Button look="alarm" onClick={() => {
                const p = removing
                setRemoving(null)
                void removePerson(company.id, p.user_id).then((ok) => ok && toast(`${p.name} non fa più parte dell’azienda`))
              }}>Rimuovi</Button>
            </div>
          </div>
        </Dialog>
      ) : null}
    </div>
  )
}
