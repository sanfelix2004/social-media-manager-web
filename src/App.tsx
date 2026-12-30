import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { isConfigured, supabase } from './backend'
import { Layout } from './components/Layout'
import { Button, Loading } from './components/ui'
import { DataProvider } from './data'
import { AcceptInvitePage, AuthPage, FirstWorkspacePage, NewPasswordPage, NotConfiguredPage } from './pages/AuthPage'
import { CalendarPage } from './pages/CalendarPage'
import { ClientPage } from './pages/ClientPage'
import { CompaniesPage } from './pages/CompaniesPage'
import { CompanyPage } from './pages/CompanyPage'
import { IncomePage } from './pages/IncomePage'
import { ProfilePage } from './pages/ProfilePage'
import { clientTokenFromUrl, SessionProvider, useSession } from './session'
import { ToastProvider } from './toast'

const basename = import.meta.env.BASE_URL.replace(/\/$/, '')

export default function App() {
  const [clientToken, setClientToken] = useState(clientTokenFromUrl)
  useEffect(() => {
    const onHash = () => setClientToken(clientTokenFromUrl())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  if (!isConfigured) return <NotConfiguredPage />
  return (
    <ToastProvider>
      <SessionProvider>
        <BrowserRouter basename={basename}>
          {/* Il link del cliente vale da solo, anche dove qualcuno ha già fatto l'accesso. */}
          {clientToken ? <ClientPage key={clientToken} token={clientToken} /> : <Gate />}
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
  const { user, recovering, inviteToken, workspaces, loadError, refreshWorkspaces } = useSession()
  if (user === undefined) return <Loading />
  if (!user) return <AuthPage />
  if (recovering) return <NewPasswordPage />
  if (inviteToken) return <AcceptInvitePage key={inviteToken} token={inviteToken} />
  if (!workspaces) return waiting(loadError, () => void refreshWorkspaces())
  if (workspaces.length === 0) return <FirstWorkspacePage />
  return (
    <DataProvider key={user.id} fallback={waiting}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<CalendarPage />} />
          <Route path="aziende" element={<CompaniesPage />} />
          <Route path="azienda" element={<CompanyPage />} />
          <Route path="incassi" element={<IncomePage />} />
          <Route path="profilo" element={<ProfilePage />} />
          {/* Indirizzi della versione precedente. */}
          <Route path="team" element={<Navigate to="/aziende" replace />} />
          <Route path="impostazioni" element={<Navigate to="/aziende" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </DataProvider>
  )
}
