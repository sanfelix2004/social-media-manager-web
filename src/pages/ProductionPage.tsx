import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { useState } from 'react'
import { uid } from '../lib'
import { useStore } from '../store'
import type { TaskColumn } from '../types'
import { Chip, FieldLabel, PrimaryButton, Select, TextInput } from '../components/ui'

const COLS: { id: TaskColumn; label: string }[] = [
  { id: 'todo', label: 'Da fare' },
  { id: 'doing', label: 'In corso' },
  { id: 'done', label: 'Fatto' },
]

export function ProductionPage() {
  const { tasks, companies, addTask, moveTask, deleteTask } = useStore()
  const [companyId, setCompanyId] = useState('all')
  const [title, setTitle] = useState('')
  const [assignee, setAssignee] = useState('')
  const [forCompany, setForCompany] = useState(companies[0]?.id ?? '')

  const filtered = tasks.filter((t) => companyId === 'all' || t.companyId === companyId)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="border-b border-rule px-6 py-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">Operativo</p>
        <h1 className="font-display text-4xl">Produzione</h1>
        <p className="mt-1 text-sm text-mute">Riprese, montaggi, approvazioni, diritti musicali.</p>
      </header>
      <div className="flex flex-wrap items-end gap-2 border-b border-rule px-6 py-3">
        <Chip active={companyId === 'all'} onClick={() => setCompanyId('all')}>
          Tutte
        </Chip>
        {companies.map((c) => (
          <Chip key={c.id} color={c.color} active={companyId === c.id} onClick={() => setCompanyId(c.id)}>
            {c.name}
          </Chip>
        ))}
        <div className="ml-auto flex flex-wrap items-end gap-2">
          <div>
            <FieldLabel>Nuovo task</FieldLabel>
            <TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Cosa va fatto" />
          </div>
          <Select value={forCompany} onChange={(e) => setForCompany(e.target.value)}>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <TextInput
            className="max-w-[160px]"
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
            placeholder="Assegnato a"
          />
          <PrimaryButton
            type="button"
            disabled={!title.trim() || !forCompany}
            onClick={() => {
              addTask({
                id: uid(),
                companyId: forCompany,
                title,
                column: 'todo',
                due: new Date().toISOString(),
                assignee,
              })
              setTitle('')
            }}
          >
            Aggiungi
          </PrimaryButton>
        </div>
      </div>
      <div className="grid min-h-0 flex-1 gap-3 overflow-auto p-4 md:grid-cols-3">
        {COLS.map((col) => (
          <section key={col.id} className="flex min-h-[420px] flex-col rounded-2xl bg-paper-2 p-3">
            <h2 className="px-1 py-2 text-sm font-semibold">
              {col.label}{' '}
              <span className="text-mute">{filtered.filter((t) => t.column === col.id).length}</span>
            </h2>
            <div className="flex flex-1 flex-col gap-2">
              {filtered
                .filter((t) => t.column === col.id)
                .map((task) => {
                  const c = companies.find((x) => x.id === task.companyId)
                  return (
                    <article key={task.id} className="rounded-xl border border-rule bg-white p-3">
                      <p className="text-sm font-semibold">{task.title}</p>
                      <p className="mt-1 text-xs text-mute">
                        {c?.name} · {task.assignee} · {format(parseISO(task.due), 'd MMM', { locale: it })}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {COLS.filter((x) => x.id !== task.column).map((x) => (
                          <button
                            key={x.id}
                            type="button"
                            className="rounded-full bg-paper px-2 py-0.5 text-[10px] font-semibold"
                            onClick={() => moveTask(task.id, x.id)}
                          >
                            → {x.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-red-700"
                          onClick={() => deleteTask(task.id)}
                        >
                          Elimina
                        </button>
                      </div>
                    </article>
                  )
                })}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
