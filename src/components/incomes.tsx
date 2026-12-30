import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { Check, Trash2, Undo2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useData } from '../data'
import { dayKey } from '../lib'
import { centsToInput, euro, parseEuro } from '../money'
import { useToast } from '../toast'
import type { Company, Income } from '../types'
import { Button, Dialog, DialogHeader, SelectField, TextField, WorkspaceMark } from './ui'

const shortDay = (date: string) => format(parseISO(date), 'd MMM yyyy', { locale: it })
export const todayKey = () => dayKey(new Date())
export const incomeTitle = (income: Income) => income.description || 'Compenso'

/** Righe con l'azione giusta: "Segna incassato" se manca, "Annulla incasso" se c'è già. */
export function IncomeList({ incomes, companies, onOpen }: { incomes: Income[]; companies?: Company[]; onOpen: (income: Income) => void }) {
  const { updateIncome } = useData()
  const toast = useToast()
  const today = todayKey()
  return (
    <ul className="divide-y divide-line border-y border-line">
      {incomes.map((income) => {
        const company = companies?.find((c) => c.id === income.workspace_id)
        const late = !income.paid_on && income.due_on < today
        return (
          <li key={income.id} className="flex items-center gap-3 py-2">
            <button type="button" onClick={() => onOpen(income)} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-md text-left hover:bg-wash">
              {company ? <WorkspaceMark workspace={company} size={36} /> : null}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{company ? company.name : incomeTitle(income)}</span>
                <span className={`block text-sm ${late ? 'font-semibold text-alarm' : 'text-soft'}`}>
                  {company && income.description ? `${income.description}, ` : ''}
                  {income.paid_on ? `incassato il ${shortDay(income.paid_on)}` : late ? `scaduto il ${shortDay(income.due_on)}` : `scade il ${shortDay(income.due_on)}`}
                </span>
              </span>
              <span className="text-lg font-bold tabular-nums">{euro(income.amount_cents)}</span>
            </button>
            {income.paid_on ? (
              <Button look="quiet" aria-label={`Annulla incasso, ${company?.name ?? incomeTitle(income)}`} title="Annulla incasso"
                onClick={() => void updateIncome(income.id, { paid_on: null }).then((ok) => ok && toast('Torna da incassare'))}><Undo2 size={17} /></Button>
            ) : (
              <Button aria-label={`Segna incassato, ${company?.name ?? incomeTitle(income)}`}
                onClick={() => void updateIncome(income.id, { paid_on: today }).then((ok) => ok && toast(`Incassati ${euro(income.amount_cents)}`))}>
                <Check size={17} /> <span className="max-sm:hidden">Segna incassato</span>
              </Button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Senza `income` aggiunge un'entrata nuova, per lavori fuori dal compenso fisso. */
export function IncomeDialog({ income, companies, onClose }: { income?: Income; companies: Company[]; onClose: () => void }) {
  const { addIncome, updateIncome, deleteIncome } = useData()
  const toast = useToast()
  const [companyId, setCompanyId] = useState(income?.workspace_id ?? companies[0].id)
  const [description, setDescription] = useState(income?.description ?? '')
  const [amount, setAmount] = useState(income ? centsToInput(income.amount_cents) : '')
  const [due, setDue] = useState(income?.due_on ?? todayKey())
  const [paid, setPaid] = useState(Boolean(income?.paid_on))
  const [paidOn, setPaidOn] = useState(income?.paid_on ?? todayKey())
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const cents = parseEuro(amount)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!cents) return
    setBusy(true)
    const fields = { description: description.trim(), amount_cents: cents, due_on: due, paid_on: paid ? paidOn : null }
    const ok = income ? await updateIncome(income.id, fields) : await addIncome({ ...fields, workspace_id: companyId })
    setBusy(false)
    if (!ok) return
    toast(income ? 'Entrata aggiornata' : 'Entrata aggiunta')
    onClose()
  }

  const title = income ? 'Modifica entrata' : 'Aggiungi entrata'
  return (
    <Dialog label={title} onClose={onClose}>
      <DialogHeader title={title} onClose={onClose} />
      <form onSubmit={submit} className="space-y-4 px-5 pb-5">
        {companies.length > 1 && !income ? (
          <SelectField label="Azienda" value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </SelectField>
        ) : <p className="font-semibold">{companies.find((c) => c.id === companyId)?.name}</p>}
        <TextField label="Per cosa" maxLength={120} data-autofocus={income ? undefined : true} value={description} onChange={(e) => setDescription(e.target.value)}
          placeholder={income?.plan_due ? 'Compenso' : 'Es. Servizio fotografico'} />
        <div className="grid grid-cols-2 gap-2">
          <AmountField label="Importo" value={amount} onChange={setAmount} />
          <TextField label="Scadenza" type="date" required value={due} onChange={(e) => setDue(e.target.value)} />
        </div>
        <label className="flex min-h-10 cursor-pointer items-center gap-3 font-semibold">
          <input type="checkbox" className="size-5 accent-chroma-mark" checked={paid} onChange={(e) => setPaid(e.target.checked)} /> Già incassato
        </label>
        {paid ? <TextField label="Incassato il" type="date" required max={todayKey()} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} /> : null}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {income ? (asking ? (
            <>
              <Button look="alarm" onClick={() => { onClose(); void deleteIncome(income.id).then((ok) => ok && toast('Entrata eliminata')) }}>Sì, elimina</Button>
              <Button autoFocus onClick={() => setAsking(false)}>No, tieni</Button>
            </>
          ) : <Button look="quiet" onClick={() => setAsking(true)}><Trash2 size={17} /> Elimina</Button>) : null}
          {asking ? null : <Button type="submit" look="main" className="ml-auto" disabled={busy || !cents}>{income ? 'Salva modifiche' : 'Aggiungi entrata'}</Button>}
        </div>
      </form>
    </Dialog>
  )
}

export function AmountField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const wrong = value.trim() !== '' && parseEuro(value) === null
  return (
    <TextField label={label} required inputMode="decimal" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)}
      placeholder="Es. 200" aria-invalid={wrong || undefined} hint={wrong ? 'Scrivi un importo, per esempio 1.200,50' : 'In euro'} />
  )
}
