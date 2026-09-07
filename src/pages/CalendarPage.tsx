import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
} from 'date-fns'
import { it } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { keepTime, monthTitle, STATUS_META, videoTime, videosOnDay, weekStart } from '../lib'
import { useStore } from '../store'
import type { Platform, Video, VideoStatus } from '../types'
import { VideoDrawer } from '../components/VideoDrawer'
import { Chip, GhostButton, PlatformDots, PrimaryButton, StatusBadge } from '../components/ui'

type View = 'mese' | 'settimana'

export function CalendarPage() {
  const { videos, companies, updateVideo } = useStore()
  const [cursor, setCursor] = useState(() => new Date())
  const [view, setView] = useState<View>('mese')
  const [companyId, setCompanyId] = useState<string>('all')
  const [platform, setPlatform] = useState<Platform | 'all'>('all')
  const [status, setStatus] = useState<VideoStatus | 'all'>('all')
  const [editing, setEditing] = useState<Video | null>(null)
  const [creating, setCreating] = useState<Date | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    return videos.filter((v) => {
      if (companyId !== 'all' && v.companyId !== companyId) return false
      if (platform !== 'all' && !v.platforms.includes(platform)) return false
      if (status !== 'all' && v.status !== status) return false
      return true
    })
  }, [videos, companyId, platform, status])

  const monthDays = useMemo(() => {
    const start = weekStart(startOfMonth(cursor))
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 })
    return eachDayOfInterval({ start, end })
  }, [cursor])

  const weekDays = useMemo(() => {
    const start = weekStart(cursor)
    return eachDayOfInterval({ start, end: endOfWeek(start, { weekStartsOn: 1 }) })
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

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-rule px-5 py-3">
        <div className="mr-auto">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">Muro editoriale</p>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-[32px] capitalize leading-none text-ink">{monthTitle(cursor)}</h1>
            <div className="ml-1 flex items-center gap-1">
              <GhostButton
                type="button"
                onClick={() => setCursor(view === 'mese' ? addMonths(cursor, -1) : addDays(cursor, -7))}
                className="!px-2"
              >
                <ChevronLeft size={16} />
              </GhostButton>
              <GhostButton type="button" onClick={() => setCursor(new Date())}>
                Oggi
              </GhostButton>
              <GhostButton
                type="button"
                onClick={() => setCursor(view === 'mese' ? addMonths(cursor, 1) : addDays(cursor, 7))}
                className="!px-2"
              >
                <ChevronRight size={16} />
              </GhostButton>
            </div>
          </div>
        </div>
        <div className="flex rounded-full border border-rule bg-paper-2 p-0.5 text-xs font-semibold">
          {(['mese', 'settimana'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`rounded-full px-3 py-1.5 capitalize ${view === v ? 'bg-ink text-paper' : 'text-mute'}`}
            >
              {v}
            </button>
          ))}
        </div>
        <PrimaryButton type="button" onClick={() => setCreating(new Date())}>
          <Plus size={16} /> Nuovo video
        </PrimaryButton>
      </header>

      <div className="flex flex-wrap items-center gap-2 border-b border-rule px-5 py-2.5">
        <Chip active={companyId === 'all'} onClick={() => setCompanyId('all')}>
          Tutte le aziende
        </Chip>
        {companies.map((c) => (
          <Chip key={c.id} color={c.color} active={companyId === c.id} onClick={() => setCompanyId(c.id)}>
            {c.name}
          </Chip>
        ))}
        <span className="mx-1 h-4 w-px bg-rule" />
        <select
          value={platform}
          onChange={(e) => setPlatform(e.target.value as Platform | 'all')}
          className="rounded-full border border-rule bg-paper-2 px-3 py-1 text-xs font-semibold"
        >
          <option value="all">Tutte le piattaforme</option>
          <option value="instagram">Instagram</option>
          <option value="tiktok">TikTok</option>
          <option value="youtube">YouTube</option>
          <option value="facebook">Facebook</option>
          <option value="linkedin">LinkedIn</option>
          <option value="x">X</option>
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as VideoStatus | 'all')}
          className="rounded-full border border-rule bg-paper-2 px-3 py-1 text-xs font-semibold"
        >
          <option value="all">Tutti gli stati</option>
          {Object.entries(STATUS_META).map(([k, m]) => (
            <option key={k} value={k}>
              {m.label}
            </option>
          ))}
        </select>
        <p className="ml-auto text-xs text-mute">
          {filtered.length} contenuti · trascina un video su un altro giorno per riprogrammare
        </p>
      </div>

      {view === 'mese' ? (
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
            return (
              <div
                key={day.toISOString()}
                className={`cal-cell group flex min-h-[132px] flex-col p-1.5 ${outside ? 'bg-paper/70' : 'bg-paper-2'} ${
                  today && isSameMonth(day, cursor) ? 'bg-amber-50/80' : ''
                }`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => onDropDay(day)}
                onDoubleClick={() => {
                  const when = new Date(day)
                  when.setHours(10, 0, 0, 0)
                  setCreating(when)
                }}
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
                    onClick={() => {
                      const when = new Date(day)
                      when.setHours(10, 0, 0, 0)
                      setCreating(when)
                    }}
                  >
                    <Plus size={14} />
                  </button>
                </div>
                <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
                  {items.map((video) => {
                    const company = companyOf(video.companyId)
                    return (
                      <button
                        key={video.id}
                        type="button"
                        draggable
                        onDragStart={() => setDragId(video.id)}
                        onClick={() => setEditing(video)}
                        className="flex w-full items-start gap-1.5 rounded-lg border border-transparent bg-white px-1.5 py-1 text-left shadow-sm hover:border-ink/15"
                        style={{ borderLeft: `3px solid ${company?.color ?? '#999'}` }}
                      >
                        <span className="mt-0.5 min-w-0 flex-1">
                          <span className="block truncate text-[11.5px] font-semibold leading-tight text-ink">
                            {video.title}
                          </span>
                          <span className="mt-0.5 flex items-center gap-1 text-[10px] text-mute">
                            {videoTime(video)} · {company?.initials}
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
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-auto bg-paper-2">
          <div className="grid min-h-full grid-cols-7 border-l border-rule">
            {weekDays.map((day) => {
              const items = videosOnDay(filtered, day)
              const today = isToday(day)
              return (
                <section
                  key={day.toISOString()}
                  className="flex min-h-[640px] flex-col border-r border-rule"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => onDropDay(day)}
                >
                  <header className={`border-b border-rule px-3 py-3 ${today ? 'bg-amber-50' : 'bg-paper'}`}>
                    <p className="text-[11px] uppercase tracking-widest text-mute">
                      {format(day, 'EEEE', { locale: it })}
                    </p>
                    <p className={`font-display text-3xl ${today ? 'text-ember' : 'text-ink'}`}>{format(day, 'd')}</p>
                  </header>
                  <div className="flex flex-1 flex-col gap-2 p-2">
                    <button
                      type="button"
                      className="rounded-xl border border-dashed border-rule py-2 text-xs text-mute hover:border-ember hover:text-ember"
                      onClick={() => {
                        const when = new Date(day)
                        when.setHours(10, 0, 0, 0)
                        setCreating(when)
                      }}
                    >
                      + slot
                    </button>
                    {items.map((video) => {
                      const company = companyOf(video.companyId)
                      return (
                        <button
                          key={video.id}
                          type="button"
                          draggable
                          onDragStart={() => setDragId(video.id)}
                          onClick={() => setEditing(video)}
                          className="rounded-xl bg-white p-3 text-left shadow-sm"
                          style={{ borderTop: `4px solid ${company?.color ?? '#999'}` }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[11px] font-semibold text-mute">
                              {videoTime(video)} · {company?.name}
                            </p>
                            <StatusBadge status={video.status} />
                          </div>
                          <p className="mt-1 font-semibold leading-snug text-ink">{video.title}</p>
                          <div className="mt-2 flex items-center justify-between">
                            <PlatformDots platforms={video.platforms} />
                            <span className="text-[11px] text-mute">{video.assignee.split(' ')[0]}</span>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </section>
              )
            })}
          </div>
        </div>
      )}

      <VideoDrawer video={editing} createOn={creating} onClose={() => { setEditing(null); setCreating(null) }} />
    </div>
  )
}
