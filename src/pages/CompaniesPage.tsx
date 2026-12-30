import { ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CreateWorkspaceForm } from '../components/CreateWorkspaceForm'
import { todayKey } from '../components/incomes'
import { Button, Dialog, DialogHeader, WorkspaceMark } from '../components/ui'
import { PartnersSection } from './PartnersSection'
import { useData } from '../data'
import { byDate, isLate, ROLE_META, shortWhen } from '../lib'
import { euro, EVERY_META, sumCents } from '../money'
import type { Company } from '../types'

export function CompaniesPage() {
  const { companies } = useData()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  return (
    <div className="w-full max-w-5xl px-4 pt-4 pb-12 md:px-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl md:text-[2rem]">Aziende</h1>
        <Button look="main" onClick={() => setCreating(true)}><Plus size={18} /> Nuova azienda</Button>
      </header>
      <ul className="divide-y divide-line border-y border-line">
        {companies.map((c) => <CompanyRow key={c.id} company={c} />)}
      </ul>
      {companies.some((c) => c.role === 'owner') ? <PartnersSection /> : null}
      {creating ? (
        <Dialog label="Nuova azienda" onClose={() => setCreating(false)}>
          <DialogHeader title="Nuova azienda" onClose={() => setCreating(false)} />
          <div className="px-5 pb-5"><CreateWorkspaceForm onDone={(id) => void navigate(`/azienda?id=${id}`)} /></div>
        </Dialog>
      ) : null}
    </div>
  )
}

function CompanyRow({ company }: { company: Company }) {
  const { contents, fees, incomes } = useData()
  const [now] = useState(() => Date.now())
  const mine = contents.filter((c) => c.workspace_id === company.id)
  const next = mine.filter((c) => c.status !== 'done' && Date.parse(c.scheduled_at) >= now).sort(byDate)[0]
  const late = mine.filter((c) => isLate(c, now)).length
  const review = mine.filter((c) => c.status === 'review').length
  const fee = fees.find((f) => f.workspace_id === company.id)
  const today = todayKey()
  const owed = sumCents(incomes.filter((i) => i.workspace_id === company.id && !i.paid_on && i.due_on < today))
  return (
    <li>
      <Link to={`/azienda?id=${company.id}`} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 rounded-md py-3.5 hover:bg-wash md:grid-cols-[auto_1.2fr_1.6fr_1fr_auto]">
        <WorkspaceMark workspace={company} size={48} />
        <span className="min-w-0">
          <span className="block truncate text-base font-bold">{company.name}</span>
          <span className="block truncate text-sm text-soft">{company.contact_name || ROLE_META[company.role].label}</span>
        </span>
        <span className="min-w-0 text-sm max-md:col-start-2">
          {next ? <span className="block truncate"><span className="font-semibold">{next.title}</span>, {shortWhen(next.scheduled_at)}</span> : <span className="block text-soft">Niente in programma</span>}
          {late > 0 || review > 0 ? (
            <span className="block font-semibold">
              {late > 0 ? <span className="text-alarm">{late} in ritardo</span> : null}
              {late > 0 && review > 0 ? ', ' : null}
              {review > 0 ? `${review} da approvare` : null}
            </span>
          ) : null}
        </span>
        <span className="text-sm max-md:col-start-2">
          {fee ? <span className="block"><span className="font-semibold tabular-nums">{euro(fee.amount_cents)}</span> {EVERY_META[fee.every].per}</span> : null}
          {owed > 0 ? <span className="block font-semibold text-alarm tabular-nums">{euro(owed)} scaduti</span> : null}
        </span>
        <ChevronRight size={20} className="text-soft max-md:col-start-3 max-md:row-start-1" />
      </Link>
    </li>
  )
}
