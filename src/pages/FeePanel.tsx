import { useState, type FormEvent } from 'react'
import { AmountField, IncomeDialog, IncomeList, todayKey } from '../components/incomes'
import { Button, SelectField, TextField } from '../components/ui'
import { useCompany, useData } from '../data'
import { centsToInput, EVERY_META, parseEuro } from '../money'
import { useToast } from '../toast'
import type { Every, Fee, Income } from '../types'

/** Compenso fisso e movimenti di una sola azienda. Lo vede solo il titolare. */
export function FeePanel() {
  const { company } = useCompany()
  const { fees, incomes } = useData()
  const [open, setOpen] = useState<Income | 'new' | null>(null)
  const fee = fees.find((f) => f.workspace_id === company.id)
  const mine = incomes.filter((i) => i.workspace_id === company.id)
  const waiting = mine.filter((i) => !i.paid_on).sort((a, b) => a.due_on.localeCompare(b.due_on))
  const paid = mine.filter((i) => i.paid_on).sort((a, b) => b.paid_on!.localeCompare(a.paid_on!))
  const nextDue = waiting.find((i) => i.plan_due)?.due_on ?? fee?.next_due ?? todayKey()

  return (
    <div className="max-w-2xl space-y-10">
      <FeeForm key={fee ? `${fee.amount_cents}-${fee.every}-${nextDue}` : 'none'} fee={fee} nextDue={nextDue} />
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg">Da incassare</h2>
          <Button onClick={() => setOpen('new')}>Aggiungi entrata</Button>
        </div>
        {waiting.length > 0 ? <IncomeList incomes={waiting} onOpen={setOpen} /> : <p className="text-soft">Niente da incassare.</p>}
      </section>
      {paid.length > 0 ? (
        <section>
          <h2 className="mb-3 text-lg">Già incassato</h2>
          <IncomeList incomes={paid} onOpen={setOpen} />
        </section>
      ) : null}
      {open ? <IncomeDialog income={open === 'new' ? undefined : open} companies={[company]} onClose={() => setOpen(null)} /> : null}
    </div>
  )
}

function FeeForm({ fee, nextDue }: { fee?: Fee; nextDue: string }) {
  const { company } = useCompany()
  const { setFee } = useData()
  const toast = useToast()
  const [amount, setAmount] = useState(fee ? centsToInput(fee.amount_cents) : '')
  const [every, setEvery] = useState<Every>(fee?.every ?? 'month')
  const [first, setFirst] = useState(nextDue)
  const [stopping, setStopping] = useState(false)
  const [busy, setBusy] = useState(false)
  const cents = parseEuro(amount)
  const changed = !fee || cents !== fee.amount_cents || every !== fee.every || first !== nextDue

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!cents) return
    setBusy(true)
    if (await setFee(company.id, { amount_cents: cents, every, first_due: first })) toast('Compenso salvato')
    setBusy(false)
  }

  return (
    <section>
      <h2 className="mb-1 text-lg">Compenso fisso</h2>
      <p className="mb-4 text-soft">Regia crea da sola ogni scadenza da incassare. Lo vedono solo i titolari, mai collaboratori e clienti.</p>
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-x-2 gap-y-4 sm:grid-cols-3">
          <AmountField label="Quanto" value={amount} onChange={setAmount} />
          <SelectField label="Ogni quanto" value={every} onChange={(e) => setEvery(e.target.value as Every)}>
            {(Object.keys(EVERY_META) as Every[]).map((k) => <option key={k} value={k}>{EVERY_META[k].label}</option>)}
          </SelectField>
          <TextField label={fee ? 'Vale dalla scadenza del' : 'Prima scadenza'} type="date" required value={first} onChange={(e) => setFirst(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {stopping ? (
            <>
              <p className="w-full">Le prossime scadenze spariscono. Quelle già passate e quelle incassate restano.</p>
              <Button look="alarm" onClick={() => void setFee(company.id, null).then((ok) => ok && toast('Compenso fermato'))}>Ferma il compenso</Button>
              <Button autoFocus onClick={() => setStopping(false)}>Annulla</Button>
            </>
          ) : (
            <>
              <Button type="submit" look="main" disabled={busy || !cents || !changed}>Salva compenso</Button>
              {fee ? <Button look="quiet" onClick={() => setStopping(true)}>Non lavoriamo più insieme</Button> : null}
            </>
          )}
        </div>
      </form>
    </section>
  )
}
