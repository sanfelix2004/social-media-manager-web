import { format, parseISO } from 'date-fns'
import { X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { pasteShortcutLabel, useCopiedVideo } from '../clipboard'
import {
  KIND_CREATE_LABEL,
  KIND_META,
  KINDS,
  PLATFORM_META,
  contentKind,
  kindToFormat,
  matchExistingVideos,
  uid,
  type ContentKind,
} from '../lib'
import { useStore } from '../store'
import type { Format, Platform, Video } from '../types'
import { FieldLabel, GhostButton, PrimaryButton, TextInput } from './ui'

const ALL_PLATFORMS: Platform[] = ['instagram', 'tiktok', 'youtube', 'facebook', 'linkedin', 'x']

function defaultPlatforms(format: Format): Platform[] {
  if (format === 'story') return ['instagram']
  if (format === 'post' || format === 'carousel') return ['instagram', 'facebook']
  return ['instagram', 'tiktok']
}

function empty(companyId: string, when: Date, format: Format): Video {
  return {
    id: uid(),
    companyId,
    title: '',
    platforms: defaultPlatforms(format),
    status: 'todo',
    scheduledAt: when.toISOString(),
    format,
    reminderSent: false,
  }
}

type Props = {
  video: Video | null
  createOn: Date | null
  createKind?: ContentKind
  onClose: () => void
}

export function VideoDrawer({ video, createOn, createKind = 'video', onClose }: Props) {
  const { companies, videos, addVideo, updateVideo, deleteVideo } = useStore()
  const { copyVideo } = useCopiedVideo()
  const open = Boolean(video || createOn)
  const initial = useMemo(() => {
    if (video) return video
    if (createOn) return empty(companies[0]?.id ?? '', createOn, kindToFormat(createKind))
    return null
  }, [video, createOn, createKind, companies])

  const [draft, setDraft] = useState<Video | null>(initial)
  const [touchedMeta, setTouchedMeta] = useState(false)
  const [showMatches, setShowMatches] = useState(false)

  useEffect(() => {
    setDraft(initial)
    setTouchedMeta(false)
    setShowMatches(false)
  }, [initial])

  const matches = useMemo(() => {
    if (!draft?.title.trim()) return []
    return matchExistingVideos(videos, draft.title, {
      excludeId: draft.id,
      preferKind: contentKind(draft.format),
    })
  }, [videos, draft])

  if (!open || !draft) return null

  function applyMatch(match: Video, fillTitle: boolean) {
    setDraft((d) => {
      if (!d) return d
      return {
        ...d,
        title: fillTitle ? match.title : d.title,
        format: match.format,
        platforms: [...match.platforms],
      }
    })
  }

  function patch<K extends keyof Video>(key: K, value: Video[K]) {
    setDraft((d) => (d ? { ...d, [key]: value } : d))
  }

  function onTitleChange(value: string) {
    setDraft((d) => {
      if (!d) return d
      const next = { ...d, title: value }
      if (video || touchedMeta || value.trim().length < 2) return next
      const [best] = matchExistingVideos(videos, value, {
        excludeId: d.id,
        preferKind: contentKind(d.format),
      })
      if (!best) return next
      return {
        ...next,
        format: best.format,
        platforms: [...best.platforms],
      }
    })
    setShowMatches(true)
  }

  function togglePlatform(p: Platform) {
    setTouchedMeta(true)
    setDraft((d) => {
      if (!d) return d
      const has = d.platforms.includes(p)
      return {
        ...d,
        platforms: has ? d.platforms.filter((x) => x !== p) : [...d.platforms, p],
      }
    })
  }

  function save() {
    if (!draft?.title.trim() || !draft.companyId) return
    if (video) updateVideo(video.id, draft)
    else addVideo(draft)
    onClose()
  }

  const local = format(parseISO(draft.scheduledAt), "yyyy-MM-dd'T'HH:mm")

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/40" onClick={onClose}>
      <aside className="flex h-full w-full max-w-[400px] flex-col bg-paper-2 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <header className="flex items-start justify-between border-b border-rule px-5 py-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-mute">
              {video ? 'Modifica' : KIND_CREATE_LABEL[contentKind(draft.format)]}
            </p>
            <h2 className="font-display text-2xl leading-tight text-ink">{draft.title || 'Senza titolo'}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-mute hover:bg-paper">
            <X size={18} />
          </button>
        </header>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="relative">
            <FieldLabel>Cosa caricare</FieldLabel>
            <TextInput
              value={draft.title}
              onChange={(e) => onTitleChange(e.target.value)}
              onFocus={() => setShowMatches(true)}
              onBlur={() => window.setTimeout(() => setShowMatches(false), 120)}
              placeholder="Es. Reel pizza del weekend"
              autoComplete="off"
            />
            {showMatches && matches.length > 0 ? (
              <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-rule bg-paper-2 shadow-lg">
                {matches.map((match) => {
                  const meta = KIND_META[contentKind(match.format)]
                  return (
                    <li key={match.id}>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-paper"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          applyMatch(match, true)
                          setShowMatches(false)
                        }}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-ink">{match.title}</span>
                          <span className="text-[11px] text-mute">Riprende tipo e piattaforme, non la data</span>
                        </span>
                        <span
                          className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                          style={{ background: meta.bg, color: meta.text }}
                        >
                          {meta.label}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : null}
          </div>
          <div>
            <FieldLabel>Tipo</FieldLabel>
            <div className="grid grid-cols-3 gap-1.5">
              {KINDS.map((kind) => {
                const meta = KIND_META[kind]
                const on = contentKind(draft.format) === kind
                return (
                  <button
                    type="button"
                    key={kind}
                    onClick={() => {
                      setTouchedMeta(true)
                      patch('format', kindToFormat(kind))
                    }}
                    className="rounded-xl border px-2 py-2 text-center text-[12px] font-semibold"
                    style={
                      on
                        ? { background: meta.bg, color: meta.text, borderColor: meta.color }
                        : { background: 'transparent', color: '#6b635c', borderColor: '#e6dfd4' }
                    }
                  >
                    {meta.label}
                  </button>
                )
              })}
            </div>
          </div>
          <div>
            <FieldLabel>Data e ora</FieldLabel>
            <TextInput
              type="datetime-local"
              value={local}
              onChange={(e) => patch('scheduledAt', new Date(e.target.value).toISOString())}
            />
          </div>
          <div>
            <FieldLabel>Piattaforme</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {ALL_PLATFORMS.map((p) => {
                const on = draft.platforms.includes(p)
                return (
                  <button
                    type="button"
                    key={p}
                    onClick={() => togglePlatform(p)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      on ? 'bg-ink text-paper' : 'bg-paper text-mute'
                    }`}
                  >
                    {PLATFORM_META[p].label}
                  </button>
                )
              })}
            </div>
          </div>
          <label className="flex items-center gap-2 rounded-xl border border-rule bg-paper px-3 py-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={draft.status === 'done'}
              onChange={(e) => patch('status', e.target.checked ? 'done' : 'todo')}
            />
            Già caricato
          </label>
        </div>
        <footer className="flex items-center justify-between border-t border-rule px-5 py-3">
          {video ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="text-sm font-semibold text-red-700 hover:underline"
                onClick={() => {
                  deleteVideo(video.id)
                  onClose()
                }}
              >
                Elimina
              </button>
              <button
                type="button"
                className="text-sm font-semibold text-mute hover:text-ink"
                onClick={() => {
                  copyVideo(draft)
                  onClose()
                }}
              >
                Copia ({pasteShortcutLabel()})
              </button>
            </div>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <GhostButton type="button" onClick={onClose}>
              Annulla
            </GhostButton>
            <PrimaryButton type="button" onClick={save} disabled={!draft.title.trim() || !draft.companyId}>
              Salva
            </PrimaryButton>
          </div>
        </footer>
      </aside>
    </div>
  )
}
