import { useState, type FormEvent, type ReactNode } from 'react'
import { useAuth } from '../auth'
import { COMPANY_COLORS } from '../lib'
import type { Company } from '../types'
import { CompanyMark, FieldLabel, GhostButton, PrimaryButton, TextInput } from '../components/ui'

export function AuthPage() {
  const { companies, signIn, createCompany } = useAuth()
  const [picked, setPicked] = useState<Company | null>(null)
  const [creating, setCreating] = useState(false)

  if (creating) {
    return (
      <Screen>
        <CreateForm
          onCancel={() => setCreating(false)}
          onCreate={async (name, password, color) => {
            await createCompany(name, password, color)
          }}
        />
      </Screen>
    )
  }

  if (picked) {
    return (
      <Screen>
        <PasswordForm
          company={picked}
          onBack={() => setPicked(null)}
          onEnter={async (password) => {
            await signIn(picked.id, password)
          }}
        />
      </Screen>
    )
  }

  return (
    <Screen>
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ember-2">Regia</p>
      <h1 className="font-display mt-2 text-4xl text-paper">Scegli l’azienda</h1>
      <p className="mt-2 text-sm text-paper/65">Poi inserisci la password per vedere il calendario.</p>

      {companies.length === 0 ? (
        <p className="mt-6 text-sm text-paper/55">Nessuna azienda ancora. Creane una per iniziare.</p>
      ) : (
        <div className="mt-6 space-y-2">
          {companies.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setPicked(c)}
              className="flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left hover:bg-white/10"
            >
              <CompanyMark company={c} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-paper">{c.name}</span>
                <span className="text-xs text-paper/50">Tocca per inserire la password</span>
              </span>
            </button>
          ))}
        </div>
      )}

      <PrimaryButton type="button" className="mt-6 w-full" onClick={() => setCreating(true)}>
        Nuova azienda
      </PrimaryButton>
    </Screen>
  )
}

function PasswordForm({
  company,
  onBack,
  onEnter,
}: {
  company: Company
  onBack: () => void
  onEnter: (password: string) => Promise<void>
}) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await onEnter(password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Accesso non riuscito')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" className="text-sm text-paper/50 hover:text-paper" onClick={onBack}>
        ← Cambia azienda
      </button>
      <div className="mt-5 flex items-center gap-3">
        <CompanyMark company={company} size={48} />
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ember-2">Accesso</p>
          <h1 className="font-display text-3xl text-paper">{company.name}</h1>
        </div>
      </div>
      <form className="mt-6 space-y-3" onSubmit={onSubmit}>
        <div>
          <FieldLabel>Password</FieldLabel>
          <TextInput
            required
            autoFocus
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password dell’azienda"
          />
        </div>
        {error ? <p className="text-sm text-red-300">{error}</p> : null}
        <PrimaryButton type="submit" disabled={busy || !password}>
          {busy ? 'Attendi…' : 'Accedi'}
        </PrimaryButton>
      </form>
    </>
  )
}

function CreateForm({
  onCancel,
  onCreate,
}: {
  onCancel: () => void
  onCreate: (name: string, password: string, color: string) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [color, setColor] = useState(COMPANY_COLORS[0])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await onCreate(name, password, color)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile creare l’azienda')
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" className="text-sm text-paper/50 hover:text-paper" onClick={onCancel}>
        ← Indietro
      </button>
      <h1 className="font-display mt-4 text-4xl text-paper">Nuova azienda</h1>
      <p className="mt-2 text-sm text-paper/65">Scegli un nome e una password. Serviranno per entrare.</p>
      <form className="mt-6 space-y-3" onSubmit={onSubmit}>
        <div>
          <FieldLabel>Nome azienda</FieldLabel>
          <TextInput required value={name} onChange={(e) => setName(e.target.value)} placeholder="Es. Forno Bianchi" />
        </div>
        <div>
          <FieldLabel>Password</FieldLabel>
          <TextInput
            required
            minLength={4}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Almeno 4 caratteri"
          />
        </div>
        <div>
          <FieldLabel>Colore</FieldLabel>
          <div className="flex gap-2">
            {COMPANY_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`h-7 w-7 rounded-full ${color === c ? 'ring-2 ring-paper ring-offset-2 ring-offset-ink' : ''}`}
                style={{ background: c }}
                aria-label={c}
              />
            ))}
          </div>
        </div>
        {error ? <p className="text-sm text-red-300">{error}</p> : null}
        <div className="flex gap-2">
          <PrimaryButton type="submit" disabled={busy || !name.trim() || password.length < 4}>
            {busy ? 'Attendi…' : 'Crea e accedi'}
          </PrimaryButton>
          <GhostButton type="button" className="!border-white/20 !bg-white/10 !text-paper" onClick={onCancel}>
            Annulla
          </GhostButton>
        </div>
      </form>
    </>
  )
}

function Screen({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full items-center justify-center bg-ink px-4 py-10">
      <div className="w-full max-w-md">{children}</div>
    </div>
  )
}
