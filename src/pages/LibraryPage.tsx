import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { FileText, Image as ImageIcon, Music, Video } from 'lucide-react'
import { useState } from 'react'
import { uid } from '../lib'
import { useStore } from '../store'
import type { AssetKind } from '../types'
import { Chip, Empty, GhostButton, PrimaryButton, Select, TextInput } from '../components/ui'

const ICONS: Record<AssetKind, typeof Video> = {
  video: Video,
  image: ImageIcon,
  audio: Music,
  doc: FileText,
}

export function LibraryPage() {
  const { assets, companies, addAsset } = useStore()
  const [companyId, setCompanyId] = useState('all')
  const [kind, setKind] = useState<AssetKind | 'all'>('all')
  const [name, setName] = useState('')
  const [newKind, setNewKind] = useState<AssetKind>('video')
  const [forCompany, setForCompany] = useState(companies[0]?.id ?? '')

  const list = assets.filter((a) => {
    if (companyId !== 'all' && a.companyId !== companyId) return false
    if (kind !== 'all' && a.kind !== kind) return false
    return true
  })

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">Archivio</p>
      <h1 className="font-display text-4xl">Libreria media</h1>
      <p className="mt-1 text-sm text-mute">B-roll, still, audio, LUT e documenti di brand per ogni cliente.</p>

      <div className="mt-4 flex flex-wrap gap-2">
        <Chip active={companyId === 'all'} onClick={() => setCompanyId('all')}>
          Tutte
        </Chip>
        {companies.map((c) => (
          <Chip key={c.id} color={c.color} active={companyId === c.id} onClick={() => setCompanyId(c.id)}>
            {c.name}
          </Chip>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {(['all', 'video', 'image', 'audio', 'doc'] as const).map((k) => (
          <GhostButton key={k} type="button" onClick={() => setKind(k)} className={kind === k ? '!bg-ink !text-paper' : ''}>
            {k === 'all' ? 'Tutti i tipi' : k}
          </GhostButton>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-end gap-2 rounded-2xl border border-rule bg-paper-2 p-4">
        <TextInput className="max-w-xs" placeholder="Nome asset" value={name} onChange={(e) => setName(e.target.value)} />
        <Select value={newKind} onChange={(e) => setNewKind(e.target.value as AssetKind)}>
          <option value="video">video</option>
          <option value="image">image</option>
          <option value="audio">audio</option>
          <option value="doc">doc</option>
        </Select>
        <Select value={forCompany} onChange={(e) => setForCompany(e.target.value)}>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <PrimaryButton
          type="button"
          disabled={!name.trim()}
          onClick={() => {
            addAsset({
              id: uid(),
              companyId: forCompany,
              name,
              kind: newKind,
              tags: [],
              addedAt: new Date().toISOString(),
            })
            setName('')
          }}
        >
          Cataloga
        </PrimaryButton>
      </div>

      {list.length === 0 ? (
        <div className="mt-6">
          <Empty title="Nessun file" hint="Cataloga un asset o cambia filtro." />
        </div>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((asset) => {
            const c = companies.find((x) => x.id === asset.companyId)
            const Icon = ICONS[asset.kind]
            return (
              <article key={asset.id} className="rounded-2xl border border-rule bg-paper-2 p-4">
                <div className="mb-3 flex h-28 items-center justify-center rounded-xl bg-ink text-paper">
                  <Icon size={28} />
                </div>
                <p className="font-semibold">{asset.name}</p>
                <p className="text-xs text-mute">
                  {c?.name} · {asset.kind} · {format(parseISO(asset.addedAt), 'd MMM yyyy', { locale: it })}
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {asset.tags.map((t) => (
                    <span key={t} className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold">
                      {t}
                    </span>
                  ))}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
