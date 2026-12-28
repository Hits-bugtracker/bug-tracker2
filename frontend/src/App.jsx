import { useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router'
import AuthProvider from './auth/AuthProvider.jsx'
import { useAuth } from './auth/useAuth.js'
import LoginPage from './pages/LoginPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import SoftwarePage from './pages/SoftwarePage.jsx'
import TicketsPage from './pages/TicketsPage.jsx'
import TicketFormPage from './pages/TicketFormPage.jsx'
import TicketDetailsPage from './pages/TicketDetailsPage.jsx'
import NotificationsPage from './pages/NotificationsPage.jsx'
import { getUnreadCount } from './api/notifications.js'

function AppContent() {
  const { user, logout } = useAuth()

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  return <AuthenticatedLayout key={user.id} user={user} logout={logout} />
}

function AuthenticatedLayout({ user, logout }) {
  const location = useLocation()
  const [unreadCount, setUnreadCount] = useState(0)

  const refreshUnread = useCallback(() => {
    getUnreadCount()
      .then((data) => setUnreadCount(data.count))
      .catch(() => {})
  }, [])

  useEffect(() => {
    refreshUnread()
  }, [location.pathname, refreshUnread])

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <p className="sidebar-title">Баг-трекер</p>

        <nav className="sidebar-nav" aria-label="Разделы приложения">
          <NavLink to="/software">ПО</NavLink>
          <NavLink to="/tickets">Тикеты</NavLink>
          <NavLink to="/notifications" className="sidebar-link-with-badge">
            Уведомления
            {unreadCount > 0 && <span className="sidebar-badge">{unreadCount}</span>}
          </NavLink>
        </nav>

        <div className="sidebar-user">
          <p className="sidebar-role-label">Роль</p>
          <p className="sidebar-role">{user.roleLabel}</p>
          <button type="button" className="sidebar-logout" onClick={logout}>
            Выйти
          </button>
        </div>
      </aside>

      <main className="page-content">
        <Routes>
          <Route path="/" element={<Navigate to="/software" replace />} />
          <Route path="/login" element={<Navigate to="/software" replace />} />
          <Route path="/register" element={<Navigate to="/software" replace />} />
          <Route path="/software" element={<SoftwarePage />} />
          <Route path="/tickets" element={<TicketsPage />} />
          <Route path="/tickets/new" element={<TicketFormPage />} />
          <Route path="/tickets/:ticketId/edit" element={<TicketFormPage />} />
          <Route path="/tickets/:ticketId" element={<TicketDetailsPage />} />
          <Route path="/notifications" element={<NotificationsPage onUnreadChange={refreshUnread} />} />
          <Route path="*" element={<h1>Страница не найдена</h1>} />
        </Routes>
      </main>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </AuthProvider>
  )
}