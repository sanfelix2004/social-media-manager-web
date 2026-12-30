import { Check, CircleDashed, Clapperboard, Eye, Image, Smartphone, ThumbsUp, X, type LucideIcon } from 'lucide-react'
import {
  useEffect, useId, useRef,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes,
} from 'react'
import { initialsFrom, KIND_META, STATUS_META, textOn } from '../lib'
import type { Kind, Status, Workspace } from '../types'

type Look = 'main' | 'go' | 'plain' | 'quiet' | 'alarm'

export function Button({ look = 'plain', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: Look }) {
  return <button type="button" {...props} className={`btn btn-${look} ${className}`} />
}

export function IconButton({ label, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" title={label} aria-label={label} {...props}
      className={`inline-flex size-10 shrink-0 items-center justify-center rounded-md text-soft hover:bg-wash hover:text-ink disabled:opacity-40 ${className}`} />
  )
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: (id: string, hintId?: string) => ReactNode }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}</label>
      {children(id, hint ? `${id}-hint` : undefined)}
      {hint ? <p id={`${id}-hint`} className="mt-1 text-sm text-soft">{hint}</p> : null}
    </div>
  )
}

export function TextField({ label, hint, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode }) {
  return (
    <Field label={label} hint={hint}>
      {(id, hintId) => <input id={id} aria-describedby={hintId} {...props} className={`field ${props.className ?? ''}`} />}
    </Field>
  )
}

export function SelectField({ label, hint, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: ReactNode }) {
  return (
    <Field label={label} hint={hint}>
      {(id, hintId) => <select id={id} aria-describedby={hintId} {...props} className={`field ${props.className ?? ''}`} />}
    </Field>
  )
}

export function FormError({ children }: { children: ReactNode }) {
  return children ? <p role="alert" className="rounded-md bg-alarm-wash px-3 py-2 text-sm font-semibold text-alarm">{children}</p> : null
}

/** Finestra nativa: blocca lo sfondo, tiene il focus dentro e si chiude con Esc. */
export function Dialog({ label, variant = 'modal', onClose, children }: {
  label: string
  variant?: 'modal' | 'sheet'
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const pressedBackdrop = useRef(false)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    // autoFocus di React agisce prima che la finestra sia visibile: qui serve un segno esplicito.
    dialog?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => dialog?.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={label} className={variant}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      // Chiude solo se il clic è iniziato fuori: selezionare testo e uscire dal bordo non conta.
      onMouseDown={(e) => { pressedBackdrop.current = e.target === ref.current }}
      onClick={(e) => { if (e.target === ref.current && pressedBackdrop.current) onClose() }}>
      {children}
    </dialog>
  )
}

export function DialogHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <header className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
      <h2 className="min-w-0 pt-1.5 text-xl [overflow-wrap:anywhere]">{title}</h2>
      <IconButton label="Chiudi" onClick={onClose}><X size={20} /></IconButton>
    </header>
  )
}

const AVATAR_COLORS = ['#2f5bff', '#d6248f', '#7a3ff2', '#0b7285', '#b3470b', '#101c16']

export function Avatar({ id, name, size = 32 }: { id: string; name: string; size?: number }) {
  const color = AVATAR_COLORS[[...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % AVATAR_COLORS.length]
  return (
    <span aria-hidden title={name} className="inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ width: size, height: size, background: color, fontSize: size * 0.38 }}>
      {initialsFrom(name)}
    </span>
  )
}

export function WorkspaceMark({ workspace, size = 32 }: { workspace: Pick<Workspace, 'name' | 'color'> & { logo?: string | null }; size?: number }) {
  if (workspace.logo) {
    return <img src={workspace.logo} alt="" width={size} height={size} className="shrink-0 rounded-md border border-line bg-white object-contain" style={{ width: size, height: size }} />
  }
  return (
    <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-md font-bold"
      style={{ width: size, height: size, background: workspace.color, color: textOn(workspace.color), fontSize: size * 0.38 }}>
      {initialsFrom(workspace.name)}
    </span>
  )
}

export const KIND_ICON: Record<Kind, LucideIcon> = { video: Clapperboard, post: Image, story: Smartphone }
const STATUS_ICON: Record<Status, LucideIcon> = { todo: CircleDashed, review: Eye, approved: ThumbsUp, done: Check }
const STATUS_LOOK: Record<Status, string> = {
  todo: 'border border-[#b9c4bd] bg-white text-soft',
  review: 'bg-amber text-ink',
  approved: 'bg-chroma text-ink',
  done: 'bg-ink text-white',
}

export function KindTile({ kind, className = '', size = 14 }: { kind: Kind; className?: string; size?: number }) {
  const Icon = KIND_ICON[kind]
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ background: KIND_META[kind].color, color: KIND_META[kind].on }}>
      <Icon size={size} strokeWidth={2.2} role="img" aria-label={KIND_META[kind].label} />
    </span>
  )
}

export function StatusDot({ status, size = 18 }: { status: Status; size?: number }) {
  const Icon = STATUS_ICON[status]
  return (
    <span role="img" aria-label={STATUS_META[status].label} title={STATUS_META[status].label}
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${STATUS_LOOK[status]}`} style={{ width: size, height: size }}>
      <Icon size={size * 0.62} strokeWidth={2.8} />
    </span>
  )
}

export function Loading({ children = 'Carico…' }: { children?: ReactNode }) {
  return <div role="status" className="flex h-full min-h-40 items-center justify-center p-6 text-center text-soft">{children}</div>
}
