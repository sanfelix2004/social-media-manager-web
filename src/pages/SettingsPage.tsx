import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { messageOf, must, sendTestReminder, supabase } from '../backend'
import { ColorPicker } from '../components/CreateWorkspaceForm'
import { Button, TextField } from '../components/ui'
import { canEdit, canManage } from '../lib'
import { contentCount, legacySummary, markImported, readLegacy } from '../legacy'
import { useSession } from '../session'
import { useToast } from '../toast'
import { useWorkspace } from '../workspace'

export function SettingsPage() {
  const { me } = useWorkspace()
  return (
    <div className="w-full max-w-2xl px-4 pt-4 pb-12 md:px-6">
      <h1 className="mb-6 text-2xl md:text-[2rem]">Impostazioni</h1>
      <ProfileForm />
      {canManage(me.role) ? <WorkspaceForm /> : null}
      {canEdit(me.role) ? <LegacyImport /> : null}
      <LeaveZone />
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="border-t border-line py-6"><h2 className="mb-4 text-lg">{title}</h2>{children}</section>
}

function ProfileForm() {
  const { me, reload } = useWorkspace()
  const toast = useToast()
  const [name, setName] = useState(me.name)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await must(supabase.from('profiles').update({ full_name: name.trim() }).eq('id', me.user_id).select('id'))
      await reload()
      toast('Nome salvato')
    } catch (error) {
      toast(messageOf(error), 'error')
    }
    setBusy(false)
  }

  return (
    <Section title="Il tuo profilo">
      <form onSubmit={submit} className="space-y-4">
        <TextField label="Nome" required maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} hint="È il nome che vedono i colleghi." />
        <TextField label="Email" value={me.email} disabled readOnly />
        <Button type="submit" disabled={busy || !name.trim() || name.trim() === me.name}>Salva nome</Button>
      </form>
    </Section>
  )
}

function WorkspaceForm() {
  const { workspace } = useWorkspace()
  const { refreshWorkspaces } = useSession()
  const toast = useToast()
  const [name, setName] = useState(workspace.name)
  const [color, setColor] = useState(workspace.color)
  const [email, setEmail] = useState(workspace.reminder_email ?? '')
  const [clientEmail, setClientEmail] = useState(workspace.client_email ?? '')
  const [active, setActive] = useState<boolean>()
  const [busy, setBusy] = useState(false)
  const changed = name.trim() !== workspace.name || color !== workspace.color
    || email.trim() !== (workspace.reminder_email ?? '') || clientEmail.trim() !== (workspace.client_email ?? '')

  useEffect(() => {
    let current = true
    must(supabase.rpc('reminders_active', { ws: workspace.id })).then(
      (value) => { if (current) setActive(Boolean(value)) },
      () => undefined,
    )
    return () => { current = false }
  }, [workspace.id])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await must(supabase.from('workspaces').update({
        name: name.trim(), color, reminder_email: email.trim() || null, client_email: clientEmail.trim() || null,
      }).eq('id', workspace.id).select('id'))
      await refreshWorkspaces()
      toast('Azienda aggiornata')
    } catch (error) {
      toast(messageOf(error), 'error')
    }
    setBusy(false)
  }

  async function test() {
    setBusy(true)
    try {
      await sendTestReminder(workspace.id)
      toast(`Email di prova inviata a ${workspace.reminder_email}`)
    } catch (error) {
      toast(messageOf(error), 'error')
    }
    setBusy(false)
  }

  return (
    <Section title="Azienda">
      <form onSubmit={submit} className="space-y-4">
        <TextField label="Nome dell’azienda" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <ColorPicker value={color} onChange={setColor} />
        <TextField label="La tua email per i promemoria" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Vuoto: non ricevi promemoria" />
        <TextField label="Email del cliente" type="email" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} placeholder="Vuoto: il cliente non riceve niente"
          hint="Due ore prima di ogni uscita parte una sola email a tutti e due, con titolo, orario e piattaforme. Ognuno vede l’indirizzo dell’altro. I contenuti già pubblicati non vengono ricordati." />
        {active === false ? (
          <p className="rounded-md bg-wash px-3 py-2 text-sm">I promemoria via email non sono attivi per questa azienda. Chiedi a chi gestisce Regia.</p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" look="main" disabled={busy || !changed || !name.trim()}>Salva azienda</Button>
          <Button onClick={() => void test()} disabled={busy || changed || !active || !workspace.reminder_email}>Manda una prova a te</Button>
        </div>
      </form>
    </Section>
  )
}

