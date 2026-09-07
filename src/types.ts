export type Platform =
  | 'instagram'
  | 'tiktok'
  | 'youtube'
  | 'facebook'
  | 'linkedin'
  | 'x'

export type VideoStatus =
  | 'idea'
  | 'script'
  | 'filming'
  | 'editing'
  | 'review'
  | 'scheduled'
  | 'published'
  | 'failed'

export type Format = 'reel' | 'story' | 'carousel' | 'youtube' | 'tiktok' | 'post'

export type TaskColumn = 'todo' | 'doing' | 'done'

export type Sentiment = 'positive' | 'neutral' | 'negative' | 'question'

export type AssetKind = 'video' | 'image' | 'audio' | 'doc'

export type CompanyProfile = {
  platform: Platform
  handle: string
  followers: number
}

export type Company = {
  id: string
  name: string
  industry: string
  color: string
  initials: string
  contact: string
  email: string
  city: string
  monthlyQuota: number
  notes: string
  brandVoice: string
  hashtags: string[]
  platforms: CompanyProfile[]
}

export type VideoMetrics = {
  views: number
  likes: number
  comments: number
  shares: number
  saves: number
}

export type Video = {
  id: string
  companyId: string
  title: string
  caption: string
  platforms: Platform[]
  status: VideoStatus
  scheduledAt: string
  durationSec: number
  format: Format
  hue: number
  assignee: string
  hashtags: string[]
  notes: string
  brief: string
  metrics?: VideoMetrics
}

export type InboxItem = {
  id: string
  companyId: string
  platform: Platform
  author: string
  text: string
  createdAt: string
  replied: boolean
  reply?: string
  sentiment: Sentiment
}

export type Task = {
  id: string
  companyId: string
  title: string
  column: TaskColumn
  due: string
  assignee: string
}

export type Asset = {
  id: string
  companyId: string
  name: string
  kind: AssetKind
  tags: string[]
  addedAt: string
}

export type CaptionTemplate = {
  id: string
  companyId: string
  title: string
  body: string
  hashtags: string[]
}

export type Idea = {
  id: string
  companyId: string
  hook: string
  angle: string
  format: Format
}

export type AppState = {
  companies: Company[]
  videos: Video[]
  inbox: InboxItem[]
  tasks: Task[]
  assets: Asset[]
  templates: CaptionTemplate[]
  ideas: Idea[]
}
