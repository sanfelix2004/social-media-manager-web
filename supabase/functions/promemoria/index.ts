// Spedisce i promemoria dalla casella Gmail di chi gestisce Regia.
// Due chiamanti: l'orologio del database (x-regia-token) e il pulsante "Manda una prova"
// (sessione dell'utente). Il controllo di chi chiama sta nelle funzioni SQL, quindi
// la verifica automatica del JWT è spenta.
import nodemailer from 'npm:nodemailer@11.4.1'
import { reminderMail, testMail, type Reminder } from './message.ts'

const API = `${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/`
const SECRET: string = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default
  ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const user = Deno.env.get('GMAIL_USER')?.trim()
// Google mostra la password per le app a gruppi di quattro lettere.
const pass = Deno.env.get('GMAIL_APP_PASSWORD')?.replace(/\s/g, '')

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST',
}
const reply = (status: number, body: unknown) => Response.json(body, { status, headers: CORS })

class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message)
  }
}

async function rpc(name: string, args: unknown, headers: Record<string, string>) {
  const res = await fetch(API + name, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(args),
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, body?.code ?? '', body?.message ?? 'Errore del database')
  return body
}
// Le chiavi nuove vanno solo in "apikey"; quelle vecchie sono JWT e servono anche come Bearer.
const asServer: Record<string, string> = SECRET.startsWith('ey')
  ? { apikey: SECRET, Authorization: `Bearer ${SECRET}` }
  : { apikey: SECRET }

const mailer = () =>
  nodemailer.createTransport({
    host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass },
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000,
  })
const send = (mail: { to: string[]; subject: string; text: string }) =>
  mailer().sendMail({ from: { name: 'Regia', address: user! }, ...mail })

async function sendDue(token: string) {
  // Senza casella non si prenota niente: i promemoria restano da mandare.
  if (!user || !pass) return reply(200, { configured: false, sent: 0 })
  const due: Reminder[] = await rpc('claim_reminders', { given: token }, asServer)
  const results = await Promise.all(due.map(async (reminder) => {
    try {
      await send(reminderMail(reminder))
      return true
    } catch (error) {
      console.error('Promemoria non inviato', reminder.content_id, (error as Error).message)
      await rpc('release_reminder', { given: token, content: reminder.content_id }, asServer)
      return false
    }
  }))
  return reply(200, { configured: true, sent: results.filter(Boolean).length, failed: results.filter((ok) => !ok).length })
}

async function sendTest(req: Request) {
  const { workspace } = await req.json().catch(() => ({}))
  const target = await rpc('reminder_test_target', { ws: workspace }, {
    apikey: req.headers.get('apikey') ?? '',
    Authorization: req.headers.get('authorization') ?? '',
  })
  if (!user || !pass) return reply(503, { message: 'La casella che spedisce i promemoria non è ancora collegata.' })
  try {
    await send(testMail(target.workspace, target.email))
  } catch (error) {
    console.error('Prova non inviata', (error as Error).message)
    return reply(502, { message: 'Gmail ha rifiutato l’invio. Controlla indirizzo e password per le app.' })
  }
  return reply(200, { sent: 1 })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (req.method !== 'POST') return reply(405, { message: 'Metodo non previsto' })
  try {
    const token = req.headers.get('x-regia-token')
    return token ? await sendDue(token) : await sendTest(req)
  } catch (error) {
    if (error instanceof ApiError) {
      return reply(error.status, { message: error.code === 'P0001' ? error.message : 'Non autorizzato' })
    }
    console.error(error)
    return reply(500, { message: 'Qualcosa non ha funzionato. Riprova.' })
  }
})
