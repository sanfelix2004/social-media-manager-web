import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const isConfigured = Boolean(url && key)
export const supabase = createClient(url || 'http://non-configurato.invalid', key || 'non-configurato')

/** Indirizzo base dell'app, compresa la sottocartella di GitHub Pages. */
export const APP_URL = new URL(import.meta.env.BASE_URL, window.location.origin).href

const AUTH_MESSAGES: Record<string, string> = {
  invalid_credentials: 'Email o password non corretta.',
  user_already_exists: 'Esiste già un account con questa email. Accedi.',
  email_exists: 'Esiste già un account con questa email. Accedi.',
  weak_password: 'Password troppo debole: usa almeno 8 caratteri.',
  same_password: 'La nuova password è uguale a quella vecchia.',
  email_not_confirmed: 'Conferma prima l’email: apri il messaggio che ti abbiamo mandato.',
  email_address_invalid: 'Questa email non sembra valida.',
  email_address_not_authorized: 'L’invio di email non è ancora attivo. Chiedi a chi gestisce Regia.',
  over_email_send_rate_limit: 'Troppe email inviate. Riprova tra un’ora.',
  over_request_rate_limit: 'Troppi tentativi. Aspetta qualche minuto.',
  signup_disabled: 'Le registrazioni sono chiuse.',
}

export function messageOf(error: unknown): string {
  const e = (error ?? {}) as { message?: string; code?: string; name?: string }
  if (e.code && AUTH_MESSAGES[e.code]) return AUTH_MESSAGES[e.code]
  // P0001: messaggi scritti da noi nel database, già in italiano.
  if (e.code === 'P0001' && e.message) return e.message
  if (e.code === '42501') return 'Non hai i permessi per farlo.'
  if (e.name === 'AuthRetryableFetchError' || /fetch|network|load failed/i.test(e.message ?? '')) {
    return 'Connessione assente. Controlla la rete e riprova.'
  }
  if (error instanceof UserError) return error.message
  return 'Qualcosa non ha funzionato. Riprova.'
}

export class UserError extends Error {}

/** Restituisce i dati o lancia l'errore: supabase-js non lancia mai da solo. */
export async function must<T>(query: PromiseLike<{ data: T; error: unknown }>): Promise<NonNullable<T>> {
  const { data, error } = await query
  if (error) throw error
  return data as NonNullable<T>
}

/** Manda l'email di prova dal server. In caso di errore mostra il motivo scritto dalla funzione. */
export async function sendTestReminder(workspace: string) {
  const { error } = await supabase.functions.invoke('promemoria', { body: { workspace } })
  if (!error) return
  const answer = error.context instanceof Response ? await error.context.json().catch(() => null) : null
  throw answer?.message ? new UserError(answer.message) : error
}

const PAGE = 1000

/** Supabase restituisce al massimo 1000 righe per volta: qui si leggono tutte, in ordine stabile. */
export async function allRows<T>(table: string, ...keys: string[]): Promise<T[]> {
  const rows: T[] = []
  for (;;) {
    let query = supabase.from(table).select('*')
    for (const key of keys.length > 0 ? keys : ['id']) query = query.order(key)
    const page = await must(query.range(rows.length, rows.length + PAGE - 1))
    rows.push(...(page as T[]))
    if (page.length < PAGE) return rows
  }
}
