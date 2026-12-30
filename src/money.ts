import type { Every, Fee, Income } from './types'

export const EVERY_META: Record<Every, { label: string; per: string; months: number }> = {
  month: { label: 'Ogni mese', per: 'al mese', months: 1 },
  quarter: { label: 'Ogni 3 mesi', per: 'ogni 3 mesi', months: 3 },
  year: { label: 'Ogni anno', per: 'all’anno', months: 12 },
}

/** Gli importi sono centesimi interi: niente somme con la virgola. */
export function euro(cents: number): string {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 === 0 ? 0 : 2, useGrouping: 'always',
  } as Intl.NumberFormatOptions).format(cents / 100)
}

export const centsToInput = (cents: number) => (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2).replace('.', ',')

/** Accetta "200", "1.200", "1.200,50" e "99.90". Restituisce null se non è un importo valido. */
export function parseEuro(text: string): number | null {
  let s = text.replace(/[\s€]/g, '')
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null
  const cents = Math.round(Number(s) * 100)
  return cents > 0 && cents <= 100_000_000 ? cents : null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Come private.fee_after nel database: il 31 diventa l'ultimo giorno nei mesi corti. */
export function feeAfter(due: string, every: Every, dueDay: number): string {
  const [year, month] = due.split('-').map(Number)
  const index = year * 12 + (month - 1) + EVERY_META[every].months
  const y = Math.floor(index / 12)
  const m = (index % 12) + 1
  return `${y}-${pad(m)}-${pad(Math.min(dueDay, new Date(Date.UTC(y, m, 0)).getUTCDate()))}`
}

export const perMonth = (fees: Fee[]) =>
  Math.round(fees.reduce((sum, f) => sum + f.amount_cents / EVERY_META[f.every].months, 0))

export const sumCents = (incomes: Income[]) => incomes.reduce((sum, i) => sum + i.amount_cents, 0)

export type MonthTotal = { month: string; paid: number; expected: number }

/**
 * Dodici mesi di un anno. Pagato: nel mese in cui sono arrivati i soldi.
 * Previsto: scadenze non pagate, più quelle che i compensi genereranno.
 */
export function yearTotals(fees: Fee[], incomes: Income[], year: number): MonthTotal[] {
  const months = Array.from({ length: 12 }, (_, i) => ({ month: `${year}-${pad(i + 1)}`, paid: 0, expected: 0 }))
  const at = (date: string) => months.find((m) => date.startsWith(m.month))
  for (const i of incomes) {
    const month = at(i.paid_on ?? i.due_on)
    if (month) month[i.paid_on ? 'paid' : 'expected'] += i.amount_cents
  }
  for (const f of fees) {
    for (let due = f.next_due; due <= `${year}-12-31`; due = feeAfter(due, f.every, f.due_day)) {
      const month = at(due)
      if (month) month.expected += f.amount_cents
    }
  }
  return months
}
