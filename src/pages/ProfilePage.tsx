import { useState, type FormEvent, type ReactNode } from 'react'
import { messageOf, must, supabase } from '../backend'
import { Button, TextField } from '../components/ui'
import { useData } from '../data'
import { legacySummary, readLegacy } from '../legacy'
import { useSession } from '../session'
import { useToast } from '../toast'

export function ProfilePage() {
  const { signOut } = useSession()
  return (
    <div className="w-full max-w-2xl px-4 pt-4 pb-12 md:px-6">
      <h1 className="mb-6 text-2xl md:text-[2rem]">Il tuo profilo</h1>
      <ProfileForm />
      <LegacyImport />
      <Section title="Questo dispositivo"><Button onClick={() => void signOut()}>Esci da Regia</Button></Section>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="border-t border-line py-6"><h2 className="mb-4 text-lg">{title}</h2>{children}</section>
}

function ProfileForm() {
  const { me, reload } = useData()
  const toast = useToast()
  const [name, setName] = useState(me.name)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await must(supabase.from('profiles').update({ full_name: name.trim() }).eq('id', me.id).select('id'))
      await reload()
      toast('Nome salvato')
    } catch (error) {
      toast(messageOf(error), 'error')
    }
    setBusy(false)
  }

  return (
    <Section title="Come ti vedono gli altri">
      <form onSubmit={submit} className="space-y-4">
        <TextField label="Nome" required maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="Email" value={me.email} disabled readOnly />
        <Button type="submit" disabled={busy || !name.trim() || name.trim() === me.name}>Salva nome</Button>
      </form>
    </Section>
  )
}

function LegacyImport() {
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
      <p className="mb-4">La vecchia versione di Regia salvava i calendari solo qui. Importale tutte: ognuna avrà il suo calendario.</p>
      <Button look="main" disabled={busy} onClick={() => void bringAll()}>{busy ? 'Importo…' : 'Importa tutto'}</Button>
    </Section>
  )
}
