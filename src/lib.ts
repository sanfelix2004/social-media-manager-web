import { format, isSameDay, parseISO, startOfWeek } from 'date-fns'
import { it } from 'date-fns/locale'
import type { Format, Platform, Video, VideoStatus } from './types'

export function uid(): string {
  return crypto.randomUUID()
}

export const PLATFORM_META: Record<Platform, { label: string; short: string; color: string }> = {
  instagram: { label: 'Instagram', short: 'IG', color: '#C13584' },
  tiktok: { label: 'TikTok', short: 'TT', color: '#111111' },
  youtube: { label: 'YouTube', short: 'YT', color: '#FF0000' },
  facebook: { label: 'Facebook', short: 'FB', color: '#1877F2' },
  linkedin: { label: 'LinkedIn', short: 'IN', color: '#0A66C2' },
  x: { label: 'X', short: 'X', color: '#111111' },
}

export const STATUS_META: Record<VideoStatus, { label: string; tone: string }> = {
  todo: { label: 'Da fare', tone: 'bg-amber-100 text-amber-900' },
  done: { label: 'Caricato', tone: 'bg-zinc-800 text-white' },
}

export type ContentKind = 'video' | 'post' | 'story'

export function contentKind(format: Format): ContentKind {
  if (format === 'story') return 'story'
  if (format === 'post' || format === 'carousel') return 'post'
  return 'video'
}

export function kindToFormat(kind: ContentKind): Format {
  if (kind === 'story') return 'story'
  if (kind === 'post') return 'post'
  return 'reel'
}

export const KINDS: ContentKind[] = ['video', 'post', 'story']

export const KIND_META: Record<ContentKind, { label: string; color: string; bg: string; text: string }> = {
  video: { label: 'Video', color: '#d44512', bg: '#fce6dc', text: '#8a2608' },
  post: { label: 'Post', color: '#1a7a72', bg: '#d8f1ee', text: '#0f4a45' },
  story: { label: 'Storia', color: '#6d28d9', bg: '#ece4fb', text: '#4c1d95' },
}

export const KIND_CREATE_LABEL: Record<ContentKind, string> = {
  video: 'Nuovo video',
  post: 'Nuovo post',
  story: 'Nuova storia',
}

export const COMPANY_COLORS = ['#d44512', '#1a7a72', '#6d28d9', '#1d4e89', '#b45309', '#be123c']

export function initialsFrom(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function videoTime(video: Video): string {
  return format(parseISO(video.scheduledAt), 'HH:mm')
}

export function monthTitle(date: Date): string {
  return format(date, 'LLLL yyyy', { locale: it })
}

export function videosOnDay(videos: Video[], day: Date): Video[] {
  return videos
    .filter((v) => isSameDay(parseISO(v.scheduledAt), day))
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
}

export function weekStart(date: Date): Date {
  return startOfWeek(date, { weekStartsOn: 1 })
}

export function keepTime(fromIso: string, ontoDay: Date): string {
  const from = parseISO(fromIso)
  const next = new Date(ontoDay)
  next.setHours(from.getHours(), from.getMinutes(), 0, 0)
  return next.toISOString()
}
