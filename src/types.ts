export type Platform = 'instagram' | 'tiktok' | 'youtube' | 'facebook' | 'linkedin' | 'x'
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
}

export type Member = { user_id: string; role: Role; created_at: string }

export type Person = Member & { name: string; email: string }

export type Invite = {
  id: string
  token: string
  role: Exclude<Role, 'owner'>
  label: string
  created_at: string
  expires_at: string
  accepted_at: string | null
  revoked_at: string | null
}

export type InvitePreview = {
  workspace_id: string | null
  workspace: string
  color: string
  role: Exclude<Role, 'owner'>
  invited_by: string
  state: 'open' | 'accepted' | 'revoked' | 'expired'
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
  content_id: string
  author_id: string | null
  body: string
  created_at: string
}
