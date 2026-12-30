import { format, parseISO } from 'date-fns'
import { Copy, ExternalLink, Send, Trash2 } from 'lucide-react'
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import {
  canEdit, canManage, changedFields, fieldsOf, KIND_META, KINDS, longDate, PLATFORM_META, PLATFORMS,
  similarContents, STATUS_META, STATUSES,
} from '../lib'
import { useToast } from '../toast'
import type { Comment, Company, Content, ContentFields, Platform } from '../types'
import { useCompany, useData } from '../data'
import { Avatar, Button, Dialog, DialogHeader, Field, KIND_ICON, KindTile, SelectField, StatusDot, TextField, WorkspaceMark } from './ui'

type Props = {
  /** Contenuto esistente, oppure null se è nuovo. */
  content: Content | null
  initial: ContentFields
  /** Aziende tra cui scegliere per un contenuto nuovo. */
  companies: Company[]
  onCompany: (id: string) => void
  onClose: () => void
  onDuplicate: (from: ContentFields) => void
}

export function ContentSheet(props: Props) {
  const { me } = useCompany()
  return canEdit(me.role) ? <EditSheet {...props} /> : props.content ? <ReadSheet content={props.content} onClose={props.onClose} /> : null
}

function EditSheet({ content, initial, companies, onCompany, onClose, onDuplicate }: Props) {
  const { company, people } = useCompany()
  const { contents, addContents, updateContent, deleteContent, personName } = useData()
  const toast = useToast()
  const [base] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const [date, setDate] = useState(() => format(parseISO(initial.scheduled_at), 'yyyy-MM-dd'))
  const [time, setTime] = useState(() => format(parseISO(initial.scheduled_at), 'HH:mm'))
  const [titleFocused, setTitleFocused] = useState(false)
  const [asking, setAsking] = useState<'discard' | 'delete' | null>(null)
  const [busy, setBusy] = useState(false)

  const when = new Date(`${date}T${time}`)
  const validDate = !Number.isNaN(when.getTime())
  const next: ContentFields = {
    ...draft,
    title: draft.title.trim(),
    link: draft.link.trim() && !/^https?:\/\//i.test(draft.link.trim()) ? `https://${draft.link.trim()}` : draft.link.trim(),
    // Se data e ora non sono state toccate restano identiche, secondi compresi.
    scheduled_at: validDate && format(parseISO(base.scheduled_at), "yyyy-MM-dd'T'HH:mm") !== `${date}T${time}` ? when.toISOString() : base.scheduled_at,
  }
  const changes = changedFields(base, next)
  const dirty = Object.keys(changes).length > 0 || !validDate

  const matches = useMemo(
    () => (content || !titleFocused ? [] : similarContents(contents.filter((c) => c.workspace_id === company.id), draft.title, draft.kind)),
    [content, contents, company.id, draft.title, draft.kind, titleFocused],
  )

  const set = <K extends keyof ContentFields>(key: K, value: ContentFields[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const togglePlatform = (p: Platform) =>
    set('platforms', draft.platforms.includes(p) ? draft.platforms.filter((x) => x !== p) : [...draft.platforms, p])

  const close = () => (dirty && asking !== 'discard' ? setAsking('discard') : onClose())

  async function save(e?: FormEvent) {
    e?.preventDefault()
    if (!next.title || !validDate) return
    setBusy(true)
    const ok = content ? !dirty || (await updateContent(content.id, changes)) : await addContents([{ ...next, workspace_id: company.id }])
    if (!ok) return setBusy(false)
    toast(content ? 'Modifiche salvate' : 'Contenuto creato')
    onClose()
  }

  return (
    <Dialog label={content ? 'Modifica contenuto' : 'Nuovo contenuto'} variant="sheet" onClose={close}>
      <DialogHeader title={content ? 'Modifica contenuto' : 'Nuovo contenuto'} onClose={close} />
      <div className="flex-1 space-y-5 overflow-y-auto px-5 pt-1 pb-6">
        <form id="content-form" onSubmit={save} className="space-y-5">
          {content ? <CompanyLine /> : companies.length > 1 ? (
            <Choice legend="Azienda">
              <div className="flex flex-wrap gap-2">
                {companies.map((c) => (
                  <button key={c.id} type="button" aria-pressed={c.id === company.id}
                    onClick={() => { onCompany(c.id); set('assignee_id', null) }}
                    className={`flex min-h-11 max-w-full items-center gap-2 rounded-md border py-1 pr-3 pl-1.5 text-sm font-semibold ${c.id === company.id ? 'border-ink ring-1 ring-ink' : 'border-[#b9c4bd] text-soft hover:bg-wash'}`}>
                    <WorkspaceMark workspace={c} size={28} /> <span className="truncate">{c.name}</span>
                  </button>
                ))}
              </div>
            </Choice>
          ) : <CompanyLine />}
          <div className="relative">
            <TextField label="Titolo" required maxLength={200} data-autofocus={content ? undefined : true} autoComplete="off" value={draft.title}
              onChange={(e) => set('title', e.target.value)} onFocus={() => setTitleFocused(true)} onBlur={() => setTitleFocused(false)}
              placeholder="Es. Reel pizza del weekend" />
            {matches.length > 0 ? (
              <div className="absolute inset-x-0 top-full z-10 mt-1 rounded-md bg-white p-1 shadow-[0_10px_32px_rgb(16_28_22/0.25)]">
                <p className="px-2 py-1 text-sm text-soft">Riprendi da uno simile</p>
                {matches.map((m) => (
                  <button key={m.id} type="button" onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setDraft((d) => ({ ...d, title: m.title, kind: m.kind, platforms: [...m.platforms], caption: d.caption || m.caption }))
                      setTitleFocused(false)
                    }}
                    className="flex min-h-11 w-full items-center gap-2.5 rounded px-2 text-left hover:bg-wash">
                    <KindTile kind={m.kind} className="size-6 rounded" />
                    <span className="min-w-0 flex-1 truncate font-semibold">{m.title}</span>
                    <span className="text-sm text-soft">{m.platforms.map((p) => PLATFORM_META[p].short).join(' ')}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <Choice legend="Tipo">
            <div className="grid grid-cols-3 gap-2">
              {KINDS.map((kind) => {
                const Icon = KIND_ICON[kind]
                const on = draft.kind === kind
                return (
                  <button key={kind} type="button" aria-pressed={on} onClick={() => set('kind', kind)}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-md border font-semibold ${on ? 'border-transparent' : 'border-[#b9c4bd] hover:bg-wash'}`}
                    style={on ? { background: KIND_META[kind].color, color: KIND_META[kind].on } : undefined}>
                    <Icon size={17} /> {KIND_META[kind].label}
                  </button>
                )
              })}
            </div>
          </Choice>

          <div className="grid grid-cols-[3fr_2fr] gap-2">
            <TextField label="Giorno" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
            <TextField label="Ora" type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
          </div>

          <Choice legend="Dove esce">
            <div className="flex flex-wrap gap-2">
              {PLATFORMS.map((p) => {
                const on = draft.platforms.includes(p)
                return (
                  <button key={p} type="button" aria-pressed={on} onClick={() => togglePlatform(p)}
                    className={`min-h-10 rounded-md border px-3 text-sm font-semibold ${on ? 'border-ink bg-ink text-white' : 'border-[#b9c4bd] text-soft hover:bg-wash'}`}>
                    {PLATFORM_META[p].label}
                  </button>
                )
              })}
            </div>
          </Choice>

          <Choice legend="Stato">
            <div className="grid grid-cols-2 gap-2">
              {STATUSES.map((status) => (
                <button key={status} type="button" aria-pressed={draft.status === status} onClick={() => set('status', status)}
                  className={`flex min-h-11 items-center gap-2.5 rounded-md border px-3 text-left font-semibold ${draft.status === status ? 'border-ink ring-1 ring-ink' : 'border-[#b9c4bd] text-soft hover:bg-wash'}`}>
                  <StatusDot status={status} size={20} /> {STATUS_META[status].label}
                </button>
              ))}
            </div>
          </Choice>

          <SelectField label="Chi se ne occupa" value={draft.assignee_id ?? ''} onChange={(e) => set('assignee_id', e.target.value || null)}>
            <option value="">Nessuno</option>
            {people.filter((p) => canEdit(p.role) || p.user_id === draft.assignee_id).map((p) => <option key={p.user_id} value={p.user_id}>{p.name}</option>)}
          </SelectField>

          <Field label="Testo del post" hint={draft.caption.length > 2200 ? `${draft.caption.length} caratteri: Instagram ne accetta 2200.` : undefined}>
            {(id, hintId) => (
              <textarea id={id} aria-describedby={hintId} rows={4} maxLength={5000} className="field resize-y" value={draft.caption}
                onChange={(e) => set('caption', e.target.value)} placeholder="Didascalia, hashtag, note per il montaggio" />
            )}
          </Field>
          <TextField label="Link al materiale" type="text" inputMode="url" maxLength={1900} pattern="\s*(https?:\/\/)?[^\s:\/]+\.[^\s]+\s*" title="Incolla un indirizzo web, per esempio drive.google.com/…"
            value={draft.link} onChange={(e) => set('link', e.target.value)} placeholder="Drive, Dropbox, Canva…" />
        </form>

        {content ? (
          <>
            <Comments contentId={content.id} />
            <p className="text-sm text-soft">
              Creato da {personName(content.created_by)}. Ultima modifica di {personName(content.updated_by)}, {longDate(content.updated_at)}.
            </p>
          </>
        ) : null}
      </div>

      <footer className="border-t border-line px-5 py-3">
        {asking ? (
          <div role="alertdialog" aria-label="Conferma" className="flex flex-wrap items-center gap-2">
            <p className="mr-auto font-semibold">{asking === 'delete' ? 'Eliminare per tutti?' : 'Hai modifiche non salvate.'}</p>
            <Button autoFocus onClick={() => setAsking(null)}>{asking === 'delete' ? 'No, tieni' : 'Continua'}</Button>
            <Button look="alarm" onClick={() => {
              onClose()
              if (asking === 'delete' && content) void deleteContent(content.id).then((ok) => ok && toast('Contenuto eliminato'))
            }}>
              {asking === 'delete' ? 'Elimina' : 'Non salvare'}
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-1">
            {content ? (
              <>
                <Button look="quiet" onClick={() => setAsking('delete')}><Trash2 size={17} /> Elimina</Button>
                <Button look="quiet" onClick={() => onDuplicate(next.title ? next : fieldsOf(content))} disabled={dirty} title={dirty ? 'Salva prima di duplicare' : undefined}>
                  <Copy size={17} /> Duplica
                </Button>
              </>
            ) : null}
            <Button type="submit" form="content-form" look="main" className="ml-auto" disabled={busy || (Boolean(content) && !dirty)}>
              {busy ? 'Salvo…' : content ? 'Salva modifiche' : 'Crea contenuto'}
            </Button>
          </div>
        )}
      </footer>
    </Dialog>
  )
}

/** Quello che vede il cliente: niente campi, solo il contenuto e la sua risposta. */
function ReadSheet({ content, onClose }: { content: Content; onClose: () => void }) {
  const { reviewContent } = useData()
  const toast = useToast()
  const [changing, setChanging] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  async function answer(approve: boolean) {
    setBusy(true)
    const ok = await reviewContent(content.id, approve, note)
    setBusy(false)
    if (!ok) return
    toast(approve ? 'Approvato' : 'Richiesta inviata')
    onClose()
  }

  return (
    <Dialog label={content.title} variant="sheet" onClose={onClose}>
      <DialogHeader title={content.title} onClose={onClose} />
      <div className="flex-1 space-y-5 overflow-y-auto px-5 pt-1 pb-6">
        <CompanyLine />
        <div className="space-y-2">
          <p className="flex items-center gap-2.5"><KindTile kind={content.kind} className="size-6 rounded" />
            {KIND_META[content.kind].label}{content.platforms.length > 0 ? ` su ${content.platforms.map((p) => PLATFORM_META[p].label).join(', ')}` : ''}</p>
          <p className="flex items-center gap-2.5"><StatusDot status={content.status} size={24} /> {STATUS_META[content.status].label}</p>
          <p className="font-semibold first-letter:uppercase">{longDate(content.scheduled_at)}</p>
        </div>
        {content.caption ? <p className="rounded-md bg-wash p-4 whitespace-pre-wrap [overflow-wrap:anywhere]">{content.caption}</p> : null}
        {content.link ? (
          <a href={content.link} target="_blank" rel="noopener noreferrer" className="btn btn-plain"><ExternalLink size={17} /> Apri il materiale</a>
        ) : null}
        <Comments contentId={content.id} />
      </div>
      {content.status === 'review' ? (
        <footer className="border-t border-line px-5 py-3">
          {changing ? (
            <form onSubmit={(e) => { e.preventDefault(); void answer(false) }} className="space-y-2">
              <Field label="Cosa va cambiato?">
                {(id) => <textarea id={id} rows={3} required maxLength={2000} autoFocus className="field" value={note} onChange={(e) => setNote(e.target.value)} />}
              </Field>
              <div className="flex justify-end gap-2">
                <Button onClick={() => setChanging(false)}>Indietro</Button>
                <Button type="submit" look="main" disabled={busy || !note.trim()}>Invia richiesta</Button>
              </div>
            </form>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={() => setChanging(true)} disabled={busy}>Chiedi modifiche</Button>
              <Button look="go" onClick={() => void answer(true)} disabled={busy}>Approva</Button>
            </div>
          )}
        </footer>
      ) : null}
    </Dialog>
  )
}

function CompanyLine() {
  const { company } = useCompany()
  return <p className="flex items-center gap-2.5 font-semibold"><WorkspaceMark workspace={company} size={28} /> {company.name}</p>
}

function Choice({ legend, children }: { legend: string; children: ReactNode }) {
  return <fieldset><legend className="mb-1 text-sm font-semibold">{legend}</legend>{children}</fieldset>
}

function Comments({ contentId }: { contentId: string }) {
  const { me } = useCompany()
  const { comments, personName, addComment, deleteComment } = useData()
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const list = comments.filter((c) => c.content_id === contentId).sort((a, b) => a.created_at.localeCompare(b.created_at))

  const authorOf = (c: Comment) => (c.from_client ? 'Cliente' : personName(c.author_id))

  async function send(e: FormEvent) {
    e.preventDefault()
    if (!body.trim()) return
    setBusy(true)
    if (await addComment(contentId, body.trim())) setBody('')
    setBusy(false)
  }

  return (
    <section aria-label="Commenti" className="border-t border-line pt-4">
      <h3 className="mb-3 font-semibold">Commenti</h3>
      <ul className="space-y-3">
        {list.map((c) => (
          <li key={c.id} className="flex gap-2.5">
            <Avatar id={c.author_id ?? ''} name={authorOf(c)} size={28} />
            <div className="min-w-0 flex-1">
              <p className="text-sm"><span className="font-semibold">{authorOf(c)}</span>{' '}
                <span className="text-soft">{format(parseISO(c.created_at), 'd/M HH:mm')}</span></p>
              <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{c.body}</p>
            </div>
            {c.author_id === me.user_id || canManage(me.role) ? (
              <button type="button" aria-label="Elimina commento" title="Elimina commento" onClick={() => void deleteComment(c.id)}
                className="self-start rounded p-2 text-soft hover:bg-alarm-wash hover:text-alarm"><Trash2 size={15} /></button>
            ) : null}
          </li>
        ))}
      </ul>
      <form onSubmit={send} className={`flex gap-2 ${list.length > 0 ? 'mt-4' : ''}`}>
        <input aria-label="Scrivi un commento" className="field" maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Scrivi un commento" />
        <Button type="submit" aria-label="Invia commento" disabled={busy || !body.trim()}><Send size={17} /></Button>
      </form>
    </section>
  )
}

