import { differenceInCalendarDays, parseISO } from 'date-fns'
import { UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { messageOf } from '../backend'
import { ShareInvite } from '../components/InviteDialog'
import { Avatar, Button, Dialog, DialogHeader, FormError, TextField } from '../components/ui'
import { useData } from '../data'
import { useToast } from '../toast'
import type { PartnerInvite } from '../types'

/** Gli altri titolari delle mie aziende, e il link unico per aggiungerne uno. */
export function PartnersSection() {
  const { companies, members, me, personName, partnerInvites, removePerson, revokePartnerInvite } = useData()
  const toast = useToast()
  const [dialog, setDialog] = useState<{ existing?: PartnerInvite } | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [now] = useState(() => Date.now())

  const mine = companies.filter((c) => c.role === 'owner')
  const shared = new Map<string, string[]>()
  for (const m of members) {
    if (m.role !== 'owner' || m.user_id === me.id || !mine.some((c) => c.id === m.workspace_id)) continue
    shared.set(m.user_id, [...(shared.get(m.user_id) ?? []), m.workspace_id])
  }
  const waiting = partnerInvites.filter((i) => !i.accepted_at && !i.revoked_at && Date.parse(i.expires_at) > now)
  const names = (ids: string[]) => mine.filter((c) => ids.includes(c.id)).map((c) => c.name).join(', ')

  async function removeEverywhere(id: string) {
    setRemoving(null)
    let ok = true
    for (const companyId of shared.get(id) ?? []) ok = (await removePerson(companyId, id)) && ok
    if (ok) toast(`${personName(id)} non è più tuo socio`)
  }

  return (
    <section className="mt-10">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg">Soci</h2>
        <Button onClick={() => setDialog({})}><UserPlus size={18} /> Invita un socio</Button>
      </div>
      {shared.size === 0 && waiting.length === 0 ? (
        <p className="max-w-2xl text-soft">Un socio è titolare come te di tutte le tue aziende: modifica tutto e vede gli incassi. Clienti e collaboratori si invitano dalla scheda di ogni azienda.</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {[...shared].map(([id, ids]) => (
            <li key={id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
              <Avatar id={id} name={personName(id)} size={40} />
              <div className="min-w-0 flex-1 basis-48">
                <p className="truncate font-semibold">{personName(id)}</p>
                <p className="text-sm text-soft">{ids.length === mine.length ? 'Titolare di tutte le tue aziende' : `Titolare di ${names(ids)}`}</p>
              </div>
              <Button look="quiet" onClick={() => setRemoving(id)}>Rimuovi</Button>
            </li>
          ))}
          {waiting.map((i) => {
            const left = differenceInCalendarDays(parseISO(i.expires_at), new Date())
            return (
              <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="truncate font-semibold">{i.label || 'Senza nome'}</p>
                  <p className="text-sm text-soft">Invito in attesa, {left <= 0 ? 'scade oggi' : left === 1 ? 'scade domani' : `scade tra ${left} giorni`}</p>
                </div>
                <Button onClick={() => setDialog({ existing: i })}>Manda di nuovo</Button>
                <Button look="quiet" onClick={() => void revokePartnerInvite(i.id).then((ok) => ok && toast('Invito annullato'))}>Annulla invito</Button>
              </li>
            )
          })}
        </ul>
      )}
      {dialog ? <PartnerDialog existing={dialog.existing} companies={mine.map((c) => c.name)} onClose={() => setDialog(null)} /> : null}
      {removing ? (
        <Dialog label="Rimuovi socio" onClose={() => setRemoving(null)}>
          <DialogHeader title={`Rimuovere ${personName(removing)}?`} onClose={() => setRemoving(null)} />
          <div className="space-y-5 px-5 pb-5">
            <p>Non vedrà più {names(shared.get(removing) ?? [])}. I contenuti che ha creato restano.</p>
            <div className="flex justify-end gap-2">
              <Button data-autofocus onClick={() => setRemoving(null)}>Annulla</Button>
              <Button look="alarm" onClick={() => void removeEverywhere(removing)}>Rimuovi</Button>
            </div>
          </div>
        </Dialog>
      ) : null}
    </section>
  )
}

function PartnerDialog({ existing, companies, onClose }: { existing?: PartnerInvite; companies: string[]; onClose: () => void }) {
  const { createPartnerInvite } = useData()
  const [invite, setInvite] = useState(existing ?? null)
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      setInvite(await createPartnerInvite(label))
    } catch (err) {
      setError(messageOf(err))
    }
    setBusy(false)
  }

  const title = invite ? 'Manda il link al socio' : 'Invita un socio'
  return (
    <Dialog label={title} onClose={onClose}>
      <DialogHeader title={title} onClose={onClose} />
      {invite ? (
        <ShareInvite invite={invite} subject="Entra come socio su Regia" intro="Entra come socio su Regia, il calendario social delle nostre aziende. Apri da qui:" onClose={onClose} />
      ) : (
        <form onSubmit={submit} className="space-y-5 px-5 pb-5">
          <p>Chi apre il link diventa titolare come te di <span className="font-semibold">{companies.join(', ')}</span>.</p>
          <p className="rounded-md bg-alarm-wash p-3">Vedrà gli incassi e potrà eliminare le aziende o rimuovere anche te. Mandalo solo a una persona di cui ti fidi, mai a un cliente.</p>
          <TextField label="Nome del socio" required maxLength={120} data-autofocus autoComplete="off" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Es. Giulia" />
          <FormError>{error}</FormError>
          <Button type="submit" look="main" className="w-full" disabled={busy || !label.trim()}>{busy ? 'Creo…' : 'Crea il link'}</Button>
        </form>
      )}
    </Dialog>
  )
}
