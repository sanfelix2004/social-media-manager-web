import { addDays, format, isSameDay, parseISO, startOfDay } from 'date-fns'
import { it } from 'date-fns/locale'
import { ArrowRight, CheckCircle2, Clock3, Film, MessageCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { engagement, formatNumber, STATUS_META, videoDayLabel } from '../lib'
import { useAuth } from '../auth'
import { useStore } from '../store'
import { CompanyMark, PlatformDots, StatusBadge } from '../components/ui'

export function DashboardPage() {
  const today = new Date()
  const { videos, companies, inbox, tasks } = useStore()
  const { profileName, org } = useAuth()
  const weekEnd = addDays(today, 7)
  const thisWeek = videos.filter((v) => {
    const d = parseISO(v.scheduledAt)
    return d >= startOfDay(today) && d <= weekEnd
  })
  const inReview = videos.filter((v) => v.status === 'review')
  const todayVideos = videos.filter((v) => isSameDay(parseISO(v.scheduledAt), today))
  const unread = inbox.filter((i) => !i.replied)
  const overdueTasks = tasks.filter((t) => t.column !== 'done' && parseISO(t.due) < today)
  const published = videos.filter((v) => v.status === 'published' && v.metrics)
  const top = [...published].sort((a, b) => (b.metrics?.views ?? 0) - (a.metrics?.views ?? 0))[0]
  const month = today.getMonth()

  const quota = companies.map((c) => {
    const monthVids = videos.filter(
      (v) => v.companyId === c.id && parseISO(v.scheduledAt).getMonth() === month && v.status !== 'idea',
    )
    return { company: c, done: monthVids.length, quota: c.monthlyQuota }
  })

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">
            {format(today, 'EEEE d MMMM', { locale: it })}
          </p>
          <h1 className="font-display text-4xl text-ink">Buongiorno{profileName ? `, ${profileName.split(' ')[0]}` : ''}.</h1>
          <p className="mt-1 max-w-xl text-sm text-mute">
            {org ? `${org.name}. ` : ''}
            {companies.length === 0
              ? 'Aggiungi la prima azienda e inizia a riempire il calendario. Tutto si salva nel cloud.'
              : `Oggi hai ${todayVideos.length} uscite, ${inReview.length} video in attesa del cliente e ${unread.length} commenti aperti.`}
          </p>
        </div>
        <Link to={companies.length === 0 ? '/aziende' : '/calendario'} className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper">
          {companies.length === 0 ? 'Aggiungi un’azienda' : 'Apri il calendario'} <ArrowRight size={16} />
        </Link>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <Kpi icon={<Film size={18} />} label="Uscite nei 7 giorni" value={String(thisWeek.length)} hint="tra tutte le aziende" />
        <Kpi icon={<CheckCircle2 size={18} />} label="In review cliente" value={String(inReview.length)} hint="blocca la pubblicazione" />
        <Kpi icon={<Clock3 size={18} />} label="Task in ritardo" value={String(overdueTasks.length)} hint="produzione" />
        <Kpi icon={<MessageCircle size={18} />} label="Inbox da chiudere" value={String(unread.length)} hint="commenti e DM" />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.3fr_0.9fr]">
        <section className="rounded-2xl border border-rule bg-paper-2 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-2xl">Oggi sul muro</h2>
            <Link to="/calendario" className="text-sm font-semibold text-ember">
              Vedi mese
            </Link>
          </div>
          <div className="space-y-2">
            {todayVideos.length === 0 ? (
              <p className="text-sm text-mute">Nessuna uscita in calendario per oggi.</p>
            ) : (
              todayVideos.map((v) => {
                const c = companies.find((x) => x.id === v.companyId)
                return (
                  <div key={v.id} className="flex items-center gap-3 rounded-xl border border-rule bg-white px-3 py-2.5">
                    {c ? <CompanyMark company={c} /> : null}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{v.title}</p>
                      <p className="text-xs text-mute">
                        {format(parseISO(v.scheduledAt), 'HH:mm')} · {c?.name}
                        {v.assignee ? ` · ${v.assignee}` : ''}
                      </p>
                    </div>
                    <PlatformDots platforms={v.platforms} />
                    <StatusBadge status={v.status} />
                  </div>
                )
              })
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-rule bg-ink p-5 text-paper">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ember-2">Reel della settimana</p>
          {top ? (
            <>
              <h2 className="font-display mt-2 text-3xl leading-tight">{top.title}</h2>
              <p className="mt-2 text-sm text-paper/60">
                {companies.find((c) => c.id === top.companyId)?.name} · {formatNumber(top.metrics?.views ?? 0)} views ·{' '}
                {engagement(top).toFixed(1)}% engagement
              </p>
              <Link to="/analytics" className="mt-4 inline-flex text-sm font-semibold text-ember-2">
                Apri analytics →
              </Link>
            </>
          ) : (
            <>
              <h2 className="font-display mt-2 text-3xl leading-tight">Nessun dato ancora</h2>
              <p className="mt-2 text-sm text-paper/60">
                Quando pubblichi un video e inserisci le views, comparirà qui il contenuto più forte.
              </p>
            </>
          )}
        </section>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-rule bg-paper-2 p-5">
          <h2 className="font-display text-2xl">Quota mensile per azienda</h2>
          <p className="mb-4 text-sm text-mute">Video in calendario questo mese vs patto col cliente.</p>
          <div className="space-y-3">
            {quota.length === 0 ? (
              <p className="text-sm text-mute">Nessuna azienda in roster.</p>
            ) : (
              quota.map(({ company, done, quota: q }) => (
              <div key={company.id}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-semibold">{company.name}</span>
                  <span className="text-mute">
                    {done}/{q}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-paper">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.min(100, (done / q) * 100)}%`, background: company.color }}
                  />
                </div>
              </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-rule bg-paper-2 p-5">
          <h2 className="font-display text-2xl">Da sbloccare</h2>
          <ul className="mt-3 space-y-2">
            {inReview.length === 0 && unread.length === 0 ? (
              <li className="text-sm text-mute">Niente in coda. Quando avrai review o commenti, li vedi qui.</li>
            ) : null}
            {inReview.map((v) => (
              <li key={v.id} className="flex items-center justify-between rounded-xl bg-orange-50 px-3 py-2 text-sm">
                <span>
                  <span className="font-semibold">{v.title}</span>
                  <span className="block text-xs text-mute">{videoDayLabel(v)} · {STATUS_META[v.status].label}</span>
                </span>
                <Link to="/video" className="font-semibold text-ember">
                  Pipeline
                </Link>
              </li>
            ))}
            {unread.slice(0, 4).map((i) => (
              <li key={i.id} className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-sm">
                <span>
                  <span className="font-semibold">{i.author}</span>
                  <span className="block truncate text-xs text-mute">{i.text}</span>
                </span>
                <Link to="/inbox" className="font-semibold text-ember">
                  Rispondi
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}

function Kpi({
  icon,
  label,
  value,
  hint,
}: {
  icon: ReactNode
  label: string
  value: string
  hint: string
}) {
  return (
    <div className="rounded-2xl border border-rule bg-paper-2 p-4">
      <div className="mb-3 text-ember">{icon}</div>
      <p className="font-display text-3xl leading-none">{value}</p>
      <p className="mt-1 text-sm font-semibold">{label}</p>
      <p className="text-xs text-mute">{hint}</p>
    </div>
  )
}
