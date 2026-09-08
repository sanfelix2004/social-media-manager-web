import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth'
import { Layout } from './components/Layout'
import { AnalyticsPage } from './pages/AnalyticsPage'
import { AuthPage } from './pages/AuthPage'
import { CalendarPage } from './pages/CalendarPage'
import { CompaniesPage } from './pages/CompaniesPage'
import { DashboardPage } from './pages/DashboardPage'
import { InboxPage } from './pages/InboxPage'
import { LibraryPage } from './pages/LibraryPage'
import { ProductionPage } from './pages/ProductionPage'
import { ReportsPage } from './pages/ReportsPage'
import { StudioPage } from './pages/StudioPage'
import { VideosPage } from './pages/VideosPage'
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
        <Route index element={<DashboardPage />} />
        <Route path="calendario" element={<CalendarPage />} />
        <Route path="video" element={<VideosPage />} />
        <Route path="aziende" element={<CompaniesPage />} />
        <Route path="inbox" element={<InboxPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="studio" element={<StudioPage />} />
        <Route path="produzione" element={<ProductionPage />} />
        <Route path="libreria" element={<LibraryPage />} />
        <Route path="report" element={<ReportsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
