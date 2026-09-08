import { useState, type FormEvent, type ReactNode } from 'react'
import { useAuth } from '../auth'
import { FieldLabel, PrimaryButton, TextInput } from '../components/ui'

export function AuthPage() {
  const { signIn, signUp, error } = useAuth()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setLocalError(null)
    setBusy(true)
    try {
      if (mode === 'register') await signUp(name, email, password)
      else await signIn(email, password)
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Accesso non riuscito')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ember-2">Regia</p>
      <h1 className="font-display mt-2 text-4xl text-paper">{mode === 'login' ? 'Accedi' : 'Crea account'}</h1>
      <p className="mt-2 text-sm text-paper/65">Calendario dei caricamenti. Entra con email e password.</p>

      <div className="mt-5 flex rounded-full border border-white/15 p-0.5 text-xs font-semibold">
        <button
          type="button"
          className={`flex-1 rounded-full px-3 py-1.5 ${mode === 'login' ? 'bg-paper text-ink' : 'text-paper/60'}`}
          onClick={() => setMode('login')}
        >
          Accedi
        </button>
        <button
          type="button"
          className={`flex-1 rounded-full px-3 py-1.5 ${mode === 'register' ? 'bg-paper text-ink' : 'text-paper/60'}`}
          onClick={() => setMode('register')}
        >
          Crea account
        </button>
      </div>

      <form className="mt-5 space-y-3" onSubmit={onSubmit}>
        {mode === 'register' ? (
          <div>
            <FieldLabel>Nome</FieldLabel>
            <TextInput required value={name} onChange={(e) => setName(e.target.value)} placeholder="Il tuo nome" />
          </div>
        ) : null}
        <div>
          <FieldLabel>Email</FieldLabel>
          <TextInput required type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <FieldLabel>Password</FieldLabel>
          <TextInput
            required
            type="password"
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Almeno 6 caratteri"
          />
        </div>
        {(localError || error) && <p className="text-sm text-red-300">{localError || error}</p>}
        <PrimaryButton type="submit" disabled={busy}>
          {busy ? 'Attendi…' : mode === 'register' ? 'Registrati' : 'Entra'}
        </PrimaryButton>
      </form>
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
