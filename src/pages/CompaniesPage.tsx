import { useState } from 'react'
import { formatNumber, uid } from '../lib'
import { useStore } from '../store'
import type { Company, Platform } from '../types'
import { CompanyMark, FieldLabel, GhostButton, PrimaryButton, TextArea, TextInput } from '../components/ui'

export function CompaniesPage() {
  const { companies, videos, addCompany, updateCompany, deleteCompany } = useStore()
  const [selected, setSelected] = useState<string | null>(companies[0]?.id ?? null)
  const [creating, setCreating] = useState(false)
  const company = companies.find((c) => c.id === selected)

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <header className="flex items-end justify-between gap-3 border-b border-rule px-6 py-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">Roster clienti</p>
          <h1 className="font-display text-4xl">Aziende che segui</h1>
        </div>
        <div className="flex gap-2">
          <PrimaryButton type="button" onClick={() => setCreating(true)}>
            Nuova azienda
          </PrimaryButton>
        </div>
      </header>
      <div className="grid min-h-0 flex-1 lg:grid-cols-[340px_1fr]">
        <aside className="overflow-y-auto border-r border-rule p-4">
          <div className="space-y-2">
            {companies.length === 0 ? (
              <p className="px-2 py-8 text-sm text-mute">Nessuna azienda. Crea la prima dal pulsante in alto.</p>
            ) : null}
            {companies.map((c) => {
              const count = videos.filter((v) => v.companyId === c.id).length
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelected(c.id)}
                  className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left ${
                    selected === c.id ? 'border-ink bg-paper-2' : 'border-transparent hover:bg-paper-2'
                  }`}
                >
                  <CompanyMark company={c} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{c.name}</span>
                    <span className="block truncate text-xs text-mute">
                      {c.city} · {c.industry}
                    </span>
                  </span>
                  <span className="text-xs font-semibold text-mute">{count}</span>
                </button>
              )
            })}
          </div>
        </aside>
        <section className="overflow-y-auto p-6">
          {creating ? (
            <CompanyForm
              onCancel={() => setCreating(false)}
              onSave={(c) => {
                addCompany(c)
                setSelected(c.id)
                setCreating(false)
              }}
            />
          ) : company ? (
            <CompanyDetail
              key={company.id}
              company={company}
              videoCount={videos.filter((v) => v.companyId === company.id).length}
              onSave={(patch) => updateCompany(company.id, patch)}
              onDelete={() => {
                deleteCompany(company.id)
                setSelected(companies.find((c) => c.id !== company.id)?.id ?? null)
              }}
            />
          ) : (
            <p className="text-mute">Seleziona un’azienda.</p>
          )}
        </section>
      </div>
    </div>
  )
}

function CompanyDetail({
  company,
  videoCount,
  onSave,
  onDelete,
}: {
  company: Company
  videoCount: number
  onSave: (patch: Partial<Company>) => void
  onDelete: () => void
}) {
  const [notes, setNotes] = useState(company.notes)
  const [voice, setVoice] = useState(company.brandVoice)
  const [quota, setQuota] = useState(String(company.monthlyQuota))

  return (
    <div className="max-w-3xl">
      <div className="flex items-center gap-4">
        <CompanyMark company={company} size={56} />
        <div>
          <h2 className="font-display text-3xl">{company.name}</h2>
          <p className="text-sm text-mute">
            {company.industry} · {company.city} · referente {company.contact}
          </p>
        </div>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Video in calendario" value={String(videoCount)} />
        <Stat label="Quota / mese" value={String(company.monthlyQuota)} />
        <Stat
          label="Follower totali"
          value={formatNumber(company.platforms.reduce((a, p) => a + p.followers, 0))}
        />
      </div>
      <div className="mt-6">
        <h3 className="mb-2 text-sm font-semibold">Profili social</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {company.platforms.map((p) => (
            <div key={p.platform} className="rounded-xl border border-rule bg-paper-2 px-4 py-3">
              <p className="text-[11px] uppercase tracking-widest text-mute">{p.platform}</p>
              <p className="font-semibold">{p.handle}</p>
              <p className="text-sm text-mute">{formatNumber(p.followers)} follower</p>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-6 space-y-4">
        <div>
          <FieldLabel>Voce di brand</FieldLabel>
          <TextArea value={voice} onChange={(e) => setVoice(e.target.value)} rows={3} />
        </div>
        <div>
          <FieldLabel>Note operative</FieldLabel>
          <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
        </div>
        <div className="max-w-xs">
          <FieldLabel>Quota video mensile</FieldLabel>
          <TextInput type="number" value={quota} onChange={(e) => setQuota(e.target.value)} />
        </div>
        <div className="flex gap-2">
          <PrimaryButton
            type="button"
            onClick={() => onSave({ notes, brandVoice: voice, monthlyQuota: Number(quota) })}
          >
            Salva scheda
          </PrimaryButton>
          <button type="button" className="text-sm font-semibold text-red-700" onClick={onDelete}>
            Rimuovi dal roster
          </button>
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-rule bg-paper-2 p-4">
      <p className="font-display text-3xl">{value}</p>
      <p className="text-xs text-mute">{label}</p>
    </div>
  )
}

function CompanyForm({ onSave, onCancel }: { onSave: (c: Company) => void; onCancel: () => void }) {
  const [name, setName] = useState('')
  const [industry, setIndustry] = useState('')
  const [city, setCity] = useState('')
  const [contact, setContact] = useState('')
  const [handle, setHandle] = useState('')

  return (
    <div className="max-w-lg space-y-3">
      <h2 className="font-display text-3xl">Nuova azienda</h2>
      <TextInput placeholder="Nome" value={name} onChange={(e) => setName(e.target.value)} />
      <TextInput placeholder="Settore" value={industry} onChange={(e) => setIndustry(e.target.value)} />
      <TextInput placeholder="Città" value={city} onChange={(e) => setCity(e.target.value)} />
      <TextInput placeholder="Referente" value={contact} onChange={(e) => setContact(e.target.value)} />
      <TextInput placeholder="Handle Instagram" value={handle} onChange={(e) => setHandle(e.target.value)} />
      <div className="flex gap-2">
        <PrimaryButton
          type="button"
          disabled={!name.trim()}
          onClick={() => {
            const initials = name
              .split(' ')
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()
            onSave({
              id: uid(),
              name,
              industry,
              city,
              contact,
              email: '',
              color: '#d44512',
              initials,
              monthlyQuota: 8,
              notes: '',
              brandVoice: '',
              hashtags: [],
              platforms: handle
                ? [{ platform: 'instagram' as Platform, handle, followers: 0 }]
                : [],
            })
          }}
        >
          Aggiungi
        </PrimaryButton>
        <GhostButton type="button" onClick={onCancel}>
          Annulla
        </GhostButton>
      </div>
    </div>
  )
}
