import { useState, type FormEvent } from 'react'
import { messageOf } from '../backend'
import { WORKSPACE_COLORS } from '../lib'
import { useSession } from '../session'
import { Button, FormError, TextField } from './ui'

export function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  const custom = !WORKSPACE_COLORS.includes(value.toLowerCase())
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold">Colore</legend>
      <div className="flex flex-wrap items-center gap-2">
        {WORKSPACE_COLORS.map((color, i) => (
          <button key={color} type="button" aria-label={`Colore ${i + 1}`} aria-pressed={value === color} onClick={() => onChange(color)}
            className={`size-10 rounded-md border-[3px] border-white ${value === color ? 'ring-2 ring-ink' : ''}`} style={{ background: color }} />
        ))}
        <label className={`relative flex h-10 cursor-pointer items-center gap-2 rounded-md px-2.5 text-sm font-semibold focus-within:ring-2 focus-within:ring-[#2f5bff] ${custom ? 'ring-2 ring-ink' : 'border border-[#b9c4bd] hover:bg-wash'}`}>
          <span className="size-5 rounded-sm" style={{ background: custom ? value : 'conic-gradient(#e5432d, #ffb800, #00b140, #2f5bff, #d6248f, #e5432d)' }} />
          Altro
          <input type="color" aria-label="Altro colore" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
      </div>
    </fieldset>
  )
}

export function CreateWorkspaceForm({ onDone }: { onDone?: (id: string) => void }) {
  const { createWorkspace, workspaces = [] } = useSession()
  const [name, setName] = useState('')
  const [color, setColor] = useState(WORKSPACE_COLORS[workspaces.length % WORKSPACE_COLORS.length])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      onDone?.(await createWorkspace(name, color))
    } catch (err) {
      setError(messageOf(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <TextField label="Nome dell’azienda" required maxLength={80} pattern=".*\S.*" title="Scrivi un nome" autoFocus data-autofocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Es. Pizzeria da Gino" />
      <ColorPicker value={color} onChange={setColor} />
      <FormError>{error}</FormError>
      <Button type="submit" look="main" className="w-full" disabled={busy}>{busy ? 'Creo…' : 'Crea azienda'}</Button>
    </form>
  )
}
