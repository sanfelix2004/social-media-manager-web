import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { APP_URL, messageOf, must, supabase } from '../backend'
import { CreateWorkspaceForm } from '../components/CreateWorkspaceForm'
import { Button, FormError, KindTile, Loading, StatusDot, TextField, WorkspaceMark } from '../components/ui'
import { contentCount, legacySummary, readLegacy } from '../legacy'
import { ROLE_META } from '../lib'
import { useSession } from '../session'
import { useToast } from '../toast'
import type { InvitePreview, Kind, Status } from '../types'

const PREVIEW: { kind: Kind; title: string; when: string; status: Status; shift: string }[] = [
  { kind: 'video', title: 'Reel dietro le quinte', when: 'Oggi, 18:00', status: 'approved', shift: 'ml-0' },
  { kind: 'post', title: 'Carosello del nuovo menu', when: 'Domani, 12:30', status: 'review', shift: 'ml-14' },
  { kind: 'story', title: 'Sondaggio del venerdì', when: 'Venerdì, 9:00', status: 'todo', shift: 'ml-6' },
]

/** Il green screen con i contenuti davanti. Sul telefono resta solo la striscia col nome. */
function Stage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <div className="chroma flex flex-col justify-between gap-10 p-6 lg:w-[54%] lg:p-12">
        <p className="self-start bg-chroma pr-2 text-4xl leading-none font-extrabold tracking-tight [font-stretch:125%] lg:text-6xl">Regia</p>
        <div className="hidden w-full max-w-md space-y-3 lg:block" aria-hidden>
          {PREVIEW.map((p) => (
            <div key={p.title} className={`flex overflow-hidden rounded-md bg-white shadow-[0_14px_30px_rgb(0_60_20/0.3)] ${p.shift}`}>
              <KindTile kind={p.kind} className="w-14" size={24} />
              <div className="flex-1 px-4 py-3"><p className="font-semibold">{p.title}</p><p className="text-sm text-soft">{p.when}</p></div>
              <span className="flex items-center pr-4"><StatusDot status={p.status} size={26} /></span>
            </div>
          ))}
        </div>
        <p className="hidden max-w-xl bg-chroma text-[2.6rem] leading-[1.05] font-bold tracking-tight [font-stretch:112%] lg:block">
          Cosa esce, quando esce e chi se ne occupa.
        </p>
      </div>
      <div className="flex flex-1 items-start justify-center px-5 py-10 lg:items-center">
        <div className="w-full max-w-sm">{children}</div>
      </div>
    </div>
  )
}

export function AuthPage() {
  const { inviteToken } = useSession()
  const [legacy] = useState(readLegacy)
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(inviteToken || legacy.length > 0 ? 'signup' : 'login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)

  const go = (next: typeof mode) => { setMode(next); setError(null); setSent(null) }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password, options: { data: { full_name: name.trim() }, emailRedirectTo: APP_URL },
        })
        if (error) throw error
        if (!data.session) setSent('Ti abbiamo mandato un’email: apri il link per confermare l’account.')
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: APP_URL })
        if (error) throw error
        setSent('Se l’indirizzo è registrato, riceverai un’email con il link per scegliere una nuova password.')
      }
    } catch (err) {
      setError(messageOf(err))
    }
    setBusy(false)
  }

  const titles = { login: 'Accedi', signup: 'Crea il tuo account', forgot: 'Password dimenticata' }
  return (
    <Stage>
      {inviteToken ? <InviteCard token={inviteToken} /> : null}
      {!inviteToken && legacy.length > 0 ? (
        <p className="mb-8 rounded-md bg-chroma-wash p-4">
          In questo browser ci sono ancora <strong>{legacySummary(legacy)}</strong> della vecchia Regia. {mode === 'signup' ? 'Crea l’account' : 'Accedi'} e li porti con te.
        </p>
      ) : null}
      <h1 className="mb-6 text-3xl">{titles[mode]}</h1>
      {sent ? <p role="status" className="rounded-md bg-chroma-wash p-4">{sent}</p> : (
        <form onSubmit={submit} className="space-y-4">
          {mode === 'signup' ? <TextField label="Nome" required maxLength={80} pattern=".*\S.*" title="Scrivi il tuo nome" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /> : null}
          <TextField label="Email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          {mode !== 'forgot' ? (
            <TextField label="Password" type="password" required minLength={mode === 'signup' ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} hint={mode === 'signup' ? 'Almeno 8 caratteri.' : undefined} />
          ) : null}
          <FormError>{error}</FormError>
          <Button type="submit" look="main" className="w-full" disabled={busy}>
            {busy ? 'Un attimo…' : { login: 'Accedi', signup: 'Crea account', forgot: 'Manda il link' }[mode]}
          </Button>
        </form>
      )}
      <div className="mt-6 flex flex-col items-start gap-1">
        {mode === 'login' ? (
          <>
            <TextLink onClick={() => go('signup')}>Prima volta qui? Crea un account</TextLink>
            <TextLink onClick={() => go('forgot')}>Password dimenticata</TextLink>
          </>
        ) : <TextLink onClick={() => go('login')}>Hai già un account? Accedi</TextLink>}
      </div>
    </Stage>
  )
}

function TextLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} className="min-h-10 font-semibold underline decoration-chroma decoration-2 underline-offset-4 hover:decoration-ink">{children}</button>
}

type InviteStatus = { preview: InvitePreview | null; error: string | null } | null

function useInvitePreview(token: string): InviteStatus {
  const [status, setStatus] = useState<InviteStatus>(null)
  useEffect(() => {
    let current = true
    ;(must(supabase.rpc('preview_invite', { invite_token: token })) as Promise<InvitePreview | null>).then(
      (preview) => current && setStatus({ preview, error: null }),
      (error) => current && setStatus({ preview: null, error: messageOf(error) }),
    )
    return () => { current = false }
  }, [token])
  return status
}

const CLOSED: Record<Exclude<InvitePreview['state'], 'open'>, string> = {
  accepted: 'Questo invito è già stato usato. Se eri tu, accedi con la tua email.',
  revoked: 'Questo invito è stato annullato. Chiedine uno nuovo.',
  expired: 'Questo invito è scaduto. Chiedine uno nuovo.',
}

function InviteCard({ token }: { token: string }) {
  const status = useInvitePreview(token)
  const { dropInvite, user } = useSession()
  if (!status) return null
  const { preview, error } = status
  if (!preview || preview.state !== 'open') {
    return (
      <div className="mb-8 rounded-md bg-alarm-wash p-4">
        <p className="font-semibold">{error ?? (preview && preview.state !== 'open' ? (user && preview.state === 'accepted' ? 'Questo invito è già stato usato. Chiedine uno nuovo.' : CLOSED[preview.state]) : 'Questo link d’invito non è valido. Controlla di averlo copiato tutto.')}</p>
        <button type="button" onClick={dropInvite} className="mt-1 min-h-10 font-semibold underline underline-offset-4">Continua senza invito</button>
      </div>
    )
  }
  if (preview.companies) {
    return (
      <div className="mb-8 rounded-md bg-chroma-wash p-4">
        <p>{preview.invited_by || 'Qualcuno'} ti invita come socio: avrai gli stessi poteri su {preview.companies.map((c) => c.name).join(', ')}.</p>
      </div>
    )
  }
  return (
    <div className="mb-8 flex items-center gap-3 rounded-md bg-chroma-wash p-4">
      <WorkspaceMark workspace={{ name: preview.workspace, color: preview.color }} size={44} />
      <p>{preview.invited_by ? `${preview.invited_by} ti invita in ` : 'Sei invitato in '}<strong>{preview.workspace}</strong> come {ROLE_META[preview.role].label.toLowerCase()}.</p>
    </div>
  )
}

