import { format, parseISO } from 'date-fns'
import { X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FORMAT_META, PIPELINE, PLATFORM_META, STATUS_META, uid } from '../lib'
import { useStore } from '../store'
import type { Format, Platform, Video, VideoStatus } from '../types'
import { FieldLabel, GhostButton, PrimaryButton, Select, TextArea, TextInput } from './ui'

const ALL_PLATFORMS: Platform[] = ['instagram', 'tiktok', 'youtube', 'facebook', 'linkedin', 'x']
const FORMATS = Object.keys(FORMAT_META) as Format[]

const empty = (companyId: string, when: Date): Video => ({
  id: uid(),
  companyId,
  title: '',
  caption: '',
  platforms: ['instagram'],
  status: 'idea',
  scheduledAt: when.toISOString(),
  durationSec: 30,
  format: 'reel',
  hue: Math.floor(Math.random() * 360),
  assignee: '',
  hashtags: [],
  notes: '',
  brief: '',
})

type Props = {
  video: Video | null
  createOn: Date | null
  onClose: () => void
}

export function VideoDrawer({ video, createOn, onClose }: Props) {
  const { companies, addVideo, updateVideo, deleteVideo } = useStore()
  const open = Boolean(video || createOn)
  const initial = useMemo(() => {
    if (video) return video
    if (createOn) return empty(companies[0]?.id ?? '', createOn)
    return null
  }, [video, createOn, companies])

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
          <p className="mt-2 text-sm text-mute">
            Aggiungi un cliente nel roster, poi torna qui a programmare i video.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <GhostButton type="button" onClick={onClose}>
              Chiudi
            </GhostButton>
            <Link to="/aziende" className="inline-flex items-center rounded-full bg-ember px-4 py-2 text-sm font-semibold text-white" onClick={onClose}>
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
      <aside
        className="flex h-full w-full max-w-[440px] flex-col bg-paper-2 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between border-b border-rule px-5 py-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-mute">
              {video ? 'Scheda video' : 'Nuovo video'}
            </p>
            <h2 className="font-display text-2xl leading-tight text-ink">
              {draft.title || 'Senza titolo'}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-mute hover:bg-paper">
            <X size={18} />
          </button>
        </header>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div>
            <FieldLabel>Titolo del contenuto</FieldLabel>
            <TextInput value={draft.title} onChange={(e) => patch('title', e.target.value)} placeholder="Es. Dietro le quinte del forno" />
          </div>
          <div className="grid grid-cols-2 gap-3">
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
              <FieldLabel>Formato</FieldLabel>
              <Select value={draft.format} onChange={(e) => patch('format', e.target.value as Format)}>
                {FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {FORMAT_META[f]}
                  </option>
                ))}
              </Select>
            </div>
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Stato produzione</FieldLabel>
              <Select value={draft.status} onChange={(e) => patch('status', e.target.value as VideoStatus)}>
                {PIPELINE.concat('failed').map((s) => (
                  <option key={s} value={s}>
                    {STATUS_META[s].label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Durata (sec)</FieldLabel>
              <TextInput
                type="number"
                min={0}
                value={draft.durationSec}
                onChange={(e) => patch('durationSec', Number(e.target.value))}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Data e ora di uscita</FieldLabel>
              <TextInput
                type="datetime-local"
                value={local}
                onChange={(e) => patch('scheduledAt', new Date(e.target.value).toISOString())}
              />
            </div>
            <div>
              <FieldLabel>Assegnato a</FieldLabel>
              <TextInput
                value={draft.assignee}
                onChange={(e) => patch('assignee', e.target.value)}
                placeholder="Nome"
              />
            </div>
          </div>
          <div>
            <FieldLabel>Caption</FieldLabel>
            <TextArea rows={5} value={draft.caption} onChange={(e) => patch('caption', e.target.value)} />
            <p className="mt-1 text-right text-[11px] text-mute">{draft.caption.length} caratteri</p>
          </div>
          <div>
            <FieldLabel>Hashtag (separati da spazio)</FieldLabel>
            <TextInput
              value={draft.hashtags.join(' ')}
              onChange={(e) =>
                patch(
                  'hashtags',
                  e.target.value
                    .split(/\s+/)
                    .map((h) => h.trim())
                    .filter(Boolean),
                )
              }
            />
          </div>
          <div>
            <FieldLabel>Brief cliente</FieldLabel>
            <TextArea rows={3} value={draft.brief} onChange={(e) => patch('brief', e.target.value)} />
          </div>
          <div>
            <FieldLabel>Note interne</FieldLabel>
            <TextArea rows={3} value={draft.notes} onChange={(e) => patch('notes', e.target.value)} />
          </div>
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
              Salva nel calendario
            </PrimaryButton>
          </div>
        </footer>
      </aside>
    </div>
  )
}
