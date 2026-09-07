import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { useMemo, useState } from 'react'
import { engagement, formatNumber } from '../lib'
import { useStore } from '../store'
import { GhostButton, PrimaryButton, Select } from '../components/ui'

export function ReportsPage() {
  const { companies, videos, inbox } = useStore()
  const now = new Date()
  const [companyId, setCompanyId] = useState(companies[0]?.id ?? '')
  const [copied, setCopied] = useState(false)
  const monthLabel = format(now, 'LLLL yyyy', { locale: it })

  const company = companies.find((c) => c.id === companyId)
  const monthVideos = videos.filter(
    (v) => v.companyId === companyId && new Date(v.scheduledAt).getMonth() === now.getMonth(),
  )
  const published = monthVideos.filter((v) => v.status === 'published')
  const views = published.reduce((a, v) => a + (v.metrics?.views ?? 0), 0)
  const avgEng = published.length
    ? published.reduce((a, v) => a + engagement(v), 0) / published.length
    : 0
  const top = [...published].sort((a, b) => (b.metrics?.views ?? 0) - (a.metrics?.views ?? 0))[0]
  const openComments = inbox.filter((i) => i.companyId === companyId && !i.replied).length

  const report = useMemo(() => {
    if (!company) return 'Aggiungi un’azienda per generare il report.'
    const contact = company.contact.trim() || 'team'
    return [
      `Report social — ${company.name}`,
      monthLabel,
      ``,
      `Ciao ${contact},`,
      ``,
      `Questo mese in calendario ci sono ${monthVideos.length} contenuti (quota pattuita: ${company.monthlyQuota}).`,
      `Pubblicati con dati: ${published.length}. Views totali: ${formatNumber(views)}. Engagement medio: ${avgEng.toFixed(1)}%.`,
      top
        ? `Miglior contenuto: “${top.title}” con ${formatNumber(top.metrics?.views ?? 0)} views.`
        : `Ancora nessun contenuto pubblicato con analytics.`,
      ``,
      `Community: ${openComments} conversazioni ancora aperte in inbox.`,
      ``,
      `A presto,`,
      `Regia`,
    ].join('\n')
  }, [avgEng, company, monthLabel, monthVideos.length, openComments, published.length, top, views])

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">Clienti</p>
      <h1 className="font-display text-4xl">Report mensile</h1>
      <p className="mt-1 max-w-2xl text-sm text-mute">
        Una lettera pronta da mandare al referente, con i numeri del calendario.
      </p>
      <div className="mt-4 max-w-xs">
        <Select value={companyId} onChange={(e) => setCompanyId(e.target.value)} disabled={companies.length === 0}>
          {companies.length === 0 ? <option value="">Nessuna azienda</option> : null}
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-4">
        <Mini n={String(monthVideos.length)} l="In calendario" />
        <Mini n={formatNumber(views)} l="Views" />
        <Mini n={`${avgEng.toFixed(1)}%`} l="Eng. medio" />
        <Mini n={String(openComments)} l="Inbox aperte" />
      </div>

      <article className="mt-6 max-w-3xl whitespace-pre-wrap rounded-2xl border border-rule bg-paper-2 p-6 font-display text-[17px] leading-relaxed">
        {report}
      </article>
      <div className="mt-4 flex gap-2">
        <PrimaryButton
          type="button"
          disabled={!company}
          onClick={async () => {
            await navigator.clipboard.writeText(report)
            setCopied(true)
            window.setTimeout(() => setCopied(false), 1600)
          }}
        >
          {copied ? 'Copiato' : 'Copia report'}
        </PrimaryButton>
        <GhostButton type="button" onClick={() => window.print()}>
          Stampa / PDF
        </GhostButton>
      </div>
    </div>
  )
}

function Mini({ n, l }: { n: string; l: string }) {
  return (
    <div className="rounded-2xl border border-rule bg-paper-2 p-4">
      <p className="font-display text-3xl">{n}</p>
      <p className="text-xs text-mute">{l}</p>
    </div>
  )
}
