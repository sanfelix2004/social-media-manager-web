import { format, isSameDay, isToday, isTomorrow, isYesterday, parseISO, startOfWeek } from 'date-fns'
import { it } from 'date-fns/locale'
import type { Content, ContentFields, Kind, Platform, Role, Status } from './types'

export const PLATFORMS: Platform[] = ['instagram', 'tiktok', 'youtube', 'facebook', 'threads', 'linkedin', 'x']
export const PLATFORM_META: Record<Platform, { label: string; short: string }> = {
  instagram: { label: 'Instagram', short: 'IG' },
  tiktok: { label: 'TikTok', short: 'TT' },
  youtube: { label: 'YouTube', short: 'YT' },
  facebook: { label: 'Facebook', short: 'FB' },
  threads: { label: 'Threads', short: 'TH' },
  linkedin: { label: 'LinkedIn', short: 'IN' },
  x: { label: 'X', short: 'X' },
}

export const KINDS: Kind[] = ['video', 'post', 'story']
/** `color` riempie, `on` è il testo leggibile sopra quel colore. */
export const KIND_META: Record<Kind, { label: string; plural: string; color: string; on: string }> = {
  video: { label: 'Video', plural: 'Video', color: '#2f5bff', on: '#ffffff' },
  post: { label: 'Post', plural: 'Post', color: '#d6248f', on: '#ffffff' },
  story: { label: 'Storia', plural: 'Storie', color: '#ffb800', on: '#101c16' },
}

export const STATUSES: Status[] = ['todo', 'review', 'approved', 'done']
export const STATUS_META: Record<Status, { label: string }> = {
  todo: { label: 'Da fare' },
  review: { label: 'Da approvare' },
  approved: { label: 'Approvato' },
  done: { label: 'Pubblicato' },
}

export const ROLE_META: Record<Role, { label: string; can: string }> = {
  owner: { label: 'Titolare', can: 'Fa tutto, vede gli incassi e può eliminare l’azienda.' },
  admin: { label: 'Amministratore', can: 'Gestisce contenuti, persone e impostazioni.' },
  editor: { label: 'Collaboratore', can: 'Crea, modifica e sposta i contenuti.' },
  client: { label: 'Cliente', can: 'Guarda il calendario, commenta e approva. Non modifica.' },
}
export const canEdit = (role: Role) => role !== 'client'
export const canManage = (role: Role) => role === 'owner' || role === 'admin'

export const WORKSPACE_COLORS = ['#2f5bff', '#d6248f', '#ffb800', '#e5432d', '#7a3ff2', '#0097a7', '#101c16']

/** Nero o bianco, quello che si legge meglio sopra `hex`. */
export function textOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? '#101c16' : '#ffffff'
}

export function initialsFrom(name: string): string {
  const words = name.split(/\s+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words[1][0] : name.trim().slice(0, 2)).toUpperCase()
}

// ─── Date ───

export const timeOf = (iso: string) => format(parseISO(iso), 'HH:mm')
export const dayKey = (day: Date) => format(day, 'yyyy-MM-dd')
export const monthTitle = (date: Date) => format(date, 'LLLL yyyy', { locale: it })
export const weekStart = (date: Date) => startOfWeek(date, { weekStartsOn: 1 })
export const longDate = (iso: string) => format(parseISO(iso), "EEEE d MMMM 'alle' HH:mm", { locale: it })

/** "oggi alle 18:40", "ven 8 gen alle 18:40". */
export function shortWhen(iso: string): string {
  const day = parseISO(iso)
  const name = isToday(day) ? 'oggi' : isTomorrow(day) ? 'domani' : format(day, 'EEE d MMM', { locale: it })
  return `${name} alle ${format(day, 'HH:mm')}`
}

export function dayTitle(day: Date): string {
  const full = format(day, 'EEEE d MMMM', { locale: it })
  if (isToday(day)) return `Oggi, ${full}`
  if (isTomorrow(day)) return `Domani, ${full}`
  if (isYesterday(day)) return `Ieri, ${full}`
  return full
}

export function contentsOnDay(contents: Content[], day: Date): Content[] {
  return contents.filter((c) => isSameDay(parseISO(c.scheduled_at), day)).sort(byDate)
}

