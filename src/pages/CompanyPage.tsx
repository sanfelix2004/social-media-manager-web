import { CalendarDays, ChevronLeft, ImageUp } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { messageOf, must, sendTestReminder, supabase } from '../backend'
import { ColorPicker } from '../components/CreateWorkspaceForm'
import { Button, Loading, TextField, WorkspaceMark } from '../components/ui'
import { CompanyScope, useCompany, useData } from '../data'
import { canManage } from '../lib'
import { squareLogo } from '../logo'
import { useSession } from '../session'
import { useToast } from '../toast'
import { FeePanel } from './FeePanel'
import { PeoplePanel } from './PeoplePanel'

type Tab = 'dati' | 'persone' | 'compenso'

/** L'id sta nella query e non nel percorso: GitHub Pages conosce solo gli indirizzi fissi. */
export function CompanyPage() {
  const { companies } = useData()
  const { workspaces, setScope } = useSession()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const id = params.get('id')
  const company = companies.find((c) => c.id === id)
  // Appena creata: c'è già nell'elenco, i dati arrivano un attimo dopo.
  if (!company) return workspaces?.some((w) => w.id === id) ? <Loading /> : <Navigate to="/aziende" replace />

  const tabs: { key: Tab; label: string }[] = [
    { key: 'dati', label: 'Dati' },
    { key: 'persone', label: 'Persone' },
    ...(company.role === 'owner' ? [{ key: 'compenso' as const, label: 'Compenso' }] : []),
  ]
  const tab = tabs.find((t) => t.key === params.get('scheda'))?.key ?? 'dati'

  return (
    <div className="w-full max-w-5xl px-4 pt-4 pb-12 md:px-6">
      <Link to="/aziende" className="mb-3 inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-soft hover:text-ink"><ChevronLeft size={16} /> Aziende</Link>
      <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
        <WorkspaceMark workspace={company} size={56} />
        <h1 className="min-w-0 flex-1 text-2xl [overflow-wrap:anywhere] md:text-[2rem]">{company.name}</h1>
        <Button className="max-sm:w-full" onClick={() => { setScope(company.id); void navigate('/') }}><CalendarDays size={18} /> Apri calendario</Button>
      </header>
      <nav aria-label="Schede" className="mb-6 flex gap-1 border-b border-line">
        {tabs.map((t) => (
          <button key={t.key} type="button" aria-current={tab === t.key ? 'page' : undefined}
            onClick={() => setParams({ id: company.id, scheda: t.key }, { replace: true })}
            className={`-mb-px min-h-11 border-b-[3px] px-3 font-semibold ${tab === t.key ? 'border-chroma' : 'border-transparent text-soft hover:text-ink'}`}>
            {t.label}
          </button>
        ))}
      </nav>
      <CompanyScope key={company.id} company={company}>
        {tab === 'dati' ? <DetailsPanel /> : tab === 'persone' ? <PeoplePanel /> : <FeePanel />}
      </CompanyScope>
    </div>
  )
}

