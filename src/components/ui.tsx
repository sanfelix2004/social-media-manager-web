import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, ButtonHTMLAttributes } from 'react'
import { PLATFORM_META, STATUS_META } from '../lib'
import type { Company, Platform, VideoStatus } from '../types'

export function CompanyMark({ company, size = 28 }: { company: Company; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white"
      style={{ width: size, height: size, background: company.color }}
    >
      {company.initials}
    </span>
  )
}

export function StatusBadge({ status }: { status: VideoStatus }) {
  const meta = STATUS_META[status]
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide ${meta.tone}`}>
      {meta.label}
    </span>
  )
}

export function PlatformDots({ platforms }: { platforms: Platform[] }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {platforms.map((p) => (
        <span
          key={p}
          title={PLATFORM_META[p].label}
          className="inline-flex h-4 min-w-4 items-center justify-center rounded-[4px] px-0.5 text-[8px] font-bold text-white"
          style={{ background: PLATFORM_META[p].color }}
        >
          {PLATFORM_META[p].short}
        </span>
      ))}
    </span>
  )
}

export function FieldLabel({ children }: { children: string }) {
  return <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-mute">{children}</label>
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-lg border border-rule bg-paper-2 px-3 py-2 text-sm text-ink outline-none focus:border-ember ${props.className ?? ''}`}
    />
  )
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`w-full rounded-lg border border-rule bg-paper-2 px-3 py-2 text-sm text-ink outline-none focus:border-ember ${props.className ?? ''}`}
    />
  )
}

export function PrimaryButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-ember px-4 py-2 text-sm font-semibold text-white hover:bg-ember-2 disabled:opacity-50 ${props.className ?? ''}`}
    />
  )
}

export function GhostButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-full border border-rule bg-paper-2 px-3 py-1.5 text-sm font-medium text-ink hover:border-ink/30 ${props.className ?? ''}`}
    />
  )
}

export function Chip({
  active,
  color,
  children,
  onClick,
}: {
  active?: boolean
  color?: string
  children: ReactNode
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
        active ? 'border-ink bg-ink text-paper' : 'border-rule bg-paper-2 text-ink-soft hover:border-ink/30'
      }`}
    >
      {color ? <span className="h-2 w-2 rounded-full" style={{ background: color }} /> : null}
      {children}
    </button>
  )
}
