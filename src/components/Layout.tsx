import { Building2, CalendarDays, CircleUserRound, LogOut, Wallet } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useData } from '../data'
import { useSession } from '../session'
import { Avatar } from './ui'

export function Layout() {
  const { me, companies } = useData()
  const { signOut } = useSession()
  const links = [
    { to: '/', label: 'Calendario', icon: CalendarDays },
    { to: '/aziende', label: 'Aziende', icon: Building2 },
    // Gli incassi li vede solo chi è titolare di almeno un'azienda.
    ...(companies.some((c) => c.role === 'owner') ? [{ to: '/incassi', label: 'Incassi', icon: Wallet }] : []),
  ]
  const phoneLinks = [...links, { to: '/profilo', label: 'Profilo', icon: CircleUserRound }]

  return (
    <div className="flex h-dvh flex-col lg:flex-row">
      <aside className="chroma hidden w-60 shrink-0 flex-col p-3 lg:flex">
        <p className="mx-2 mt-2 mb-6 self-start bg-chroma pr-1 text-3xl leading-none font-extrabold tracking-tight [font-stretch:125%]">Regia</p>
        <nav className="flex flex-1 flex-col gap-1">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'}
              className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-md px-3 font-semibold ${isActive ? 'bg-ink text-white' : 'bg-chroma hover:bg-white/30'}`}>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-1 rounded-md bg-white p-1">
          <NavLink to="/profilo" className="flex min-w-0 flex-1 items-center gap-2.5 rounded p-1 hover:bg-wash">
            <Avatar id={me.id} name={me.name} size={34} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-semibold">{me.name}</span>
              <span className="block truncate text-[0.8125rem] text-soft">Il tuo profilo</span>
            </span>
          </NavLink>
          <button type="button" title="Esci" aria-label="Esci" onClick={() => void signOut()} className="rounded-md p-2 text-soft hover:bg-wash hover:text-ink">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <div className="chroma px-4 py-2.5 lg:hidden">
        <p className="inline-block bg-chroma pr-1 text-xl leading-none font-extrabold tracking-tight [font-stretch:125%]">Regia</p>
      </div>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
        <Outlet />
      </main>

      <nav className="grid auto-cols-fr grid-flow-col border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {phoneLinks.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'}
            className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-0.5 border-t-[3px] text-xs font-semibold ${isActive ? 'border-chroma text-ink' : 'border-transparent text-soft'}`}>
            <Icon size={20} /> {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
