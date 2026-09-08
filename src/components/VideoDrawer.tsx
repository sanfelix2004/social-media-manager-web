import { format, parseISO } from 'date-fns'
import { X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  KIND_CREATE_LABEL,
  KIND_META,
  KINDS,
  PLATFORM_META,
  contentKind,
  kindToFormat,
  uid,
  type ContentKind,
} from '../lib'
import { useStore } from '../store'
import type { Format, Platform, Video } from '../types'
import { FieldLabel, GhostButton, PrimaryButton, Select, TextInput } from './ui'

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
  }
}

type Props = {
  video: Video | null
  createOn: Date | null
  createKind?: ContentKind
  onClose: () => void
}

export function VideoDrawer({ video, createOn, createKind = 'video', onClose }: Props) {
  const { companies, addVideo, updateVideo, deleteVideo } = useStore()
  const open = Boolean(video || createOn)
  const initial = useMemo(() => {
    if (video) return video
    if (createOn) return empty(companies[0]?.id ?? '', createOn, kindToFormat(createKind))
    return null
  }, [video, createOn, createKind, companies])

  const [draft, setDraft] = useState<Video | null>(initial)

  useEffect(() => {
    setDraft(initial)
  }, [initial])

  if (!open || !draft) return null

  if (!video && companies.length === 0) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40" onClick={onClose}>
        <div className="max-w-sm rounded-2xl bg-paper-2 p-6 text-center shadow-2xl" onClick={(e) => e.stopPropagation()}>
          <p className="font-display text-2xl">Prima un’azienda</p>
          <p className="mt-2 text-sm text-mute">Aggiungi un’azienda, poi programma i caricamenti.</p>
          <div className="mt-4 flex justify-center gap-2">
            <GhostButton type="button" onClick={onClose}>
              Chiudi
            </GhostButton>
            <Link
              to="/aziende"
              className="inline-flex items-center rounded-full bg-ember px-4 py-2 text-sm font-semibold text-white"
              onClick={onClose}
            >
              Vai alle aziende
            </Link>
          </div>
        </div>
      </div>
    )
  }

  function patch<K extends keyof Video>(key: K, value: Video[K]) {
    setDraft((d) => (d ? { ...d, [key]: value } : d))
  }

  function togglePlatform(p: Platform) {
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
          <div>
            <FieldLabel>Cosa caricare</FieldLabel>
            <TextInput
              value={draft.title}
              onChange={(e) => patch('title', e.target.value)}
              placeholder="Es. Reel pizza del weekend"
            />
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
                    onClick={() => patch('format', kindToFormat(kind))}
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
            <FieldLabel>Azienda</FieldLabel>
            <Select value={draft.companyId} onChange={(e) => patch('companyId', e.target.value)}>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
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
