import { useState } from 'react'
import { COMPANY_COLORS, initialsFrom, uid } from '../lib'
import { useStore } from '../store'
import type { Company } from '../types'
import { CompanyMark, FieldLabel, GhostButton, PrimaryButton, TextInput } from '../components/ui'

export function CompaniesPage() {
  const { companies, videos, addCompany, updateCompany, deleteCompany } = useStore()
  const [creating, setCreating] = useState(false)

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
      <header className="mb-6 flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">Clienti</p>
          <h1 className="font-display text-4xl">Aziende</h1>
        </div>
        <PrimaryButton type="button" onClick={() => setCreating(true)}>
          Nuova azienda
        </PrimaryButton>
      </header>

      {creating ? (
        <div className="mb-6 max-w-md rounded-2xl border border-rule bg-paper-2 p-4">
          <CompanyForm
            onCancel={() => setCreating(false)}
            onSave={(c) => {
              addCompany(c)
              setCreating(false)
            }}
          />
        </div>
      ) : null}

      {companies.length === 0 && !creating ? (
        <p className="text-sm text-mute">Nessuna azienda. Aggiungine una per iniziare a programmare i caricamenti.</p>
      ) : (
        <ul className="max-w-xl space-y-2">
          {companies.map((c) => {
            const count = videos.filter((v) => v.companyId === c.id && v.status !== 'done').length
            return (
              <li key={c.id} className="rounded-2xl border border-rule bg-paper-2 p-4">
                <CompanyRow
                  company={c}
                  pending={count}
                  onSave={(patch) => updateCompany(c.id, patch)}
                  onDelete={() => deleteCompany(c.id)}
                />
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function CompanyRow({
  company,
  pending,
  onSave,
  onDelete,
}: {
  company: Company
  pending: number
  onSave: (patch: Partial<Company>) => void
  onDelete: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(company.name)
  const [color, setColor] = useState(company.color)

  if (!editing) {
    return (
      <div className="flex items-center gap-3">
        <CompanyMark company={company} size={40} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{company.name}</p>
          <p className="text-xs text-mute">{pending} da caricare</p>
        </div>
        <GhostButton type="button" onClick={() => setEditing(true)}>
          Modifica
        </GhostButton>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <TextInput value={name} onChange={(e) => setName(e.target.value)} />
      <ColorPicker value={color} onChange={setColor} />
      <div className="flex gap-2">
        <PrimaryButton
          type="button"
          disabled={!name.trim()}
          onClick={() => {
            onSave({ name: name.trim(), color, initials: initialsFrom(name) })
            setEditing(false)
          }}
        >
          Salva
        </PrimaryButton>
        <GhostButton type="button" onClick={() => setEditing(false)}>
          Annulla
        </GhostButton>
        <button type="button" className="ml-auto text-sm font-semibold text-red-700" onClick={onDelete}>
          Elimina
        </button>
      </div>
    </div>
  )
}

function CompanyForm({ onSave, onCancel }: { onSave: (c: Company) => void; onCancel: () => void }) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(COMPANY_COLORS[0])

  return (
    <div className="space-y-3">
      <h2 className="font-display text-2xl">Nuova azienda</h2>
      <div>
        <FieldLabel>Nome</FieldLabel>
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome cliente" />
      </div>
      <ColorPicker value={color} onChange={setColor} />
      <div className="flex gap-2">
        <PrimaryButton
          type="button"
          disabled={!name.trim()}
          onClick={() =>
            onSave({
              id: uid(),
              name: name.trim(),
              color,
              initials: initialsFrom(name),
            })
          }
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

function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  return (
    <div>
      <FieldLabel>Colore</FieldLabel>
      <div className="flex gap-2">
        {COMPANY_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            className={`h-7 w-7 rounded-full ${value === c ? 'ring-2 ring-ink ring-offset-2' : ''}`}
            style={{ background: c }}
            aria-label={c}
          />
        ))}
      </div>
    </div>
  )
}
