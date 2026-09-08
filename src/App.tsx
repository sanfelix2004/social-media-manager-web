import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth'
import { Layout } from './components/Layout'
import { AuthPage } from './pages/AuthPage'
import { CalendarPage } from './pages/CalendarPage'
import { CompaniesPage } from './pages/CompaniesPage'
import { StoreProvider } from './store'

const basename = import.meta.env.BASE_URL.replace(/\/$/, '')

export default function App() {
  return (
    <AuthProvider>
      <StoreProvider>
        <BrowserRouter basename={basename}>
          <Gate />
        </BrowserRouter>
      </StoreProvider>
    </AuthProvider>
  )
}

function Gate() {
  const { loading, configured, user, org } = useAuth()
  if (loading) {
    return (
      <div className="flex min-h-full items-center justify-center bg-ink text-paper">
        <p className="font-display text-3xl">Regia</p>
      </div>
    )
  }
  if (!configured || !user || !org) return <AuthPage />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<CalendarPage />} />
        <Route path="aziende" element={<CompaniesPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
