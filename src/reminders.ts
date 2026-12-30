import { must, supabase } from './backend'
import { KIND_META, PLATFORM_META, longDate } from './lib'
import type { Content } from './types'

export const REMIND_BEFORE_MS = 2 * 60 * 60 * 1000
const ENDPOINT = import.meta.env.VITE_REMINDER_ENDPOINT || 'https://formsubmit.co/ajax'

export function dueForReminder(content: Content, now = Date.now()): boolean {
  if (content.status === 'done' || content.reminder_sent_at) return false
  const until = Date.parse(content.scheduled_at) - now
  return until > 0 && until <= REMIND_BEFORE_MS
}

async function sendEmail(to: string, subject: string, fields: Record<string, string>) {
  const res = await fetch(`${ENDPOINT}/${encodeURIComponent(to)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ _subject: subject, _template: 'box', _captcha: 'false', ...fields }),
  })
  // FormSubmit risponde 200 anche quando l'indirizzo va ancora attivato.
  const body = (await res.json().catch(() => ({}))) as { success?: string | boolean; message?: string }
  if (!res.ok || String(body.success) !== 'true') throw new Error(body.message ?? 'Invio non riuscito')
}

export function sendTestEmail(to: string, workspaceName: string) {
  return sendEmail(to, `Regia: prova promemoria per ${workspaceName}`, {
    messaggio: 'Se leggi questa email, i promemoria funzionano.',
  })
}

/**
 * Prenota il promemoria nel database e poi lo invia: se più colleghi hanno l'app aperta,
 * la prenotazione riesce a uno solo e parte una sola email.
 */
export async function claimAndSend(content: Content, to: string, workspaceName: string) {
  const claimed = await must(
    supabase.from('contents').update({ reminder_sent_at: new Date().toISOString() })
      .eq('id', content.id).is('reminder_sent_at', null).select('id'),
  )
  if (claimed.length === 0) return
  try {
    await sendEmail(to, `Regia: alle ${longDate(content.scheduled_at).split(' alle ')[1]} esce “${content.title}”`, {
      azienda: workspaceName,
      contenuto: content.title,
      tipo: KIND_META[content.kind].label,
      quando: longDate(content.scheduled_at),
      piattaforme: content.platforms.map((p) => PLATFORM_META[p].label).join(', ') || 'nessuna',
    })
  } catch (error) {
    await supabase.from('contents').update({ reminder_sent_at: null }).eq('id', content.id)
    throw error
  }
}
