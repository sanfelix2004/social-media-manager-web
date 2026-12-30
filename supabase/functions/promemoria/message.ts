export type Reminder = {
  content_id: string
  title: string
  kind: string
  platforms: string[]
  scheduled_at: string
  workspace: string
  recipients: string[]
  /** Presente se l'azienda ha un link per il cliente. */
  client_token?: string | null
}

const SITE = 'https://vato24.it/smm/'
const KINDS: Record<string, string> = { video: 'Video', post: 'Post', story: 'Storia' }
const PLATFORMS: Record<string, string> = {
  instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook', threads: 'Threads', linkedin: 'LinkedIn', x: 'X',
}

const when = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', ...options }).format(new Date(iso))

export function reminderMail(r: Reminder) {
  const time = when(r.scheduled_at, { hour: '2-digit', minute: '2-digit' })
  const day = when(r.scheduled_at, { weekday: 'long', day: 'numeric', month: 'long' })
  return {
    to: r.recipients,
    subject: `${r.workspace}: alle ${time} esce “${r.title}”`,
    text: [
      `Promemoria per ${r.workspace}.`,
      '',
      `Contenuto: ${r.title}`,
      `Tipo: ${KINDS[r.kind] ?? r.kind}`,
      `Quando: ${day} alle ${time}`,
      `Dove: ${r.platforms.map((p) => PLATFORMS[p] ?? p).join(', ') || 'da decidere'}`,
      '',
      ...(r.client_token
        ? [`Apri il calendario, senza password: ${SITE}#cliente=${r.client_token}`, `Per chi lo gestisce: ${SITE}`]
        : [`Calendario: ${SITE}`]),
    ].join('\n'),
  }
}

export function testMail(workspace: string, email: string) {
  return {
    to: [email],
    subject: `Prova dei promemoria per ${workspace}`,
    text: `Se leggi questa email, i promemoria di ${workspace} funzionano.\nArrivano due ore prima di ogni uscita, anche con Regia chiusa.\n\nCalendario: ${SITE}`,
  }
}
