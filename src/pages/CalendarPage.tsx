import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
} from 'date-fns'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  KIND_CREATE_LABEL,
  KIND_META,
  KINDS,
  contentKind,
  keepTime,
  monthTitle,
  videoTime,
  videosOnDay,
  weekStart,
  type ContentKind,
} from '../lib'
import { useStore } from '../store'
import type { Video, VideoStatus } from '../types'
import { VideoDrawer } from '../components/VideoDrawer'
import { Chip, GhostButton, PlatformDots } from '../components/ui'

function atTen(day: Date) {
  const when = new Date(day)
  when.setHours(10, 0, 0, 0)
  return when
}

export function CalendarPage() {
  const { videos, companies, updateVideo } = useStore()
  const [cursor, setCursor] = useState(() => new Date())
  const [companyId, setCompanyId] = useState<string>('all')
  const [status, setStatus] = useState<VideoStatus | 'all'>('all')
  const [kindFilter, setKindFilter] = useState<ContentKind | 'all'>('all')
  const [editing, setEditing] = useState<Video | null>(null)
  const [creating, setCreating] = useState<{ day: Date; kind: ContentKind } | null>(null)
  const [pickDay, setPickDay] = useState<string | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    return videos.filter((v) => {
      if (companyId !== 'all' && v.companyId !== companyId) return false
      if (status !== 'all' && v.status !== status) return false
      if (kindFilter !== 'all' && contentKind(v.format) !== kindFilter) return false
      return true
    })
  }, [videos, companyId, status, kindFilter])

  const monthDays = useMemo(() => {
    const start = weekStart(startOfMonth(cursor))
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 })
    return eachDayOfInterval({ start, end })
  }, [cursor])

  function companyOf(id: string) {
    return companies.find((c) => c.id === id)
  }

  function onDropDay(day: Date) {
    if (!dragId) return
    const video = videos.find((v) => v.id === dragId)
    if (video) updateVideo(dragId, { scheduledAt: keepTime(video.scheduledAt, day) })
    setDragId(null)
  }

  function startCreate(day: Date, kind: ContentKind) {
    setPickDay(null)
    setCreating({ day, kind })
  }

  const todoCount = filtered.filter((v) => v.status !== 'done').length

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-rule px-5 py-3">
        <div className="mr-auto">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">Calendario</p>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-[32px] capitalize leading-none text-ink">{monthTitle(cursor)}</h1>
            <div className="ml-1 flex items-center gap-1">
              <GhostButton type="button" onClick={() => setCursor(addMonths(cursor, -1))} className="!px-2">
                <ChevronLeft size={16} />
              </GhostButton>
              <GhostButton type="button" onClick={() => setCursor(new Date())}>
                Oggi
              </GhostButton>
              <GhostButton type="button" onClick={() => setCursor(addMonths(cursor, 1))} className="!px-2">
                <ChevronRight size={16} />
              </GhostButton>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => startCreate(new Date(), kind)}
              className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold text-white"
              style={{ background: KIND_META[kind].color }}
            >
              <Plus size={16} /> {KIND_CREATE_LABEL[kind]}
            </button>
          ))}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2 border-b border-rule px-5 py-2.5">
        {KINDS.map((kind) => (
          <Chip
            key={kind}
            color={KIND_META[kind].color}
            active={kindFilter === kind}
            onClick={() => setKindFilter(kindFilter === kind ? 'all' : kind)}
          >
            {KIND_META[kind].label}
          </Chip>
        ))}
        <span className="mx-1 h-4 w-px bg-rule" />
        <Chip active={status === 'all'} onClick={() => setStatus('all')}>
          Tutti
        </Chip>
        <Chip active={status === 'todo'} onClick={() => setStatus('todo')}>
          Da fare
        </Chip>
        <Chip active={status === 'done'} onClick={() => setStatus('done')}>
          Caricati
        </Chip>
        <span className="mx-1 h-4 w-px bg-rule" />
        <Chip active={companyId === 'all'} onClick={() => setCompanyId('all')}>
          Tutte
        </Chip>
        {companies.map((c) => (
          <Chip key={c.id} color={c.color} active={companyId === c.id} onClick={() => setCompanyId(c.id)}>
            {c.name}
          </Chip>
        ))}
        <p className="ml-auto text-xs text-mute">{todoCount} da fare</p>
      </div>

      <div className="cal-month min-h-[720px] flex-1 bg-paper-2">
        {['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'].map((d) => (
          <div key={d} className="cal-head bg-paper px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-mute">
            {d}
          </div>
        ))}
        {monthDays.map((day) => {
          const items = videosOnDay(filtered, day)
          const outside = !isSameMonth(day, cursor)
          const today = isToday(day)
          const dayKey = day.toISOString()
          const picking = pickDay === dayKey
          return (
            <div
              key={dayKey}
              className={`cal-cell group flex min-h-[132px] flex-col p-1.5 ${outside ? 'bg-paper/70' : 'bg-paper-2'} ${
                today && isSameMonth(day, cursor) ? 'bg-amber-50/80' : ''
              }`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => onDropDay(day)}
              onDoubleClick={() => setPickDay(dayKey)}
            >
              <div className="mb-1 flex items-center justify-between px-1">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${
                    today && isSameMonth(day, cursor) ? 'bg-ember text-white' : outside ? 'text-mute/50' : 'text-ink'
                  }`}
                >
                  {format(day, 'd')}
                </span>
                <button
                  type="button"
                  className="hidden rounded-full p-1 text-mute hover:bg-paper group-hover:block"
                  onClick={(e) => {
                    e.stopPropagation()
                    setPickDay(picking ? null : dayKey)
                  }}
                >
                  <Plus size={14} />
                </button>
              </div>
              {picking ? (
                <div className="mb-1 flex flex-wrap gap-1 px-0.5">
                  {KINDS.map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                      style={{ background: KIND_META[kind].color }}
                      onClick={() => startCreate(atTen(day), kind)}
                    >
                      {KIND_META[kind].label}
                    </button>
                  ))}
                </div>
              ) : null}
              <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
                {items.map((video) => {
                  const company = companyOf(video.companyId)
                  const kind = contentKind(video.format)
                  const meta = KIND_META[kind]
                  const done = video.status === 'done'
                  return (
                    <button
                      key={video.id}
                      type="button"
                      draggable
                      onDragStart={() => setDragId(video.id)}
                      onClick={() => setEditing(video)}
                      className="flex w-full items-start gap-1.5 rounded-lg px-1.5 py-1 text-left shadow-sm hover:brightness-95"
                      style={{
                        background: meta.bg,
                        color: meta.text,
                        borderLeft: `3px solid ${meta.color}`,
                        opacity: done ? 0.5 : 1,
                      }}
                    >
                      <span className="mt-0.5 min-w-0 flex-1">
                        <span className={`block truncate text-[11.5px] font-semibold leading-tight ${done ? 'line-through' : ''}`}>
                          {video.title}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1 text-[10px] opacity-80">
                          {meta.label} · {videoTime(video)} · {company?.initials}
                          <PlatformDots platforms={video.platforms} />
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      <VideoDrawer
        video={editing}
        createOn={creating?.day ?? null}
        createKind={creating?.kind}
        onClose={() => {
          setEditing(null)
          setCreating(null)
        }}
      />
    </div>
  )
}
