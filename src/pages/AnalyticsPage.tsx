import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { engagement, formatNumber, PLATFORM_META } from '../lib'
import { useStore } from '../store'
import type { Platform } from '../types'
import { Chip, CompanyMark } from '../components/ui'

export function AnalyticsPage() {
  const { videos, companies } = useStore()
  const [companyId, setCompanyId] = useState('all')
  const published = videos.filter((v) => v.status === 'published' && v.metrics)
  const scoped = published.filter((v) => companyId === 'all' || v.companyId === companyId)

  const byCompany = companies.map((c) => {
    const list = published.filter((v) => v.companyId === c.id)
    const views = list.reduce((a, v) => a + (v.metrics?.views ?? 0), 0)
    return { name: c.initials, full: c.name, views, color: c.color }
  })

  const byPlatform = useMemo(() => {
    const map = new Map<Platform, number>()
    for (const v of scoped) {
      for (const p of v.platforms) {
        map.set(p, (map.get(p) ?? 0) + (v.metrics?.views ?? 0))
      }
    }
    return [...map.entries()].map(([platform, views]) => ({
      name: PLATFORM_META[platform].label,
      views,
    }))
  }, [scoped])

  const ranking = [...scoped].sort((a, b) => (b.metrics?.views ?? 0) - (a.metrics?.views ?? 0))

  const trend = [...scoped]
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
    .map((v) => ({
      d: new Date(v.scheduledAt).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }),
      v: v.metrics?.views ?? 0,
    }))

  const totals = scoped.reduce(
    (a, v) => ({
      views: a.views + (v.metrics?.views ?? 0),
      likes: a.likes + (v.metrics?.likes ?? 0),
      eng: a.eng + engagement(v),
      n: a.n + 1,
    }),
    { views: 0, likes: 0, eng: 0, n: 0 },
  )

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
      <div className="mb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">Performance</p>
        <h1 className="font-display text-4xl">Analytics</h1>
      </div>
      <div className="mb-5 flex flex-wrap gap-2">
        <Chip active={companyId === 'all'} onClick={() => setCompanyId('all')}>
          Tutte
        </Chip>
        {companies.map((c) => (
          <Chip key={c.id} color={c.color} active={companyId === c.id} onClick={() => setCompanyId(c.id)}>
            {c.name}
          </Chip>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Metric label="Views pubblicati" value={formatNumber(totals.views)} />
        <Metric label="Like" value={formatNumber(totals.likes)} />
        <Metric label="Engagement medio" value={`${totals.n ? (totals.eng / totals.n).toFixed(1) : '0'}%`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-rule bg-paper-2 p-4">
          <h2 className="mb-3 font-display text-2xl">Views per azienda</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCompany}>
                <CartesianGrid stroke="#e4d9cc" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="views" radius={[6, 6, 0, 0]}>
                  {byCompany.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="rounded-2xl border border-rule bg-paper-2 p-4">
          <h2 className="mb-3 font-display text-2xl">Andamento views</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend}>
                <CartesianGrid stroke="#e4d9cc" />
                <XAxis dataKey="d" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="v" stroke="#d44512" strokeWidth={2.4} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="mt-5 rounded-2xl border border-rule bg-paper-2 p-4">
        <h2 className="mb-3 font-display text-2xl">Mix piattaforme</h2>
        <div className="flex flex-wrap gap-2">
          {byPlatform.map((p) => (
            <div key={p.name} className="rounded-full bg-white px-4 py-2 text-sm">
              <span className="font-semibold">{p.name}</span>{' '}
              <span className="text-mute">{formatNumber(p.views)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-5 overflow-hidden rounded-2xl border border-rule bg-paper-2">
        <h2 className="px-4 pt-4 font-display text-2xl">Classifica contenuti</h2>
        <table className="mt-2 w-full text-left text-sm">
          <thead className="text-[11px] uppercase tracking-widest text-mute">
            <tr>
              <th className="px-4 py-2">Video</th>
              <th className="px-4 py-2">Azienda</th>
              <th className="px-4 py-2">Views</th>
              <th className="px-4 py-2">Eng.</th>
            </tr>
          </thead>
          <tbody>
            {ranking.map((v) => {
              const c = companies.find((x) => x.id === v.companyId)
              return (
                <tr key={v.id} className="border-t border-rule">
                  <td className="px-4 py-2 font-semibold">{v.title}</td>
                  <td className="px-4 py-2">
                    {c ? (
                      <span className="inline-flex items-center gap-2">
                        <CompanyMark company={c} size={20} /> {c.name}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-2">{formatNumber(v.metrics?.views ?? 0)}</td>
                  <td className="px-4 py-2">{engagement(v).toFixed(1)}%</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-rule bg-paper-2 p-4">
      <p className="font-display text-3xl">{value}</p>
      <p className="text-sm text-mute">{label}</p>
    </div>
  )
}