function DetailsPanel() {
  const { me } = useCompany()
  return (
    <div className="max-w-2xl [&>section:first-child]:border-t-0 [&>section:first-child]:pt-0">
      {canManage(me.role) ? <DetailsForm /> : null}
      <LeaveZone />
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="border-t border-line py-6"><h2 className="mb-4 text-lg">{title}</h2>{children}</section>
}

function DetailsForm() {
  const { company } = useCompany()
  const { refreshWorkspaces } = useSession()
  const toast = useToast()
  const [name, setName] = useState(company.name)
  const [color, setColor] = useState(company.color)
  const [logo, setLogo] = useState(company.logo)
  const [contact, setContact] = useState(company.contact_name)
  const [email, setEmail] = useState(company.reminder_email ?? '')
  const [clientEmail, setClientEmail] = useState(company.client_email ?? '')
  const [active, setActive] = useState<boolean>()
  const [busy, setBusy] = useState(false)
  const changed = name.trim() !== company.name || color !== company.color || logo !== company.logo || contact.trim() !== company.contact_name
    || email.trim() !== (company.reminder_email ?? '') || clientEmail.trim() !== (company.client_email ?? '')

  useEffect(() => {
    let current = true
    must(supabase.rpc('reminders_active', { ws: company.id })).then(
      (value) => { if (current) setActive(Boolean(value)) },
      () => undefined,
    )
    return () => { current = false }
  }, [company.id])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await must(supabase.from('workspaces').update({
        name: name.trim(), color, logo, contact_name: contact.trim(), reminder_email: email.trim() || null, client_email: clientEmail.trim() || null,
      }).eq('id', company.id).select('id'))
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
      await sendTestReminder(company.id)
      toast(`Email di prova inviata a ${company.reminder_email}`)
    } catch (error) {
      toast(messageOf(error), 'error')
    }
    setBusy(false)
  }

  return (
    <Section title="Dati e promemoria">
      <form onSubmit={submit} className="space-y-4">
        <TextField label="Nome dell’azienda" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <LogoField name={name} color={color} value={logo} onChange={setLogo} />
        <ColorPicker value={color} onChange={setColor} />
        <TextField label="Referente" maxLength={80} autoComplete="off" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Con chi parli in azienda" />
        <TextField label="La tua email per i promemoria" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Vuoto: non ricevi promemoria" />
        <TextField label="Email del cliente" type="email" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} placeholder="Vuoto: il cliente non riceve niente"
          hint="Due ore prima di ogni uscita parte una sola email a tutti e due, con titolo, orario e piattaforme. Ognuno vede l’indirizzo dell’altro. I contenuti già pubblicati non vengono ricordati. Se hai creato il link per il cliente, in Persone, l’email lo contiene." />
        {active === false ? (
          <p className="rounded-md bg-wash px-3 py-2 text-sm">I promemoria via email non sono attivi per questa azienda. Chiedi a chi gestisce Regia.</p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" look="main" disabled={busy || !changed || !name.trim()}>Salva azienda</Button>
          <Button onClick={() => void test()} disabled={busy || changed || !active || !company.reminder_email}>Manda una prova a te</Button>
        </div>
      </form>
    </Section>
  )
}

function LogoField({ name, color, value, onChange }: { name: string; color: string; value: string | null; onChange: (logo: string | null) => void }) {
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)

  async function pick(file: File | undefined) {
    if (!file) return
    try {
      onChange(await squareLogo(file))
    } catch {
      toast('Non riesco a leggere questa immagine. Prova con un PNG o un JPG.', 'error')
    }
  }

  return (
    <div>
      <p className="mb-1 text-sm font-semibold">Logo</p>
      <div className="flex flex-wrap items-center gap-3">
        <WorkspaceMark workspace={{ name: name || '?', color, logo: value }} size={56} />
        <input ref={input} type="file" accept="image/*" hidden aria-label="Scegli il logo" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
        <Button onClick={() => input.current?.click()}><ImageUp size={17} /> {value ? 'Cambia logo' : 'Carica logo'}</Button>
        {value ? <Button look="quiet" onClick={() => onChange(null)}>Togli</Button> : null}
      </div>
    </div>
  )
}

function LeaveZone() {
  const { company, me, people } = useCompany()
  const { removePerson } = useData()
  const { refreshWorkspaces } = useSession()
  const toast = useToast()
  const [step, setStep] = useState<'leave' | 'delete' | null>(null)
  const [typed, setTyped] = useState('')
  const onlyOwner = me.role === 'owner' && people.filter((p) => p.role === 'owner').length === 1

  async function destroy(e: FormEvent) {
    e.preventDefault()
    try {
      const gone = await must(supabase.from('workspaces').delete().eq('id', company.id).select('id'))
      if (gone.length === 0) throw { code: '42501' }
      toast(`${company.name} eliminata`)
      await refreshWorkspaces()
    } catch (error) {
      toast(messageOf(error), 'error')
    }
  }

  return (
    <Section title="Uscire o eliminare">
      {step === 'delete' ? (
        <form onSubmit={destroy} className="space-y-4">
          <p>Si cancellano calendario, commenti, incassi e accessi di tutte le persone. Non si può annullare.</p>
          <TextField label={`Scrivi “${company.name}” per confermare`} autoFocus autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <div className="flex gap-2">
            <Button onClick={() => { setStep(null); setTyped('') }}>Annulla</Button>
            <Button type="submit" look="alarm" disabled={typed.trim() !== company.name}>Elimina azienda</Button>
          </div>
        </form>
      ) : step === 'leave' ? (
        <div className="space-y-4">
          <p>Per rientrare in {company.name} ti servirà un nuovo invito.</p>
          <div className="flex gap-2">
            <Button autoFocus onClick={() => setStep(null)}>Annulla</Button>
            <Button look="alarm" onClick={() => void removePerson(company.id, me.user_id)}>Esci dall’azienda</Button>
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