/** Accesso già fatto e un invito in mano: conferma esplicita, così si vede con quale account si entra. */
export function AcceptInvitePage({ token }: { token: string }) {
  const { user, acceptInvite, acceptPartnerInvite, dropInvite, signOut, setScope } = useSession()
  const status = useInvitePreview(token)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!status) return <Loading>Controllo l’invito…</Loading>
  const { preview } = status
  const already = preview?.workspace_id
  const open = preview?.state === 'open'

  async function accept() {
    setBusy(true)
    try {
      await (preview?.companies ? acceptPartnerInvite(token) : acceptInvite(token))
    } catch (err) {
      setError(messageOf(err))
      setBusy(false)
    }
  }

  return (
    <Stage>
      {preview && (open || already) ? (
        <>
          {preview.companies
            ? <div className="flex flex-wrap gap-2">{preview.companies.map((c, i) => <WorkspaceMark key={i} workspace={c} size={48} />)}</div>
            : <WorkspaceMark workspace={{ name: preview.workspace, color: preview.color }} size={64} />}
          <h1 className="mt-5 text-3xl [overflow-wrap:anywhere]">{preview.companies ? 'Entra come socio' : already ? `Sei già in ${preview.workspace}` : `Entra in ${preview.workspace}`}</h1>
          {preview.companies ? (
            <p className="mt-3">{preview.invited_by || 'Chi ti ha invitato'} ti fa <strong>titolare</strong> di {preview.companies.map((c) => c.name).join(', ')}. Potrai modificare tutto e vedere gli incassi.</p>
          ) : already ? null : (
            <p className="mt-3">{preview.invited_by ? `${preview.invited_by} ti ha invitato` : 'Hai un invito'} come <strong>{ROLE_META[preview.role].label.toLowerCase()}</strong>. {ROLE_META[preview.role].can}</p>
          )}
          <div className="mt-6 space-y-3">
            <FormError>{error}</FormError>
            {already
              ? <Button look="main" className="w-full" onClick={() => { setScope(already); dropInvite() }}>Apri il calendario</Button>
              : <Button look="main" className="w-full" disabled={busy} onClick={() => void accept()}>{busy ? 'Entro…' : 'Accetta l’invito'}</Button>}
            {already ? null : <Button className="w-full" onClick={dropInvite}>Non ora</Button>}
          </div>
          <p className="mt-6 text-sm text-soft">Hai fatto l’accesso come {user?.email}.</p>
          <TextLink onClick={() => void signOut()}>Usa un altro account</TextLink>
        </>
      ) : <InviteCard token={token} />}
    </Stage>
  )
}

export function FirstWorkspacePage() {
  const { signOut, importLegacy } = useSession()
  const toast = useToast()
  const [legacy] = useState(readLegacy)
  const [fresh, setFresh] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function bring() {
    setBusy(true)
    setError(null)
    try {
      await importLegacy()
      toast(`Importate ${legacySummary(legacy)}`)
    } catch (err) {
      // Se una parte è già passata questa pagina non c'è più: l'avviso resta visibile comunque.
      toast(messageOf(err), 'error')
      setError(messageOf(err))
      setBusy(false)
    }
  }

  if (legacy.length > 0 && !fresh) {
    return (
      <Stage>
        <h1 className="text-3xl">Riprendi da dove eri</h1>
        <p className="mt-3 mb-6">Queste aziende erano salvate solo in questo browser. Portale nel tuo account: ognuna avrà il suo calendario.</p>
        <ul className="mb-6 divide-y divide-line border-y border-line">
          {legacy.map((c) => (
            <li key={c.id} className="flex justify-between gap-4 py-3">
              <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{c.name}</span>
              <span className="shrink-0 text-soft">{contentCount(c.contents.length)}</span>
            </li>
          ))}
        </ul>
        <FormError>{error}</FormError>
        <Button look="main" className="w-full" disabled={busy} onClick={() => void bring()}>{busy ? 'Importo…' : 'Importa tutto'}</Button>
        <div className="mt-6 flex flex-col items-start gap-1">
          <TextLink onClick={() => setFresh(true)}>Crea un’azienda nuova</TextLink>
          <TextLink onClick={() => void signOut()}>Esci</TextLink>
        </div>
      </Stage>
    )
  }

  return (
    <Stage>
      <h1 className="text-3xl">Crea la prima azienda</h1>
      <p className="mt-3 mb-6">Ogni azienda ha il suo calendario e le sue persone. Se invece ti hanno invitato, apri il link che hai ricevuto.</p>
      <CreateWorkspaceForm />
      <div className="mt-6"><TextLink onClick={() => void signOut()}>Esci</TextLink></div>
    </Stage>
  )
}

export function NewPasswordPage() {
  const { finishRecovery } = useSession()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setError(messageOf(error))
    else finishRecovery()
  }

  return (
    <Stage>
      <h1 className="mb-6 text-3xl">Scegli una nuova password</h1>
      <form onSubmit={submit} className="space-y-4">
        <TextField label="Nuova password" type="password" required minLength={8} autoFocus autoComplete="new-password" hint="Almeno 8 caratteri." value={password} onChange={(e) => setPassword(e.target.value)} />
        <FormError>{error}</FormError>
        <Button type="submit" look="main" className="w-full" disabled={busy}>Salva password</Button>
      </form>
    </Stage>
  )
}

export function NotConfiguredPage() {
  return (
    <Stage>
      <h1 className="text-3xl">Manca il collegamento al database</h1>
      <p className="mt-3">Per usare Regia servono <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>. Il README spiega dove trovarli. Per provarla sul tuo computer senza account: <code>npm run dev:local</code>.</p>
    </Stage>
  )
}
