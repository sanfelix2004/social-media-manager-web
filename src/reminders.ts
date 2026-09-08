import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { KIND_META, PLATFORM_META, contentKind } from './lib'
import type { Company, Video } from './types'

export const REMINDER_EMAIL = 'sanfelicefrancesco004@gmail.com'
export const REMIND_BEFORE_MS = 2 * 60 * 60 * 1000

export function dueForReminder(video: Video, now = Date.now()): boolean {
  if (video.status === 'done' || video.reminderSent) return false
  const at = Date.parse(video.scheduledAt)
  if (Number.isNaN(at)) return false
  const until = at - now
  return until > 0 && until <= REMIND_BEFORE_MS
}

export async function sendReminderEmail(video: Video, company: Company): Promise<void> {
  const kind = KIND_META[contentKind(video.format)].label
  const when = format(parseISO(video.scheduledAt), "EEEE d MMMM yyyy 'alle' HH:mm", { locale: it })
  const platforms = video.platforms.map((p) => PLATFORM_META[p].label).join(', ')

  const res = await fetch(`https://formsubmit.co/ajax/${REMINDER_EMAIL}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      _subject: `Regia: tra 2 ore carica “${video.title}”`,
      _template: 'box',
      _captcha: 'false',
      azienda: company.name,
      contenuto: video.title,
      tipo: kind,
      quando: when,
      piattaforme: platforms || '—',
      messaggio: `Promemoria: tra poco devi caricare questo contenuto per ${company.name}.`,
    }),
  })

  if (!res.ok) {
    throw new Error('Invio email non riuscito')
  }
}
