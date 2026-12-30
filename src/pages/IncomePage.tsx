import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { IncomeDialog, IncomeList, todayKey } from '../components/incomes'
import { Button, IconButton } from '../components/ui'
import { useData } from '../data'
import { euro, perMonth, sumCents, yearTotals, type MonthTotal } from '../money'
import type { Income } from '../types'

export function IncomePage() {
  const { companies, fees, incomes } = useData()
  const [year, setYear] = useState(() => new Date().getFullYear())
  const [open, setOpen] = useState<Income | 'new' | null>(null)
  const owned = companies.filter((c) => c.role === 'owner')
  if (owned.length === 0) return <Navigate to="/" replace />

  const today = todayKey()
  const waiting = incomes.filter((i) => !i.paid_on).sort((a, b) => a.due_on.localeCompare(b.due_on))
  const late = waiting.filter((i) => i.due_on < today)
  const paid = incomes.filter((i) => i.paid_on?.startsWith(String(year))).sort((a, b) => b.paid_on!.localeCompare(a.paid_on!))
  const thisYear = new Date().getFullYear()
  const paidThisYear = sumCents(incomes.filter((i) => i.paid_on?.startsWith(String(thisYear))))
  const empty = fees.length === 0 && incomes.length === 0

  return (
    <div className="w-full max-w-5xl px-4 pt-4 pb-12 md:px-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl md:text-[2rem]">Incassi</h1>
        <Button look="main" onClick={() => setOpen('new')}><Plus size={18} /> Aggiungi entrata</Button>
      </header>

      {empty ? (
        <div className="max-w-2xl rounded-md bg-chroma-wash px-4 py-4">
          <p className="mb-3">Scegli un’azienda e imposta il compenso: da lì Regia crea da sola le scadenze da incassare.</p>
          <div className="flex flex-wrap gap-2">
            {owned.map((c) => <Link key={c.id} to={`/azienda?id=${c.id}&scheda=compenso`} className="btn btn-plain">{c.name}</Link>)}
          </div>
        </div>
      ) : (
        <>
          <dl className="mb-9 grid grid-cols-2 gap-x-6 gap-y-5 border-y border-line py-4 md:grid-cols-4">
            <Figure label="In ritardo" value={sumCents(late)} alarm />
            <Figure label="In scadenza" value={sumCents(waiting) - sumCents(late)} />
            <Figure label={`Incassato nel ${thisYear}`} value={paidThisYear} />
            <Figure label="Compensi fissi al mese" value={perMonth(fees)} />
          </dl>

          <section className="mb-10">
            <h2 className="mb-3 text-lg">Da incassare</h2>
            {waiting.length > 0 ? <IncomeList incomes={waiting} companies={owned} onOpen={setOpen} /> : <p className="text-soft">Tutto incassato.</p>}
          </section>

          <section className="mb-10">
            <div className="mb-4 flex items-center gap-1">
              <h2 className="mr-1 text-lg">Mese per mese, {year}</h2>
              <IconButton label="Anno precedente" onClick={() => setYear(year - 1)}><ChevronLeft size={20} /></IconButton>
              <IconButton label="Anno successivo" onClick={() => setYear(year + 1)}><ChevronRight size={20} /></IconButton>
            </div>
            <YearChart months={yearTotals(fees, incomes, year)} />
          </section>

          {paid.length > 0 ? (
            <section>
              <h2 className="mb-3 text-lg">Incassato nel {year}</h2>
              <IncomeList incomes={paid} companies={owned} onOpen={setOpen} />
            </section>
          ) : null}
        </>
      )}
      {open ? <IncomeDialog income={open === 'new' ? undefined : open} companies={owned} onClose={() => setOpen(null)} /> : null}
    </div>
  )
}

function Figure({ label, value, alarm }: { label: string; value: number; alarm?: boolean }) {
  return (
    <div>
      <dt className="text-sm text-soft">{label}</dt>
      <dd className={`text-2xl font-bold [font-stretch:112%] md:text-[1.75rem] ${alarm && value > 0 ? 'text-alarm' : ''}`}>{euro(value)}</dd>
    </div>
  )
}

const monthName = (month: string, pattern: string) => format(parseISO(`${month}-01`), pattern, { locale: it })

