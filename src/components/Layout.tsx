import { CalendarDays } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { roleLabel, useAuth } from '../auth'
import { useStore } from '../store'
import { CompanyMark } from './ui'
import { ReminderWatcher } from './ReminderWatcher'

export function Layout() {
  const { saveStatus } = useStore()
  const { company, person, leaveCompany, signOut } = useAuth()

  return (
    <div className="app-shell">
      <aside className="hidden h-full flex-col bg-ink text-paper md:flex">
        <div className="px-5 pb-4 pt-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-ember-2">Caricamenti</p>
          <h1 className="font-display text-[34px] leading-none text-paper">Regia</h1>
          <p className="mt-2 text-[13px] leading-snug text-paper/55">Cosa va pubblicato, e quando.</p>
        </div>
        <nav className="flex-1 space-y-0.5 px-3">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13.5px] font-medium transition ${
                isActive ? 'bg-paper/10 text-paper' : 'text-paper/60 hover:bg-paper/5 hover:text-paper'
              }`
            }
          >
            <CalendarDays size={16} strokeWidth={1.8} />
            Calendario
          </NavLink>
        </nav>
        <div className="border-t border-white/10 px-5 py-4">
          <p className="text-[11px] uppercase tracking-widest text-paper/40">
            {saveStatus === 'saved' ? 'Salvato' : 'Pronto'}
          </p>
          {company ? (
            <div className="mt-2 flex items-center gap-3">
              <CompanyMark company={company} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{company.name}</p>
                <p className="truncate text-[12px] text-paper/50">
                  {person ? roleLabel(person.role) : 'Azienda attiva'}
                </p>
              </div>
            </div>
          ) : null}
          <button
            type="button"
            className="mt-3 text-[11px] font-semibold text-paper/55 hover:text-paper"
            onClick={() => leaveCompany()}
          >
            Cambia azienda
          </button>
          <button
            type="button"
            className="mt-2 text-[11px] font-semibold text-paper/40 hover:text-paper"
            onClick={() => signOut()}
          >
            Esci
          </button>
        </div>
      </aside>
      <div className="flex min-h-0 min-w-0 flex-col bg-paper">
        <div className="flex items-center gap-1 overflow-x-auto border-b border-rule px-2 py-2 md:hidden">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${
                isActive ? 'bg-ink text-paper' : 'bg-paper-2 text-ink-soft'
              }`
            }
          >
            Calendario
          </NavLink>
          <span className="ml-auto truncate px-2 text-xs font-semibold">{company?.name}</span>
          <button type="button" className="px-3 py-1 text-xs font-semibold text-mute" onClick={() => signOut()}>
            Esci
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          <ReminderWatcher />
          <Outlet />
        </div>
      </div>
    </div>
  )
}