export const byDate = (a: Content, b: Content) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at)

export const isLate = (c: Content, now = Date.now()) => c.status !== 'done' && Date.parse(c.scheduled_at) < now

export function keepTime(fromIso: string, ontoDay: Date): string {
  const from = parseISO(fromIso)
  const next = new Date(ontoDay)
  next.setHours(from.getHours(), from.getMinutes(), 0, 0)
  return next.toISOString()
}

/** Ora proposta per un contenuto nuovo: le 10, o la prossima ora intera se oggi le 10 sono passate. */
export function defaultTime(day: Date, now = new Date()): string {
  const when = new Date(day)
  when.setHours(10, 0, 0, 0)
  if (isSameDay(day, now) && when <= now) {
    when.setHours(now.getHours() + 1)
    if (!isSameDay(when, now)) when.setTime(now.getTime())
  }
  return when.toISOString()
}

// ─── Contenuti ───

export const FIELD_KEYS = [
  'title', 'kind', 'platforms', 'status', 'scheduled_at', 'caption', 'link', 'assignee_id',
] as const satisfies (keyof ContentFields)[]

export function defaultPlatforms(kind: Kind): Platform[] {
  if (kind === 'story') return ['instagram']
  return kind === 'post' ? ['instagram', 'facebook'] : ['instagram', 'tiktok']
}

export function blankContent(day: Date, kind: Kind = 'video'): ContentFields {
  return {
    title: '', kind, platforms: defaultPlatforms(kind), status: 'todo',
    scheduled_at: defaultTime(day), caption: '', link: '', assignee_id: null,
  }
}

export function fieldsOf(content: ContentFields): ContentFields {
  return Object.fromEntries(FIELD_KEYS.map((k) => [k, content[k]])) as ContentFields
}

/** Copia per un altro giorno: riparte da "Da fare". */
export function cloneOnto(content: ContentFields, day: Date): ContentFields {
  return { ...fieldsOf(content), status: 'todo', scheduled_at: keepTime(content.scheduled_at, day) }
}

/** Solo i campi cambiati: due persone sullo stesso contenuto non si sovrascrivono a vicenda. */
export function changedFields(before: ContentFields, after: ContentFields): Partial<ContentFields> {
  return Object.fromEntries(
    FIELD_KEYS.filter((k) => {
      if (k === 'scheduled_at') return Date.parse(before[k]) !== Date.parse(after[k])
      if (k === 'platforms') return [...before[k]].sort().join() !== [...after[k]].sort().join()
      return before[k] !== after[k]
    }).map((k) => [k, after[k]]),
  )
}

// ─── Suggerimenti dal titolo ───

export function foldTitle(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function titleScore(query: string, title: string): number {
  const q = foldTitle(query)
  const t = foldTitle(title)
  if (q.length < 2 || !t) return 0
  if (t === q) return 100
  if (t.startsWith(q)) return 90
  if (q.startsWith(t) && t.length >= 3) return 75
  if (t.includes(q)) return 70
  const qWords = q.split(' ').filter((w) => w.length >= 2)
  if (qWords.length === 0) return 0
  const tWords = t.split(' ')
  const hits = qWords.filter((w) => tWords.some((tw) => tw.startsWith(w) || (w.length >= 4 && tw.length >= 3 && w.startsWith(tw))))
  return hits.length === 0 ? 0 : Math.round(40 + (hits.length / qWords.length) * 30)
}

export function similarContents(contents: Content[], query: string, preferKind: Kind): Content[] {
  const seen = new Set<string>()
  return contents
    .map((c) => {
      const score = titleScore(query, c.title)
      return { c, score: score > 0 && c.kind === preferKind ? score + 8 : score }
    })
    .filter((x) => x.score >= 40)
    .sort((a, b) => b.score - a.score || byDate(b.c, a.c))
    .filter(({ c }) => {
      const key = `${foldTitle(c.title)}:${c.kind}:${[...c.platforms].sort().join()}`
      return seen.has(key) ? false : seen.add(key)
    })
    .slice(0, 4)
    .map(({ c }) => c)
}
