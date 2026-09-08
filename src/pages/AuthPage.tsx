import { useState, type FormEvent, type ReactNode } from 'react'
import { useAuth } from '../auth'
import { FieldLabel, PrimaryButton, Select, TextInput } from '../components/ui'

export function AuthPage() {
  const { companies, signIn, createCompany, resetAll } = useAuth()
  const [forceCreate, setForceCreate] = useState(false)
  const [companyId, setCompanyId] = useState(companies[0]?.id ?? '')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const creating = companies.length === 0 || forceCreate

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      if (creating) await createCompany(name, password)
      else await signIn(companyId, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Accesso non riuscito')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ember-2">Regia</p>
      <h1 className="font-display mt-2 text-4xl text-paper">Accedi</h1>
      <p className="mt-2 text-sm text-paper/65">
        {creating
          ? 'Scrivi il nome dell’azienda e la password, poi Accedi.'
          : 'Scegli l’azienda, metti la password e Accedi.'}
      </p>

      <form className="mt-6 space-y-3" onSubmit={onSubmit}>
        {creating ? (
          <div>
            <FieldLabel>Azienda</FieldLabel>
            <TextInput
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome azienda"
            />
          </div>
        ) : (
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
        )}
        <div>
          <FieldLabel>Password</FieldLabel>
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
          {busy ? 'Attendi…' : 'Accedi'}
        </PrimaryButton>
      </form>

      <div className="mt-5 flex flex-col gap-2">
        {companies.length > 0 && !forceCreate ? (
          <button
            type="button"
            className="text-sm font-semibold text-paper/55 hover:text-paper"
            onClick={() => {
              setForceCreate(true)
              setPassword('')
              setError(null)
            }}
          >
            Crea un’altra azienda
          </button>
        ) : null}
        {forceCreate && companies.length > 0 ? (
          <button
            type="button"
            className="text-sm font-semibold text-paper/55 hover:text-paper"
            onClick={() => {
              setForceCreate(false)
              setPassword('')
              setError(null)
            }}
          >
            Torna al login
          </button>
        ) : null}
        <button
          type="button"
          className="text-sm text-paper/40 hover:text-paper"
          onClick={() => {
            resetAll()
            setForceCreate(false)
            setCompanyId('')
            setName('')
            setPassword('')
            setError(null)
          }}
        >
          Pulisci tutto e ricomincia
        </button>
      </div>
    </Screen>
  )
}

function Screen({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full items-center justify-center bg-ink px-4 py-10">
      <div className="w-full max-w-md">{children}</div>
    </div>
  )
}
