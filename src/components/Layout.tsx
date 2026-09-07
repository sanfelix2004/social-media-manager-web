import {
  BarChart3,
  CalendarDays,
  Clapperboard,
  FolderOpen,
  Inbox,
  LayoutDashboard,
  Library,
  PenLine,
  Sparkles,
  Building2,
} from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useStore } from '../store'

const links = [
  { to: '/', label: 'Panoramica', icon: LayoutDashboard },
  { to: '/calendario', label: 'Calendario', icon: CalendarDays },
  { to: '/video', label: 'Video & pipeline', icon: Clapperboard },
  { to: '/aziende', label: 'Aziende', icon: Building2 },
  { to: '/inbox', label: 'Inbox community', icon: Inbox },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/studio', label: 'Studio copy', icon: PenLine },
  { to: '/produzione', label: 'Produzione', icon: Sparkles },
  { to: '/libreria', label: 'Libreria', icon: Library },
  { to: '/report', label: 'Report clienti', icon: FolderOpen },
]

export function Layout() {
  const { inbox, videos, companies } = useStore()
  const unread = inbox.filter((i) => !i.replied).length
  const review = videos.filter((v) => v.status === 'review').length

  return (
    <div className="app-shell">
      <aside className="hidden h-full flex-col bg-ink text-paper md:flex">
        <div className="px-5 pb-4 pt-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-ember-2">Social studio</p>
          <h1 className="font-display text-[34px] leading-none text-paper">Regia</h1>
          <p className="mt-2 text-[13px] leading-snug text-paper/55">
            Ogni azienda. Ogni video. Ogni giorno.
          </p>
        </div>
        <nav className="flex-1 space-y-0.5 px-3">
          {links.map((link) => {
            const Icon = link.icon
            const badge =
              link.to === '/inbox' ? unread : link.to === '/video' ? review : 0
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
                {badge > 0 ? (
                  <span className="rounded-full bg-ember px-1.5 text-[10px] font-bold text-white">{badge}</span>
                ) : null}
              </NavLink>
            )
          })}
        </nav>
        <div className="border-t border-white/10 px-5 py-4">
          <p className="text-[11px] uppercase tracking-widest text-paper/40">{companies.length} aziende in roster</p>
          <div className="mt-2 flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ember text-sm font-semibold text-white">
              SM
            </span>
            <div>
              <p className="text-sm font-semibold">Tu</p>
              <p className="text-[12px] text-paper/50">Social media manager</p>
            </div>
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