/** Primo numero "tondo" sopra il massimo: 1, 2 o 5 per una potenza di dieci. */
function niceTop(max: number): number {
  const power = 10 ** Math.floor(Math.log10(max))
  return [1, 2, 5, 10].map((n) => n * power).find((n) => n >= max) ?? max
}

function YearChart({ months }: { months: MonthTotal[] }) {
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(...months.map((m) => m.paid + m.expected))
  if (max === 0) return <p className="text-soft">In questo anno non c’è ancora niente.</p>
  const top = niceTop(max)
  const now = format(new Date(), 'yyyy-MM')
  const shown = active === null ? null : months[active]
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span className="flex items-center gap-2"><span className="size-3 rounded-sm bg-chroma-mark" /> Incassato</span>
        <span className="flex items-center gap-2"><span className="size-3 rounded-sm border-[1.5px] border-chroma-mark bg-chroma-wash" /> Da incassare</span>
      </div>
      <div className="relative" onMouseLeave={() => setActive(null)}>
        {[1, 0.5].map((part) => (
          <div key={part} className="pointer-events-none absolute inset-x-0 border-t border-line" style={{ top: `${(1 - part) * 11}rem` }}>
            <span className="absolute -top-2.5 left-0 bg-white pr-1.5 text-xs text-soft tabular-nums">{euro(top * part)}</span>
          </div>
        ))}
        <div className="ml-14 grid grid-cols-12 border-b border-[#b9c4bd]">
          {months.map((m, i) => (
            <button key={m.month} type="button" onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} onClick={() => setActive(i)}
              aria-label={`${monthName(m.month, 'LLLL')}: incassato ${euro(m.paid)}, da incassare ${euro(m.expected)}`}
              className={`relative flex h-44 flex-col items-center justify-end gap-0.5 ${active === i ? 'bg-ink/5' : ''}`}>
              {m.expected > 0 ? <span className="w-full max-w-6 rounded-t border-[1.5px] border-chroma-mark bg-chroma-wash max-sm:max-w-3.5" style={{ height: `${(m.expected / top) * 100}%` }} /> : null}
              {m.paid > 0 ? <span className={`w-full max-w-6 bg-chroma-mark max-sm:max-w-3.5 ${m.expected > 0 ? '' : 'rounded-t'}`} style={{ height: `${(m.paid / top) * 100}%` }} /> : null}
            </button>
          ))}
        </div>
        <div className="ml-14 grid grid-cols-12 pt-1.5 text-center text-xs text-soft">
          {months.map((m) => <span key={m.month} className={m.month === now ? 'font-bold text-ink' : ''}>{monthName(m.month, 'LLL')}</span>)}
        </div>
        {shown && active !== null ? (
          <div role="status" className="pointer-events-none absolute top-0 z-10 w-44 rounded-md bg-ink px-3 py-2 text-sm text-white shadow-lg"
            style={{ left: `clamp(0px, calc(3.5rem + (100% - 3.5rem) * ${(active + 0.5) / 12} - 5.5rem), calc(100% - 11rem))`, translate: '0 -40%' }}>
            <p className="font-semibold first-letter:uppercase">{monthName(shown.month, 'LLLL yyyy')}</p>
            <p className="flex justify-between gap-3"><span>Incassato</span><span className="tabular-nums">{euro(shown.paid)}</span></p>
            <p className="flex justify-between gap-3"><span>Da incassare</span><span className="tabular-nums">{euro(shown.expected)}</span></p>
          </div>
        ) : null}
      </div>
      <details className="mt-3">
        <summary className="inline-block min-h-8 text-sm font-semibold underline underline-offset-4">Vedi i numeri</summary>
        <table className="mt-2 w-full max-w-md text-sm tabular-nums">
          <thead><tr className="border-b border-line text-left"><th className="py-1.5 font-semibold">Mese</th><th className="text-right font-semibold">Incassato</th><th className="text-right font-semibold">Da incassare</th></tr></thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.month} className="border-b border-line">
                <td className="py-1.5 first-letter:uppercase">{monthName(m.month, 'LLLL')}</td><td className="text-right">{euro(m.paid)}</td><td className="text-right">{euro(m.expected)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}
