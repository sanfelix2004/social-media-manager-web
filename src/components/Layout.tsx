import { CalendarDays, Building2 } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth'
import { useStore } from '../store'

const links = [
  { to: '/', label: 'Calendario', icon: CalendarDays },
  { to: '/aziende', label: 'Aziende', icon: Building2 },
]

export function Layout() {
  const { companies, saveStatus } = useStore()
  const { org, user, profileName, signOut, selectOrg } = useAuth()
  const initials = (profileName || user?.email || 'SM')
    .split(/[\s@]/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'SM'

  return (
    <div className="app-shell">
      <aside className="hidden h-full flex-col bg-ink text-paper md:flex">
        <div className="px-5 pb-4 pt-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-ember-2">Caricamenti</p>
          <h1 className="font-display text-[34px] leading-none text-paper">Regia</h1>
          <p className="mt-2 text-[13px] leading-snug text-paper/55">Cosa va pubblicato, e quando.</p>
        </div>
        <nav className="flex-1 space-y-0.5 px-3">
          {links.map((link) => {
            const Icon = link.icon
            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13.5px] font-medium transition ${
                    isActive ? 'bg-paper/10 text-paper' : 'text-paper/60 hover:bg-paper/5 hover:text-paper'
                  }`
                }
              >
                <Icon size={16} strokeWidth={1.8} />
                <span className="flex-1">{link.label}</span>
              </NavLink>
            )
          })}
        </nav>
        <div className="border-t border-white/10 px-5 py-4">
          <p className="text-[11px] uppercase tracking-widest text-paper/40">
            {org?.name} · {companies.length} aziende
          </p>
          <p className="mt-1 text-[11px] text-paper/40">
            {saveStatus === 'saving'
              ? 'Salvataggio…'
              : saveStatus === 'saved'
                ? 'Salvato'
                : saveStatus === 'error'
                  ? 'Errore di salvataggio'
                  : 'Cloud'}
            {org ? ` · ${org.invite_code}` : ''}
          </p>
          <div className="mt-2 flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ember text-sm font-semibold text-white">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{profileName || user?.email}</p>
              <p className="truncate text-[12px] text-paper/50">{user?.email}</p>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="text-[11px] font-semibold text-paper/55 hover:text-paper"
              onClick={() => selectOrg(null)}
            >
              Cambia org
            </button>
            <button
              type="button"
              className="text-[11px] font-semibold text-paper/55 hover:text-paper"
              onClick={() => void navigator.clipboard.writeText(org?.invite_code ?? '')}
            >
              Copia invito
            </button>
            <button type="button" className="text-[11px] font-semibold text-paper/55 hover:text-paper" onClick={() => void signOut()}>
              Esci
            </button>
          </div>
        </div>
      </aside>
      <div className="flex min-h-0 min-w-0 flex-col bg-paper">
        <div className="flex gap-1 overflow-x-auto border-b border-rule px-2 py-2 md:hidden">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${
                  isActive ? 'bg-ink text-paper' : 'bg-paper-2 text-ink-soft'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
