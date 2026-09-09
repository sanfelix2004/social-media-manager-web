import { Briefcase, Building2, Megaphone } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { roleLabel, useAuth } from '../auth'
import { FieldLabel, PrimaryButton, Select, TextInput } from '../components/ui'
import type { UserRole } from '../types'

type Step = 'choose' | 'person' | 'company' | 'smm-access' | 'create-company'
type PersonMode = 'register' | 'login'

function initialStep(person: { role: UserRole } | null): Step {
  if (!person) return 'choose'
  return person.role === 'smm' ? 'smm-access' : 'company'
}

export function AuthPage() {
  const { person, companies, registerPerson, signInPerson, createCompany, joinCompany, joinCompanyByUsername, signOut } =
    useAuth()
  const [step, setStep] = useState<Step>(() => initialStep(person))
  const [role, setRole] = useState<UserRole | null>(person?.role ?? null)
  const [personMode, setPersonMode] = useState<PersonMode>(person?.role === 'owner' ? 'login' : 'register')
  const [creatingCompany, setCreatingCompany] = useState(companies.length === 0)
  const [personName, setPersonName] = useState('')
  const [companyId, setCompanyId] = useState(companies[0]?.id ?? '')
  const [companyName, setCompanyName] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function resetForm() {
    setPassword('')
    setError(null)
  }

  function goChoose() {
    signOut()
    setStep('choose')
    setRole(null)
    setPersonName('')
    setCompanyName('')
    setCreatingCompany(companies.length === 0)
    resetForm()
  }

  function startSmm() {
    setRole('smm')
    setPersonMode('register')
    setStep('person')
    resetForm()
  }

  function startOwner() {
    setRole('owner')
    setPersonMode('login')
    setStep('person')
    resetForm()
  }

  function startCreateCompany() {
    setRole('owner')
    setStep('create-company')
    setCompanyName('')
    resetForm()
  }

  async function onPersonSubmit(e: FormEvent) {
    e.preventDefault()
    if (!role) return
    setError(null)
    setBusy(true)
    try {
      if (personMode === 'register') await registerPerson(personName, password, role)
      else await signInPerson(personName, password, role)
      setCreatingCompany(companies.length === 0)
      setCompanyId(companies[0]?.id ?? '')
      setCompanyName('')
      setPassword('')
      setStep(role === 'smm' ? 'smm-access' : 'company')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Accesso non riuscito')
    } finally {
      setBusy(false)
    }
  }

  async function onSmmCompanyAccess(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await joinCompanyByUsername(companyName, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Accesso non riuscito')
    } finally {
      setBusy(false)
    }
  }

  async function onJoinCompany(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await joinCompany(companyId, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Accesso non riuscito')
    } finally {
      setBusy(false)
    }
  }

  async function onCreateCompany(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await createCompany(companyName, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Creazione non riuscita')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      {step === 'choose' ? (
        <>
          <Brand />
          <h1 className="font-display mt-2 text-4xl text-paper">Accedi</h1>
          <p className="mt-2 text-sm text-paper/65">Scegli come entrare.</p>
          <div className="mt-6 space-y-3">
            <ChoiceCard
              icon={<Megaphone size={18} />}
              title="Registrazione Social Media Manager"
              hint="Registrati, poi entra con username e password dell’azienda."
              onClick={startSmm}
            />
            <ChoiceCard
              icon={<Briefcase size={18} />}
              title="Accesso imprenditore"
              hint="Accedi, poi scegli un’azienda già esistente o creane una nuova."
              onClick={startOwner}
            />
            <ChoiceCard
              icon={<Building2 size={18} />}
              title="Crea azienda"
              hint="Apri un nuovo spazio per i caricamenti."
              onClick={startCreateCompany}
            />
          </div>
        </>
      ) : null}

      {step === 'person' && role ? (
        <>
          <Brand />
          <h1 className="font-display mt-2 text-4xl text-paper">{roleLabel(role)}</h1>
          <p className="mt-2 text-sm text-paper/65">
            {role === 'smm'
              ? personMode === 'register'
                ? 'Crea il tuo account. Poi entra nell’azienda con username e password.'
                : 'Entra con nome e password. Poi accedi all’azienda.'
              : personMode === 'register'
                ? 'Crea il tuo account. Poi scegli o crei l’azienda.'
                : 'Entra con nome e password. Poi scegli o crei l’azienda.'}
          </p>
          <form className="mt-6 space-y-3" onSubmit={onPersonSubmit}>
            <div>
              <FieldLabel>Nome</FieldLabel>
              <TextInput
                required
                autoFocus
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder={role === 'smm' ? 'Il tuo nome' : 'Nome imprenditore'}
                autoComplete="username"
              />
            </div>
            <div>
              <FieldLabel>Password</FieldLabel>
              <TextInput
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                autoComplete={personMode === 'register' ? 'new-password' : 'current-password'}
              />
            </div>
            {error ? <p className="text-sm text-red-300">{error}</p> : null}
            <PrimaryButton type="submit" className="w-full" disabled={busy}>
              {busy ? 'Attendi…' : personMode === 'register' ? 'Registrati' : 'Accedi'}
            </PrimaryButton>
          </form>
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              className="text-sm font-semibold text-paper/55 hover:text-paper"
              onClick={() => {
                setPersonMode(personMode === 'register' ? 'login' : 'register')
                resetForm()
              }}
            >
              {personMode === 'register' ? 'Hai già un account? Accedi' : 'Prima volta? Registrati'}
            </button>
            <button type="button" className="text-sm text-paper/40 hover:text-paper" onClick={goChoose}>
              Torna alle scelte
            </button>
          </div>
        </>
      ) : null}

      {step === 'smm-access' ? (
        <>
          <Brand />
          <h1 className="font-display mt-2 text-4xl text-paper">Accesso Social Media Manager</h1>
          <p className="mt-2 text-sm text-paper/65">Inserisci username e password dell’azienda.</p>
          <form className="mt-6 space-y-3" onSubmit={onSmmCompanyAccess}>
            <div>
              <FieldLabel>Username azienda</FieldLabel>
              <TextInput
                required
                autoFocus
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Username azienda"
                autoComplete="username"
              />
            </div>
            <div>
              <FieldLabel>Password azienda</FieldLabel>
              <TextInput
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                autoComplete="current-password"
              />
            </div>
            {error ? <p className="text-sm text-red-300">{error}</p> : null}
            <PrimaryButton type="submit" className="w-full" disabled={busy}>
              {busy ? 'Attendi…' : 'Entra'}
            </PrimaryButton>
          </form>
          <div className="mt-5">
            <button type="button" className="text-sm text-paper/40 hover:text-paper" onClick={goChoose}>
              Torna alle scelte
            </button>
          </div>
        </>
      ) : null}

      {step === 'company' ? (
        <>
          <Brand />
          <h1 className="font-display mt-2 text-4xl text-paper">Azienda</h1>
          <p className="mt-2 text-sm text-paper/65">
            {person ? `${roleLabel(person.role)}: ${person.name}. ` : ''}
            {creatingCompany || companies.length === 0
              ? 'Crea una nuova azienda.'
              : 'Scegli un’azienda già esistente, oppure creane una nuova.'}
          </p>
          {creatingCompany || companies.length === 0 ? (
            <form className="mt-6 space-y-3" onSubmit={onCreateCompany}>
              <div>
                <FieldLabel>Nome azienda</FieldLabel>
                <TextInput
                  required
                  autoFocus
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Nome azienda"
                />
              </div>
              <div>
                <FieldLabel>Password azienda</FieldLabel>
                <TextInput
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  autoComplete="new-password"
                />
              </div>
              {error ? <p className="text-sm text-red-300">{error}</p> : null}
              <PrimaryButton type="submit" className="w-full" disabled={busy}>
                {busy ? 'Attendi…' : 'Crea e entra'}
              </PrimaryButton>
            </form>
          ) : (
            <form className="mt-6 space-y-3" onSubmit={onJoinCompany}>
              <div>
                <FieldLabel>Azienda</FieldLabel>
                <Select required value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel>Password azienda</FieldLabel>
                <TextInput
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  autoComplete="current-password"
                />
              </div>
              {error ? <p className="text-sm text-red-300">{error}</p> : null}
              <PrimaryButton type="submit" className="w-full" disabled={busy}>
                {busy ? 'Attendi…' : 'Entra'}
              </PrimaryButton>
            </form>
          )}
          <div className="mt-5 flex flex-col gap-2">
            {companies.length > 0 && !creatingCompany ? (
              <button
                type="button"
                className="text-sm font-semibold text-paper/55 hover:text-paper"
                onClick={() => {
                  setCreatingCompany(true)
                  resetForm()
                }}
              >
                Crea una nuova azienda
              </button>
            ) : null}
            {creatingCompany && companies.length > 0 ? (
              <button
                type="button"
                className="text-sm font-semibold text-paper/55 hover:text-paper"
                onClick={() => {
                  setCreatingCompany(false)
                  setCompanyId(companies[0]?.id ?? '')
                  resetForm()
                }}
              >
                Scegli un’azienda già esistente
              </button>
            ) : null}
            <button type="button" className="text-sm text-paper/40 hover:text-paper" onClick={goChoose}>
              Torna alle scelte
            </button>
          </div>
        </>
      ) : null}

      {step === 'create-company' ? (
        <>
          <Brand />
          <h1 className="font-display mt-2 text-4xl text-paper">Crea azienda</h1>
          <p className="mt-2 text-sm text-paper/65">Apri un nuovo spazio per i caricamenti.</p>
          <form className="mt-6 space-y-3" onSubmit={onCreateCompany}>
            <div>
              <FieldLabel>Nome azienda</FieldLabel>
              <TextInput
                required
                autoFocus
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Nome azienda"
              />
            </div>
            <div>
              <FieldLabel>Password</FieldLabel>
              <TextInput
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                autoComplete="new-password"
              />
            </div>
            {error ? <p className="text-sm text-red-300">{error}</p> : null}
            <PrimaryButton type="submit" className="w-full" disabled={busy}>
              {busy ? 'Attendi…' : 'Crea e entra'}
            </PrimaryButton>
          </form>
          <div className="mt-5">
            <button type="button" className="text-sm text-paper/40 hover:text-paper" onClick={goChoose}>
              Torna alle scelte
            </button>
          </div>
        </>
      ) : null}
    </Screen>
  )
}

function Brand() {
  return <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ember-2">Regia</p>
}

function ChoiceCard({
  icon,
  title,
  hint,
  onClick,
}: {
  icon: ReactNode
  title: string
  hint: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-start gap-3 rounded-2xl border border-white/10 bg-paper/5 px-4 py-4 text-left transition hover:border-ember-2/50 hover:bg-paper/10"
    >
      <span className="mt-0.5 text-ember-2">{icon}</span>
      <span>
        <span className="block font-semibold text-paper">{title}</span>
        <span className="mt-1 block text-sm text-paper/55">{hint}</span>
      </span>
    </button>
  )
}

function Screen({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full items-center justify-center bg-ink px-4 py-10">
      <div className="w-full max-w-md">{children}</div>
    </div>
  )
}
