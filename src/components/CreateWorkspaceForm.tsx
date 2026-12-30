import { useState, type FormEvent } from 'react'
import { messageOf } from '../backend'
import { WORKSPACE_COLORS } from '../lib'
import { useSession } from '../session'
import { Button, FormError, TextField } from './ui'

export function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold">Colore</legend>
      <div className="flex flex-wrap gap-2">
        {WORKSPACE_COLORS.map((color, i) => (
          <button key={color} type="button" aria-label={`Colore ${i + 1}`} aria-pressed={value === color} onClick={() => onChange(color)}
            className={`size-10 rounded-md border-[3px] border-white ${value === color ? 'ring-2 ring-ink' : ''}`} style={{ background: color }} />
        ))}
      </div>
    </fieldset>
  )
}

export function CreateWorkspaceForm({ onDone }: { onDone?: () => void }) {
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
      await createWorkspace(name, color)
      onDone?.()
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