function LegacyImport() {
  const { workspace, addContents } = useWorkspace()
  const { importLegacy } = useSession()
  const toast = useToast()
  const [companies, setCompanies] = useState(readLegacy)
  const [busy, setBusy] = useState(false)
  if (companies.length === 0) return null

  async function bringAll() {
    setBusy(true)
    try {
      await importLegacy()
      toast(`Importate ${legacySummary(companies)}`)
    } catch (error) {
      toast(messageOf(error), 'error')
    }
    setCompanies(readLegacy())
    setBusy(false)
  }

  return (
    <Section title="Aziende rimaste in questo browser">
      <p className="mb-4">La vecchia versione di Regia salvava i calendari solo qui. Importale tutte, ognuna con il suo calendario, oppure aggiungi i contenuti di una sola a {workspace.name}.</p>
      <Button look="main" className="mb-4" disabled={busy} onClick={() => void bringAll()}>{busy ? 'Importo…' : 'Importa tutto'}</Button>
      <ul className="space-y-2">
        {companies.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 rounded-md bg-wash p-3">
            <span className="min-w-0"><span className="font-semibold [overflow-wrap:anywhere]">{c.name}</span>: {contentCount(c.contents.length)}</span>
            <Button disabled={busy || c.contents.length === 0} onClick={() => {
              setBusy(true)
              void addContents(c.contents).then((ok) => {
                setBusy(false)
                if (!ok) return
                markImported(c.id)
                setCompanies(readLegacy())
                toast(`Importati da ${c.name}`)
              })
            }}>Aggiungi qui</Button>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function LeaveZone() {
  const { workspace, me, people, removePerson } = useWorkspace()
  const { refreshWorkspaces } = useSession()
  const toast = useToast()
  const [step, setStep] = useState<'leave' | 'delete' | null>(null)
  const [typed, setTyped] = useState('')
  const onlyOwner = me.role === 'owner' && people.filter((p) => p.role === 'owner').length === 1

  async function destroy(e: FormEvent) {
    e.preventDefault()
    try {
      const gone = await must(supabase.from('workspaces').delete().eq('id', workspace.id).select('id'))
      if (gone.length === 0) throw { code: '42501' }
      toast(`${workspace.name} eliminata`)
      await refreshWorkspaces()
    } catch (error) {
      toast(messageOf(error), 'error')
    }
  }

  return (
    <Section title="Uscire o eliminare">
      {step === 'delete' ? (
        <form onSubmit={destroy} className="space-y-4">
          <p>Si cancellano calendario, commenti e accessi di tutte le persone. Non si può annullare.</p>
          <TextField label={`Scrivi “${workspace.name}” per confermare`} autoFocus autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <div className="flex gap-2">
            <Button onClick={() => { setStep(null); setTyped('') }}>Annulla</Button>
            <Button type="submit" look="alarm" disabled={typed.trim() !== workspace.name}>Elimina azienda</Button>
          </div>
        </form>
      ) : step === 'leave' ? (
        <div className="space-y-4">
          <p>Per rientrare in {workspace.name} ti servirà un nuovo invito.</p>
          <div className="flex gap-2">
            <Button autoFocus onClick={() => setStep(null)}>Annulla</Button>
            <Button look="alarm" onClick={() => void removePerson(me.user_id)}>Esci dall’azienda</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setStep('leave')} disabled={onlyOwner}>Esci dall’azienda</Button>
            {me.role === 'owner' ? <Button onClick={() => setStep('delete')} className="text-alarm">Elimina azienda</Button> : null}
          </div>
          {onlyOwner ? <p className="text-sm text-soft">Per uscire, prima nomina un altro titolare in Persone.</p> : null}
        </div>
      )}
    </Section>
  )
}
