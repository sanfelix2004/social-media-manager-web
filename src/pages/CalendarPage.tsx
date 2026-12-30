import { addDays, addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, isToday, parseISO, startOfMonth } from 'date-fns'
import { ChevronLeft, ChevronRight, MessageCircle, Plus } from 'lucide-react'
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ContentSheet } from '../components/ContentSheet'
import { Avatar, Button, IconButton, KindTile, StatusDot } from '../components/ui'
import {
  blankContent, byDate, canEdit, cloneOnto, contentsOnDay, dayKey, dayTitle, isLate, keepTime, KIND_META, KINDS,
  monthTitle, PLATFORM_META, timeOf, weekStart,
} from '../lib'
import { readLegacy } from '../legacy'
import { useToast } from '../toast'
import type { Content, ContentFields, Kind } from '../types'
import { useWorkspace } from '../workspace'

type Focus = 'late' | 'review' | 'mine'
type Open = { content: Content | null; initial: ContentFields; key: string }

const FOCUS_TITLE: Record<Focus, string> = { late: 'In ritardo', review: 'Da approvare', mine: 'Assegnati a me' }
const WEEKDAYS = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom']
const isMac = /Mac|iPhone|iPad/.test(navigator.platform)

function useIsPhone() {
  const query = '(max-width: 767px)'
  const [phone, setPhone] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setPhone(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return phone
}

export function CalendarPage() {
  const { contents, comments, me, personName, addContents, updateContent } = useWorkspace()
  const toast = useToast()
  const phone = useIsPhone()
  const editor = canEdit(me.role)
  const [cursor, setCursor] = useState(() => new Date())
  const [view, setView] = useState<'month' | 'list'>('month')
  const [focus, setFocus] = useState<Focus | null>(null)
  const [kind, setKind] = useState<Kind | null>(null)
  const [open, setOpen] = useState<Open | null>(null)
  const [copied, setCopied] = useState<Content | null>(null)
  const [drag, setDrag] = useState<Content | null>(null)
  const [overDay, setOverDay] = useState<string | null>(null)
  const [hoverDay, setHoverDay] = useState<Date | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [hasLegacy] = useState(() => readLegacy().length > 0)

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  const groups = useMemo(() => ({
    late: contents.filter((c) => isLate(c, now)),
    review: contents.filter((c) => c.status === 'review'),
    mine: contents.filter((c) => c.assignee_id === me.user_id && c.status !== 'done'),
  }), [contents, me.user_id, now])

  const commentCount = useMemo(() => {
    const counts = new Map<string, number>()
    for (const c of comments) counts.set(c.content_id, (counts.get(c.content_id) ?? 0) + 1)
    return counts
  }, [comments])

  const visible = (focus ? groups[focus] : contents).filter((c) => !kind || c.kind === kind)
  const asList = phone || view === 'list' || focus !== null

  const days = useMemo(() => eachDayOfInterval({
    start: weekStart(startOfMonth(cursor)),
    end: endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 }),
  }), [cursor])

  const openContent = (content: Content) => setOpen({ content, initial: content, key: content.id })
  const openNew = (day: Date, from?: ContentFields) =>
    setOpen({ content: null, initial: from ?? blankContent(day, kind ?? 'video'), key: crypto.randomUUID() })
  const newDay = () => (isSameMonth(cursor, new Date()) ? new Date() : startOfMonth(cursor))

  async function paste(content: Content, day: Date) {
    if (await addContents([cloneOnto(content, day)])) toast(`Copiato in ${format(day, 'd/M')}`)
  }

  function copy(content: Content) {
    if (!editor) return
    setCopied(content)
  }

  // Scorciatoie: N nuovo, ⌘C sul contenuto sotto il mouse, ⌘V sul giorno sotto il mouse, Esc lascia la copia.
  useEffect(() => {
    if (!editor || open) return
    function onKey(e: KeyboardEvent) {
      if ((e.target as HTMLElement).closest('input, textarea, select, dialog')) return
      const key = e.key.toLowerCase()
      const command = e.metaKey || e.ctrlKey
      if (key === 'escape') setCopied(null)
      else if (key === 'n' && !command && !e.altKey) { e.preventDefault(); openNew(hoverDay ?? newDay()) }
      else if (key === 'c' && command && !window.getSelection()?.toString()) {
        const content = contents.find((c) => c.id === hoverId)
        if (content) { e.preventDefault(); setCopied(content) }
      } else if (key === 'v' && command && copied && hoverDay) { e.preventDefault(); void paste(copied, hoverDay) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function drop(day: Date, asCopy: boolean) {
    if (!drag) return
    if (asCopy) void paste(drag, day)
    else if (!isSameDay(parseISO(drag.scheduled_at), day)) void updateContent(drag.id, { scheduled_at: keepTime(drag.scheduled_at, day) })
    setDrag(null)
    setOverDay(null)
  }

  // Il pannello aperto segue i dati: se un collega elimina il contenuto, si chiude.
  const openStillExists = !open?.content || contents.some((c) => c.id === open.content?.id)

  const card = (content: Content, wide: boolean) => (
    <ContentCard key={content.id} content={content} wide={wide} late={isLate(content, now)} comments={commentCount.get(content.id) ?? 0}
      assignee={content.assignee_id ? { id: content.assignee_id, name: personName(content.assignee_id) } : null}
      draggable={editor && !wide} onOpen={() => openContent(content)} onCopy={() => copy(content)}
      onDrag={(on) => { setDrag(on ? content : null); if (!on) setOverDay(null) }} onHover={(on) => setHoverId(on ? content.id : null)} />
  )

  return (
    <>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 pt-4 pb-3 md:px-6">
        <div className="mr-auto flex items-center gap-1">
          <h1 className="text-2xl first-letter:uppercase md:min-w-72 md:text-[2rem]">{focus ? FOCUS_TITLE[focus] : monthTitle(cursor)}</h1>
          {focus ? <Button look="quiet" onClick={() => setFocus(null)}>Torna al calendario</Button> : (
            <>
              <IconButton label="Mese precedente" onClick={() => setCursor(addMonths(cursor, -1))}><ChevronLeft size={20} /></IconButton>
              <IconButton label="Mese successivo" onClick={() => setCursor(addMonths(cursor, 1))}><ChevronRight size={20} /></IconButton>
              {isSameMonth(cursor, new Date()) ? null : <Button look="quiet" onClick={() => setCursor(new Date())}>Oggi</Button>}
            </>
          )}
        </div>
        {phone || focus ? null : (
          <div role="group" aria-label="Vista" className="flex rounded-md bg-wash p-1">
            {(['month', 'list'] as const).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                className={`min-h-8 rounded px-3 text-sm font-semibold ${view === v ? 'bg-white shadow-sm' : 'text-soft hover:text-ink'}`}>
                {v === 'month' ? 'Mese' : 'Elenco'}
              </button>
            ))}
          </div>
        )}
        {editor ? (
          <Button look="main" onClick={() => openNew(newDay())}
            className="max-md:fixed max-md:right-4 max-md:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] max-md:z-10 max-md:min-h-12 max-md:shadow-lg">
            <Plus size={18} /> Nuovo contenuto
          </Button>
        ) : null}
      </header>

      <div className="flex flex-wrap items-center gap-2 px-4 pb-4 md:px-6">
        <FocusButton active={focus === 'late'} count={groups.late.length} label="In ritardo" alarm onClick={() => setFocus(focus === 'late' ? null : 'late')} />
        <FocusButton active={focus === 'review'} count={groups.review.length} label="Da approvare" onClick={() => setFocus(focus === 'review' ? null : 'review')} />
        {editor ? <FocusButton active={focus === 'mine'} count={groups.mine.length} label="Assegnati a me" onClick={() => setFocus(focus === 'mine' ? null : 'mine')} /> : null}
        <span className="mx-1 hidden h-6 w-px bg-line md:block" />
        {KINDS.map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(kind === k ? null : k)}
            className={`flex min-h-9 items-center gap-2 rounded-md px-2 text-sm font-semibold ${kind === k ? 'bg-ink text-white' : 'text-soft hover:bg-wash hover:text-ink'}`}>
            <KindTile kind={k} className="size-5 rounded-sm" size={12} /> {KIND_META[k].plural}
          </button>
        ))}
      </div>

      {editor && hasLegacy ? (
        <p className="mx-4 mb-4 rounded-md bg-chroma-wash px-4 py-3 md:mx-6">
          In questo browser ci sono contenuti della vecchia versione di Regia.{' '}
          <Link to="/impostazioni" className="font-semibold underline underline-offset-4">Importali dalle impostazioni</Link>
        </p>
      ) : null}

      {asList ? (
        <ContentList
          contents={focus ? visible : visible.filter((c) => isSameMonth(parseISO(c.scheduled_at), cursor))}
          card={card}
          now={now}
          empty={focus ? 'Niente qui. Tutto in ordine.' : editor ? 'Questo mese è ancora vuoto. Crea il primo contenuto.' : 'Questo mese non c’è ancora niente in programma.'}
        />
      ) : (
        <div className="flex flex-1 flex-col" onMouseLeave={() => setHoverDay(null)}>
          <div className="grid grid-cols-7 border-b border-line">
            {WEEKDAYS.map((d) => <div key={d} className="px-3 pb-1.5 text-sm font-semibold text-soft first-letter:uppercase">{d}</div>)}
          </div>
          <div className="month flex-1">
            {days.map((day) => {
              const key = dayKey(day)
              const outside = !isSameMonth(day, cursor)
              return (
                <div key={key} onMouseEnter={() => setHoverDay(day)}
                  className={`group flex min-w-0 flex-col gap-1 p-1.5 ${overDay === key ? 'bg-chroma-wash' : outside ? 'bg-wash' : 'bg-white'}`}
                  onDragOver={(e) => {
                    if (!drag) return
                    e.preventDefault()
                    e.dataTransfer.dropEffect = e.altKey || e.ctrlKey ? 'copy' : 'move'
                    if (overDay !== key) setOverDay(key)
                  }}
                  onDrop={(e) => { e.preventDefault(); drop(day, e.altKey || e.ctrlKey) }}
                  onDoubleClick={(e) => { if (editor && !(e.target as HTMLElement).closest('button')) openNew(day) }}
                  onContextMenu={(e) => { if (copied && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); void paste(copied, day) } }}>
                  <div className="flex h-7 items-center justify-between">
                    <span className={`flex size-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${isToday(day) ? 'bg-chroma text-ink' : outside ? 'text-[#7b877f]' : ''}`}
                      aria-current={isToday(day) ? 'date' : undefined}>
                      {format(day, 'd')}
                    </span>
                    {editor ? (
                      copied ? (
                        <button type="button" onClick={() => void paste(copied, day)} aria-label={`Incolla il ${format(day, 'd/M')}`}
                          className="rounded bg-chroma-wash px-2 py-0.5 text-sm font-semibold text-chroma-ink hover:bg-chroma hover:text-ink">Incolla</button>
                      ) : (
                        <button type="button" onClick={() => openNew(day)} aria-label={`Nuovo contenuto il ${format(day, 'd/M')}`}
                          className="rounded p-1 text-soft opacity-0 group-hover:opacity-100 hover:bg-wash hover:text-ink focus-visible:opacity-100"><Plus size={17} /></button>
                      )
                    ) : null}
                  </div>
                  {contentsOnDay(visible, day).map((c) => card(c, false))}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {copied ? (
        <div role="status" className="sticky bottom-4 z-10 mx-auto mt-4 flex max-w-[calc(100%-2rem)] items-center gap-3 rounded-md bg-ink py-2 pr-2 pl-4 text-white shadow-lg">
          <p className="min-w-0 truncate"><span className="font-semibold">{copied.title}</span> copiato. Scegli i giorni in cui incollarlo{phone ? '' : ` (${isMac ? '⌘V' : 'Ctrl+V'})`}.</p>
          <button type="button" className="min-h-9 rounded bg-white/15 px-3 font-semibold hover:bg-white/25" onClick={() => setCopied(null)}>Fine</button>
        </div>
      ) : null}

      {open && openStillExists ? (
        <ContentSheet key={open.key} content={contents.find((c) => c.id === open.content?.id) ?? null} initial={open.initial}
          onClose={() => setOpen(null)}
          onDuplicate={(from) => openNew(new Date(), cloneOnto(from, addDays(parseISO(from.scheduled_at), 7)))} />
      ) : null}
    </>
  )
}

function FocusButton({ active, count, label, alarm, onClick }: { active: boolean; count: number; label: string; alarm?: boolean; onClick: () => void }) {
  const look = active ? 'border-ink bg-ink text-white' : alarm && count > 0 ? 'border-alarm bg-alarm-wash text-alarm' : 'border-[#b9c4bd] hover:bg-wash'
  return (
    <button type="button" aria-pressed={active} onClick={onClick} disabled={count === 0 && !active}
      className={`flex min-h-9 items-center gap-2 rounded-md border px-3 text-sm font-semibold disabled:border-line disabled:text-soft ${look}`}>
      {label} <span className="tabular-nums">{count}</span>
    </button>
  )
}

function ContentList({ contents, card, empty, now }: { contents: Content[]; card: (c: Content, wide: boolean) => ReactNode; empty: string; now: number }) {
  const [showPast, setShowPast] = useState(false)
  const days = new Map<string, Content[]>()
  for (const c of [...contents].sort(byDate)) {
    const key = dayKey(parseISO(c.scheduled_at))
    days.set(key, [...(days.get(key) ?? []), c])
  }
  if (days.size === 0) return <p className="px-4 py-16 text-center text-soft md:px-6">{empty}</p>
  // Nel mese in corso i giorni passati e conclusi stanno chiusi: in cima c'è quello che resta da fare.
  const today = dayKey(new Date(now))
  const all = [...days]
  const closed = all.filter(([key, list]) => key < today && list.every((c) => c.status === 'done'))
  const collapse = closed.length > 0 && closed.length < all.length
  const shown = collapse && !showPast ? all.filter((day) => !closed.includes(day)) : all
  const hidden = closed.reduce((sum, [, list]) => sum + list.length, 0)
  return (
    <div className="max-w-3xl space-y-6 px-4 pb-28 md:px-6 md:pb-10">
      {collapse ? (
        <Button aria-expanded={showPast} onClick={() => setShowPast(!showPast)}>
          {showPast ? 'Nascondi i già pubblicati' : `Mostra i già pubblicati (${hidden})`}
        </Button>
      ) : null}
      {shown.map(([key, list]) => (
        <section key={key}>
          <h2 className="mb-2 text-base first-letter:uppercase">{dayTitle(parseISO(key))}</h2>
          <div className="space-y-2">{list.map((c) => card(c, true))}</div>
        </section>
      ))}
    </div>
  )
}

function ContentCard({ content, wide, late, comments, assignee, draggable, onOpen, onCopy, onDrag, onHover }: {
  content: Content
  wide: boolean
  late: boolean
  comments: number
  assignee: { id: string; name: string } | null
  draggable: boolean
  onOpen: () => void
  onCopy: () => void
  onDrag: (on: boolean) => void
  onHover: (on: boolean) => void
}) {
  const done = content.status === 'done'
  const style: CSSProperties = { borderColor: late ? 'var(--color-alarm)' : undefined }
  return (
    <button type="button" onClick={onOpen} draggable={draggable} style={style}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = 'copyMove'; e.dataTransfer.setData('text/plain', content.title); onDrag(true) }}
      onDragEnd={() => onDrag(false)}
      onMouseEnter={() => onHover(true)} onMouseLeave={() => onHover(false)}
      onContextMenu={(e) => { if (draggable) { e.preventDefault(); onCopy() } }}
      className={`@container flex w-full min-w-0 items-stretch overflow-hidden rounded border border-line text-left hover:border-soft ${done ? 'bg-wash' : 'bg-white'}`}>
      <KindTile kind={content.kind} className={`${wide ? 'w-11' : 'w-6 @max-[8rem]:w-1.5 @max-[8rem]:[&>svg]:hidden'} ${done ? 'opacity-50' : ''}`} size={wide ? 20 : 13} />
      <span className={`min-w-0 flex-1 ${wide ? 'px-3 py-2.5' : 'px-1.5 py-1'}`}>
        <span className={`font-semibold ${wide ? 'block [overflow-wrap:anywhere]' : 'line-clamp-2 text-[0.8125rem] leading-tight [overflow-wrap:anywhere]'} ${done ? 'text-soft' : ''}`}>{content.title}</span>
        <span className={`flex items-center gap-1.5 text-soft ${wide ? 'mt-0.5 text-sm' : 'text-xs'}`}>
          <span className={`tabular-nums ${late ? 'font-semibold text-alarm' : ''}`}>{timeOf(content.scheduled_at)}</span>
          {wide && late ? <span className="shrink-0 font-semibold text-alarm">in ritardo</span> : null}
          <span className="truncate">{content.platforms.map((p) => (wide ? PLATFORM_META[p].label : PLATFORM_META[p].short)).join(wide ? ', ' : ' ')}</span>
          {comments > 0 ? <span className="flex shrink-0 items-center gap-0.5" title="Commenti"><MessageCircle size={wide ? 14 : 11} />{comments}</span> : null}
        </span>
      </span>
      <span className={`flex shrink-0 items-center ${wide ? 'gap-2 pr-3' : 'flex-col justify-center gap-0.5 pr-1'}`}>
        {assignee ? <span className={wide ? 'flex' : 'flex @max-[8rem]:hidden'}><Avatar id={assignee.id} name={assignee.name} size={wide ? 26 : 16} /></span> : null}
        <StatusDot status={content.status} size={wide ? 24 : 16} />
      </span>
    </button>
  )
}
