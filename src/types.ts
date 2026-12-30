export type Platform = 'instagram' | 'tiktok' | 'youtube' | 'facebook' | 'threads' | 'linkedin' | 'x'
export type Kind = 'video' | 'post' | 'story'
export type Status = 'todo' | 'review' | 'approved' | 'done'
export type Role = 'owner' | 'admin' | 'editor' | 'client'

// Le righe tengono i nomi delle colonne del database: niente mappature da tenere allineate.

export type Profile = { id: string; email: string; full_name: string }

export type Workspace = {
  id: string
  name: string
  color: string
  reminder_email: string | null
  client_email: string | null
  contact_name: string
  /** Immagine piccola in formato data URL. */
  logo: string | null
}

/** Azienda con il mio ruolo. */
export type Company = Workspace & { role: Role }

export type Every = 'month' | 'quarter' | 'year'

/** Compenso fisso. Le date sono "AAAA-MM-GG". */
export type Fee = { workspace_id: string; amount_cents: number; every: Every; due_day: number; next_due: string }

export type IncomeFields = { workspace_id: string; description: string; amount_cents: number; due_on: string; paid_on: string | null }
export type Income = IncomeFields & { id: string; plan_due: string | null }

export type Member = { workspace_id: string; user_id: string; role: Role; created_at: string }

export type Person = Member & { name: string; email: string }

export type Invite = {
  id: string
  workspace_id: string
  token: string
  role: Exclude<Role, 'owner'>
  label: string
  created_at: string
  expires_at: string
  accepted_at: string | null
  revoked_at: string | null
}

/** Link per un socio: vale per tutte le aziende di chi lo crea. */
export type PartnerInvite = Omit<Invite, 'workspace_id' | 'role'>

export type InvitePreview = {
  workspace_id: string | null
  workspace: string
  color: string
  role: Role
  invited_by: string
  state: 'open' | 'accepted' | 'revoked' | 'expired'
  /** Presente solo negli inviti per un socio. */
  companies?: { name: string; color: string }[]
}

/** I campi che una persona può scrivere. */
export type ContentFields = {
  title: string
  kind: Kind
  platforms: Platform[]
  status: Status
  scheduled_at: string
  caption: string
  link: string
  assignee_id: string | null
}

export type Content = ContentFields & {
  id: string
  workspace_id: string
  reminder_sent_at: string | null
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
}

export type Comment = {
  id: string
  workspace_id: string
  content_id: string
  author_id: string | null
  body: string
  created_at: string
  /** Scritto dal link del cliente, senza account. */
  from_client: boolean
}

/** Apre il calendario di un'azienda senza account. */
export type ClientLink = { workspace_id: string; token: string; created_at: string }
