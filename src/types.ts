export type Platform =
  | 'instagram'
  | 'tiktok'
  | 'youtube'
  | 'facebook'
  | 'linkedin'
  | 'x'

export type VideoStatus = 'todo' | 'done'

export type Format = 'reel' | 'story' | 'carousel' | 'youtube' | 'tiktok' | 'post'

export type UserRole = 'smm' | 'owner'

export type Person = {
  id: string
  name: string
  role: UserRole
}

export type Company = {
  id: string
  name: string
  color: string
  initials: string
}

export type Video = {
  id: string
  companyId: string
  title: string
  platforms: Platform[]
  status: VideoStatus
  scheduledAt: string
  format: Format
  reminderSent?: boolean
}

export type AppState = {
  companies: Company[]
  videos: Video[]
}
