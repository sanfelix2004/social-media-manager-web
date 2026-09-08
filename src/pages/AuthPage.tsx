import { useState, type FormEvent, type ReactNode } from 'react'
import { useAuth } from '../auth'
import { FieldLabel, GhostButton, PrimaryButton, TextInput } from '../components/ui'

async function copySchema() {
  const url = `${import.meta.env.BASE_URL}schema.sql`
  const res = await fetch(url)
  if (!res.ok) throw new Error('Schema non trovato')
  await navigator.clipboard.writeText(await res.text())
}

export function AuthPage() {
  const auth = useAuth()
  if (!auth.configured) return <SetupForm />
  if (!auth.user) return <LoginForm />
  return <OrgForm />
}

function SetupForm() {
  const { configure, error } = useAuth()
  const [url, setUrl] = useState('')
  const [anonKey, setAnonKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setLocalError(null)
    setBusy(true)
    try {
      await configure({ url: url.trim(), anonKey: anonKey.trim() })
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Configurazione non valida')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ember-2">Passo 1 di 2</p>
      <h1 className="font-display mt-2 text-4xl text-paper">Salvataggio permanente</h1>
      <p className="mt-2 text-sm leading-relaxed text-paper/65">
        I dati vivono nel cloud, per organizzazione. Crea un progetto gratis su{' '}
        <a className="underline decoration-ember-2" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">
          supabase.com
        </a>
        , incolla lo schema SQL, poi URL e chiave anon.
      </p>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-paper/75">
        <li>New project → copia Project URL e anon public key (Settings → API).</li>
        <li>SQL Editor → New query → incolla lo schema → Run.</li>
        <li>Authentication → Sign In / Providers → Email: spegni Confirm email.</li>
        <li>
          Authentication → URL Configuration: aggiungi{' '}
          <code className="text-ember-2">https://sanfelix2004.github.io/social-media-manager-web/</code>
        </li>
      </ol>
      <div className="mt-4 flex gap-2">
        <GhostButton
          type="button"
          className="!border-white/20 !bg-white/10 !text-paper"
          onClick={async () => {
            try {
              await copySchema()
              setCopied(true)
              window.setTimeout(() => setCopied(false), 1600)
            } catch (err) {
              setLocalError(err instanceof Error ? err.message : 'Copia non riuscita')
            }
          }}
        >
          {copied ? 'Schema copiato' : 'Copia schema SQL'}
        </GhostButton>
      </div>
      <form className="mt-6 space-y-3" onSubmit={onSubmit}>
        <div>
          <FieldLabel>Project URL</FieldLabel>
          <TextInput
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://xxxx.supabase.co"
          />
        </div>
        <div>
          <FieldLabel>anon public key</FieldLabel>
          <TextInput
            required
            value={anonKey}
            onChange={(e) => setAnonKey(e.target.value)}
            placeholder="eyJhbGciOi..."
          />
        </div>
        {(localError || error) && <p className="text-sm text-red-300">{localError || error}</p>}
        <PrimaryButton type="submit" disabled={busy}>
          {busy ? 'Connessione…' : 'Collega il database'}
        </PrimaryButton>
      </form>
    </Screen>
  )
}

function LoginForm() {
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
      if (mode === 'register') await signUp(name.trim(), email.trim(), password)
      else await signIn(email.trim(), password)
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Accesso non riuscito')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ember-2">Accesso</p>
      <h1 className="font-display mt-2 text-4xl text-paper">Entra in Regia</h1>
      <p className="mt-2 text-sm text-paper/65">
        Ogni persona ha il proprio account. I dati del calendario appartengono all’organizzazione.
      </p>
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
            <FieldLabel>Il tuo nome</FieldLabel>
            <TextInput required value={name} onChange={(e) => setName(e.target.value)} placeholder="Maria Rossi" />
          </div>
        ) : null}
        <div>
          <FieldLabel>Email</FieldLabel>
          <TextInput required type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <FieldLabel>Password</FieldLabel>
          <TextInput required type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {(localError || error) && <p className="text-sm text-red-300">{localError || error}</p>}
        <PrimaryButton type="submit" disabled={busy}>
          {busy ? 'Attendi…' : mode === 'register' ? 'Crea account' : 'Entra'}
        </PrimaryButton>
      </form>
    </Screen>
  )
}

function OrgForm() {
  const { orgs, createOrg, joinOrg, selectOrg, signOut, error, user } = useAuth()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  async function create(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setLocalError(null)
    try {
      await createOrg(name.trim())
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Impossibile creare l’organizzazione')
    } finally {
      setBusy(false)
    }
  }

  async function join(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setLocalError(null)
    try {
      await joinOrg(code.trim())
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Codice non valido')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ember-2">Organizzazione</p>
      <h1 className="font-display mt-2 text-4xl text-paper">Il tuo studio</h1>
      <p className="mt-2 text-sm text-paper/65">
        Connesso come {user?.email}. Crea un’agenzia o entra con il codice invito del team.
      </p>

      {orgs.length > 0 ? (
        <div className="mt-5 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-paper/40">Le tue organizzazioni</p>
          {orgs.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => selectOrg(o.id)}
              className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left hover:bg-white/10"
            >
              <span>
                <span className="block font-semibold text-paper">{o.name}</span>
                <span className="text-xs text-paper/50">codice {o.invite_code}</span>
              </span>
              <span className="text-sm font-semibold text-ember-2">Apri</span>
            </button>
          ))}
        </div>
      ) : null}

      <form className="mt-6 space-y-3" onSubmit={create}>
        <FieldLabel>Nuova organizzazione</FieldLabel>
        <TextInput required value={name} onChange={(e) => setName(e.target.value)} placeholder="Es. Studio Nord Social" />
        <PrimaryButton type="submit" disabled={busy || !name.trim()}>
          Crea organizzazione
        </PrimaryButton>
      </form>

      <form className="mt-6 space-y-3" onSubmit={join}>
        <FieldLabel>Ho un codice invito</FieldLabel>
        <TextInput required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="AB12CD34" />
        <GhostButton type="submit" disabled={busy || !code.trim()} className="!border-white/20 !bg-white/10 !text-paper">
          Entra nel team
        </GhostButton>
      </form>

      {(localError || error) && <p className="mt-3 text-sm text-red-300">{localError || error}</p>}
      <button type="button" className="mt-6 text-sm text-paper/45 underline" onClick={() => void signOut()}>
        Esci dall’account
      </button>
    </Screen>
  )
}

function Screen({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full items-center justify-center bg-ink px-4 py-10">
      <div className="w-full max-w-lg">{children}</div>
    </div>
  )
}
