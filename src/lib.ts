import {
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfWeek,
} from 'date-fns'
import { it } from 'date-fns/locale'
import type { Format, Platform, Video, VideoStatus } from './types'

export function uid(): string {
  return crypto.randomUUID()
}

export const PLATFORM_META: Record<
  Platform,
  { label: string; short: string; color: string }
> = {
  instagram: { label: 'Instagram', short: 'IG', color: '#C13584' },
  tiktok: { label: 'TikTok', short: 'TT', color: '#111111' },
  youtube: { label: 'YouTube', short: 'YT', color: '#FF0000' },
  facebook: { label: 'Facebook', short: 'FB', color: '#1877F2' },
  linkedin: { label: 'LinkedIn', short: 'IN', color: '#0A66C2' },
  x: { label: 'X', short: 'X', color: '#111111' },
}

export const STATUS_META: Record<
  VideoStatus,
  { label: string; tone: string }
> = {
  idea: { label: 'Idea', tone: 'bg-stone-200 text-stone-700' },
  script: { label: 'Script', tone: 'bg-sky-100 text-sky-800' },
  filming: { label: 'Riprese', tone: 'bg-amber-100 text-amber-900' },
  editing: { label: 'Montaggio', tone: 'bg-violet-100 text-violet-800' },
  review: { label: 'In review', tone: 'bg-orange-100 text-orange-900' },
  scheduled: { label: 'Programmato', tone: 'bg-emerald-100 text-emerald-800' },
  published: { label: 'Pubblicato', tone: 'bg-zinc-800 text-white' },
  failed: { label: 'Fallito', tone: 'bg-red-100 text-red-800' },
}

export const FORMAT_META: Record<Format, string> = {
  reel: 'Reel',
  story: 'Stories',
  carousel: 'Carosello',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  post: 'Post',
}

export const PIPELINE: VideoStatus[] = [
  'idea',
  'script',
  'filming',
  'editing',
  'review',
  'scheduled',
  'published',
]

export function videoTime(video: Video): string {
  return format(parseISO(video.scheduledAt), 'HH:mm')
}

export function videoDayLabel(video: Video): string {
  return format(parseISO(video.scheduledAt), 'EEE d MMM', { locale: it })
}

export function monthTitle(date: Date): string {
  return format(date, 'LLLL yyyy', { locale: it })
}

export function engagement(video: Video): number {
  const m = video.metrics
  if (!m || m.views === 0) return 0
  return ((m.likes + m.comments + m.shares + m.saves) / m.views) * 100
}

export function videosOnDay(videos: Video[], day: Date): Video[] {
  return videos
    .filter((v) => isSameDay(parseISO(v.scheduledAt), day))
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
}

export function inMonth(videos: Video[], month: Date): Video[] {
  return videos.filter((v) => isSameMonth(parseISO(v.scheduledAt), month))
}

export function weekStart(date: Date): Date {
  return startOfWeek(date, { weekStartsOn: 1 })
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('it-IT', { notation: n >= 10000 ? 'compact' : 'standard' }).format(n)
}

export function captionLimits(platform: Platform): number {
  switch (platform) {
    case 'x':
      return 280
    case 'instagram':
      return 2200
    case 'tiktok':
      return 2200
    case 'linkedin':
      return 3000
    case 'facebook':
      return 63206
    case 'youtube':
      return 5000
  }
}

export function keepTime(fromIso: string, ontoDay: Date): string {
  const from = parseISO(fromIso)
  const next = new Date(ontoDay)
  next.setHours(from.getHours(), from.getMinutes(), 0, 0)
  return next.toISOString()
}

export function gradient(hue: number): string {
  return `linear-gradient(135deg, hsl(${hue} 62% 42%) 0%, hsl(${(hue + 38) % 360} 48% 28%) 100%)`
}
