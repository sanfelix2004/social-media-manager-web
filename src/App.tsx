import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { isConfigured, supabase } from './backend'
import { Layout } from './components/Layout'
import { Button, Loading } from './components/ui'
import { AcceptInvitePage, AuthPage, FirstWorkspacePage, NewPasswordPage, NotConfiguredPage } from './pages/AuthPage'
import { CalendarPage } from './pages/CalendarPage'
import { SettingsPage } from './pages/SettingsPage'
import { TeamPage } from './pages/TeamPage'
import { SessionProvider, useSession } from './session'
import { ToastProvider } from './toast'
import { WorkspaceProvider } from './workspace'

const basename = import.meta.env.BASE_URL.replace(/\/$/, '')

export default function App() {
  if (!isConfigured) return <NotConfiguredPage />
  return (
    <ToastProvider>
      <SessionProvider>
        <BrowserRouter basename={basename}>
          <Gate />
        </BrowserRouter>
      </SessionProvider>
    </ToastProvider>
  )
}

function waiting(error: string | null, retry: () => void) {
  if (!error) return <Loading />
  return <Loading><span className="space-y-4"><span className="block font-semibold text-ink">{error}</span><span className="flex justify-center gap-2"><Button onClick={retry}>Riprova</Button><Button look="quiet" onClick={() => void supabase.auth.signOut({ scope: 'local' })}>Esci</Button></span></span></Loading>
}

function Gate() {
  const { user, recovering, inviteToken, workspaces, workspace, loadError, refreshWorkspaces } = useSession()
  if (user === undefined) return <Loading />
  if (!user) return <AuthPage />
  if (recovering) return <NewPasswordPage />
  if (inviteToken) return <AcceptInvitePage key={inviteToken} token={inviteToken} />
  if (!workspaces) return waiting(loadError, () => void refreshWorkspaces())
  if (!workspace) return <FirstWorkspacePage />
  return (
    <WorkspaceProvider key={workspace.id} workspace={workspace} fallback={waiting}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<CalendarPage />} />
          <Route path="team" element={<TeamPage />} />
          <Route path="impostazioni" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </WorkspaceProvider>
  )
}
