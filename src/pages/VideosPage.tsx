import { parseISO } from 'date-fns'
import { useMemo, useState } from 'react'
import { FORMAT_META, PIPELINE, STATUS_META, videoDayLabel } from '../lib'
import { useStore } from '../store'
import type { Video, VideoStatus } from '../types'
import { VideoDrawer } from '../components/VideoDrawer'
import { Chip, CompanyMark, PlatformDots, StatusBadge } from '../components/ui'

export function VideosPage() {
  const { videos, companies, updateVideo } = useStore()
  const [companyId, setCompanyId] = useState('all')
  const [editing, setEditing] = useState<Video | null>(null)
  const [mode, setMode] = useState<'pipeline' | 'lista'>('pipeline')

  const filtered = useMemo(
    () =>
      videos
        .filter((v) => companyId === 'all' || v.companyId === companyId)
        .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
    [videos, companyId],
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-rule px-6 py-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">Produzione contenuti</p>
          <h1 className="font-display text-4xl">Video & pipeline</h1>
        </div>
        <div className="flex rounded-full border border-rule bg-paper-2 p-0.5 text-xs font-semibold">
          {(['pipeline', 'lista'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-full px-3 py-1.5 capitalize ${mode === m ? 'bg-ink text-paper' : 'text-mute'}`}
            >
              {m}
            </button>
          ))}
        </div>
      </header>
      <div className="flex flex-wrap gap-2 border-b border-rule px-6 py-3">
        <Chip active={companyId === 'all'} onClick={() => setCompanyId('all')}>
          Tutte
        </Chip>
        {companies.map((c) => (
          <Chip key={c.id} color={c.color} active={companyId === c.id} onClick={() => setCompanyId(c.id)}>
            {c.name}
          </Chip>
        ))}
      </div>

      {mode === 'pipeline' ? (
        <div className="min-h-0 flex-1 overflow-x-auto px-4 py-4">
          <div className="flex min-h-full gap-3">
            {PIPELINE.map((col) => {
              const items = filtered.filter((v) => v.status === col)
              return (
                <section key={col} className="flex w-72 shrink-0 flex-col rounded-2xl bg-paper-2 p-2">
                  <header className="flex items-center justify-between px-2 py-2">
                    <h2 className="text-sm font-semibold">{STATUS_META[col].label}</h2>
                    <span className="rounded-full bg-paper px-2 text-xs font-bold">{items.length}</span>
                  </header>
                  <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-1">
                    {items.map((video) => {
                      const c = companies.find((x) => x.id === video.companyId)
                      return (
                        <article
                          key={video.id}
                          className="rounded-xl border border-rule bg-white p-3 shadow-sm"
                          style={{ borderTop: `3px solid ${c?.color}` }}
                        >
                          <button type="button" className="w-full text-left" onClick={() => setEditing(video)}>
                            <p className="text-sm font-semibold leading-snug">{video.title}</p>
                            <p className="mt-1 text-[11px] text-mute">
                              {c?.name} · {videoDayLabel(video)}
                            </p>
                          </button>
                          <div className="mt-2 flex items-center justify-between">
                            <PlatformDots platforms={video.platforms} />
                            <select
                              value={video.status}
                              onChange={(e) => updateVideo(video.id, { status: e.target.value as VideoStatus })}
                              className="rounded-md border border-rule bg-paper px-1 py-0.5 text-[10px]"
                            >
                              {PIPELINE.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                </section>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-paper text-[11px] uppercase tracking-widest text-mute">
              <tr>
                <th className="px-6 py-3 font-semibold">Titolo</th>
                <th className="px-3 py-3 font-semibold">Azienda</th>
                <th className="px-3 py-3 font-semibold">Quando</th>
                <th className="px-3 py-3 font-semibold">Formato</th>
                <th className="px-3 py-3 font-semibold">Stato</th>
                <th className="px-3 py-3 font-semibold">Owner</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((video) => {
                const c = companies.find((x) => x.id === video.companyId)
                return (
                  <tr
                    key={video.id}
                    className="cursor-pointer border-t border-rule hover:bg-paper-2"
                    onClick={() => setEditing(video)}
                  >
                    <td className="px-6 py-3 font-semibold">{video.title}</td>
                    <td className="px-3 py-3">
                      <span className="inline-flex items-center gap-2">
                        {c ? <CompanyMark company={c} size={22} /> : null}
                        {c?.name}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-mute">{formatDate(video.scheduledAt)}</td>
                    <td className="px-3 py-3">{FORMAT_META[video.format]}</td>
                    <td className="px-3 py-3">
                      <StatusBadge status={video.status} />
                    </td>
                    <td className="px-3 py-3 text-mute">{video.assignee}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <VideoDrawer video={editing} createOn={null} onClose={() => setEditing(null)} />
    </div>
  )
}

function formatDate(iso: string) {
  return parseISO(iso).toLocaleString('it-IT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}
