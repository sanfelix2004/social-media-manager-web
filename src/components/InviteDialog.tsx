import { Check, Copy, Mail, MessageCircle, Share2 } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { messageOf } from '../backend'
import { ROLE_META } from '../lib'
import { inviteLink } from '../session'
import type { Invite } from '../types'
import { useCompany, useData } from '../data'
import { Button, Dialog, DialogHeader, FormError, TextField } from './ui'

const looksLikeEmail = (s: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)

/** Senza `existing` crea l'invito; con `existing` apre direttamente la condivisione. */
export function InviteDialog({ existing, onClose }: { existing?: Invite; onClose: () => void }) {
  const { company, me } = useCompany()
  const { createInvite } = useData()
  const [invite, setInvite] = useState(existing ?? null)
  const [role, setRole] = useState<Invite['role']>('editor')
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const roles: Invite['role'][] = me.role === 'owner' ? ['editor', 'client', 'admin'] : ['editor', 'client']

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      setInvite(await createInvite(company.id, role, label))
    } catch (err) {
      setError(messageOf(err))
    }
    setBusy(false)
  }

  const title = invite ? 'Manda l’invito' : 'Invita una persona'
  return (
    <Dialog label={title} onClose={onClose}>
      <DialogHeader title={title} onClose={onClose} />
      {invite ? (
        <ShareInvite invite={invite} subject={`Invito al calendario di ${company.name}`}
          intro={`Ti invito su Regia, il calendario social di ${company.name}. Entra da qui:`} onClose={onClose} />
      ) : (
        <form onSubmit={submit} className="space-y-5 px-5 pb-5">
          <TextField label="Nome o email" required maxLength={120} data-autofocus autoComplete="off" value={label} onChange={(e) => setLabel(e.target.value)}
            placeholder="Es. Giulia, montaggio video" hint="Ti serve per riconoscere l’invito nell’elenco." />
          <fieldset>
            <legend className="mb-1 text-sm font-semibold">Cosa potrà fare</legend>
            <div className="space-y-2">
              {roles.map((r) => (
                <label key={r} className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 ${role === r ? 'border-ink ring-1 ring-ink' : 'border-[#b9c4bd] hover:bg-wash'}`}>
                  <input type="radio" name="role" className="mt-1 size-4 accent-ink" checked={role === r} onChange={() => setRole(r)} />
                  <span><span className="block font-semibold">{ROLE_META[r].label}</span><span className="text-sm text-soft">{ROLE_META[r].can}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          <FormError>{error}</FormError>
          <Button type="submit" look="main" className="w-full" disabled={busy || !label.trim()}>{busy ? 'Creo…' : 'Crea invito'}</Button>
        </form>
      )}
    </Dialog>
  )
}

export function ShareInvite({ invite, subject, intro, onClose }: {
  invite: { token: string; label: string }
  subject: string
  intro: string
  onClose: () => void
}) {
  return (
    <div className="space-y-4 px-5 pb-5">
      <p>Manda questo link a <span className="font-semibold">{invite.label || 'chi vuoi invitare'}</span>. Vale per una persona sola e scade tra 7 giorni dalla creazione.</p>
      <ShareLink link={inviteLink(invite.token)} subject={subject} intro={intro} to={looksLikeEmail(invite.label) ? invite.label : ''} />
      <Button look="quiet" className="w-full" onClick={onClose}>Fatto</Button>
    </div>
  )
}

export function ShareLink({ link, subject, intro, to = '' }: { link: string; subject: string; intro: string; to?: string }) {
  const [copied, setCopied] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const message = `${intro}\n${link}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      field.current?.select()
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <input ref={field} aria-label="Link da mandare" readOnly value={link} onFocus={(e) => e.target.select()} className="field" />
        <Button look="main" onClick={() => void copy()}>{copied ? <><Check size={17} /> Copiato</> : <><Copy size={17} /> Copia</>}</Button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <a className="btn btn-go" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(message)}`}><MessageCircle size={17} /> WhatsApp</a>
        <a className="btn btn-plain" href={`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`}><Mail size={17} /> Email</a>
        {'share' in navigator ? (
          <Button className="sm:col-span-2" onClick={() => void navigator.share({ title: subject, text: intro, url: link }).catch(() => {})}><Share2 size={17} /> Altre app</Button>
        ) : null}
      </div>
    </div>
  )
}
