import { CalendarDays, Check, ChevronsUpDown, LogOut, Plus, Settings, Users } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { canManage, ROLE_META } from '../lib'
import { useSession } from '../session'
import { useWorkspace } from '../workspace'
import { CreateWorkspaceForm } from './CreateWorkspaceForm'
import { ReminderWatcher } from './ReminderWatcher'
import { Avatar, Dialog, DialogHeader, WorkspaceMark } from './ui'

const LINKS = [
  { to: '/', label: 'Calendario', icon: CalendarDays },
  { to: '/team', label: 'Persone', icon: Users },
  { to: '/impostazioni', label: 'Impostazioni', icon: Settings },
]

export function Layout() {
  const { workspace, me, people } = useWorkspace()
  const { signOut } = useSession()
  const [creating, setCreating] = useState(false)

  return (
    <div className="flex h-dvh flex-col lg:flex-row">
      <aside className="chroma hidden w-60 shrink-0 flex-col p-3 lg:flex">
        <p className="mx-2 mt-2 mb-5 self-start bg-chroma pr-1 text-3xl leading-none font-extrabold tracking-tight [font-stretch:125%]">Regia</p>
        <WorkspaceSwitcher onCreate={() => setCreating(true)} />
        <nav className="mt-4 flex flex-1 flex-col gap-1">
          {LINKS.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'}
              className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-md px-3 font-semibold ${isActive ? 'bg-ink text-white' : 'hover:bg-white/30'}`}>
              <Icon size={18} />
              {label}
              {to === '/team' ? <span className="ml-auto text-sm tabular-nums">{people.length}</span> : null}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2.5 rounded-md bg-white p-2">
          <Avatar id={me.user_id} name={me.name} size={34} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-semibold">{me.name}</p>
            <p className="truncate text-[0.8125rem] text-soft">{ROLE_META[me.role].label}</p>
          </div>
          <button type="button" title="Esci" aria-label="Esci" onClick={() => void signOut()} className="rounded-md p-2 text-soft hover:bg-wash hover:text-ink">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <div className="chroma relative z-20 p-2 lg:hidden">
        <WorkspaceSwitcher onCreate={() => setCreating(true)} />
      </div>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
        <Outlet />
      </main>

      <nav className="grid grid-cols-3 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {LINKS.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'}
            className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-0.5 border-t-[3px] text-xs font-semibold ${isActive ? 'border-chroma text-ink' : 'border-transparent text-soft'}`}>
            <Icon size={20} />
            {label}
          </NavLink>
        ))}
      </nav>

      {canManage(me.role) || me.role === 'editor' ? <ReminderWatcher key={workspace.id} /> : null}
      {creating ? (
        <Dialog label="Nuova azienda" onClose={() => setCreating(false)}>
          <DialogHeader title="Nuova azienda" onClose={() => setCreating(false)} />
          <div className="px-5 pb-5"><CreateWorkspaceForm onDone={() => setCreating(false)} /></div>
        </Dialog>
      ) : null}
    </div>
  )
}

function WorkspaceSwitcher({ onCreate }: { onCreate: () => void }) {
  const { workspaces = [], selectWorkspace, signOut } = useSession()
  const { workspace } = useWorkspace()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <button type="button" aria-expanded={open} aria-label={`Azienda: ${workspace.name}. Cambia azienda`} onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2.5 rounded-md bg-white p-2 text-left font-semibold hover:bg-wash">
        <WorkspaceMark workspace={workspace} size={34} />
        <span className="min-w-0 flex-1 truncate">{workspace.name}</span>
        <ChevronsUpDown size={16} className="text-soft" />
      </button>
      {open ? (
        <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-[60vh] overflow-y-auto rounded-md bg-white p-1 shadow-[0_10px_32px_rgb(16_28_22/0.3)]">
          {workspaces.map((w) => (
            <button key={w.id} type="button" aria-current={w.id === workspace.id}
              onClick={() => { selectWorkspace(w.id); setOpen(false) }}
              className="flex min-h-11 w-full items-center gap-2.5 rounded p-1.5 text-left text-sm font-semibold hover:bg-wash">
              <WorkspaceMark workspace={w} size={28} />
              <span className="min-w-0 flex-1 truncate">{w.name}</span>
              {w.id === workspace.id ? <Check size={16} /> : null}
            </button>
          ))}
          <div className="mt-1 border-t border-line pt-1">
            <button type="button" onClick={() => { setOpen(false); onCreate() }}
              className="flex min-h-11 w-full items-center gap-2.5 rounded p-1.5 text-left text-sm font-semibold hover:bg-wash">
              <span className="flex size-7 items-center justify-center"><Plus size={18} /></span>
              Nuova azienda
            </button>
            <button type="button" onClick={() => void signOut()}
              className="flex min-h-11 w-full items-center gap-2.5 rounded p-1.5 text-left text-sm font-semibold hover:bg-wash lg:hidden">
              <span className="flex size-7 items-center justify-center"><LogOut size={17} /></span>
              Esci
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
