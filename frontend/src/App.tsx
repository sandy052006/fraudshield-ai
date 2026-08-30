import { useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Transactions from './pages/Transactions'
import Alerts from './pages/Alerts'
import Investigations from './pages/Investigations'
import Copilot from './pages/Copilot'
import Analytics from './pages/Analytics'
import SettingsPage from './pages/SettingsPage'
import Agent from './pages/Agent'
import Login from './pages/Login'
import { isAuthenticated } from './lib/auth'

function PrivateRoute({ children }: { children: React.ReactNode }) {
  // For development: skip auth if backend auth is not configured
  // Change to: if (!isAuthenticated()) return <Navigate to="/login" replace />
  // once you want to enforce login
  return <>{children}</>
}

export default function App() {
  const [loggedIn, setLoggedIn] = useState(isAuthenticated())

  if (!loggedIn) {
    return (
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login onSuccess={() => setLoggedIn(true)} />} />
          <Route path="*" element={<Login onSuccess={() => setLoggedIn(true)} />} />
        </Routes>
      </BrowserRouter>
    )
  }

  return (
    <BrowserRouter>
      <PrivateRoute>
        <Layout>
          <Routes>
            <Route path="/"                element={<Dashboard />} />
            <Route path="/transactions/*"  element={<Transactions />} />
            <Route path="/alerts/*"        element={<Alerts />} />
            <Route path="/investigations/*" element={<Investigations />} />
            <Route path="/copilot/*"       element={<Copilot />} />
            <Route path="/analytics/*"     element={<Analytics />} />
            <Route path="/agent/*"         element={<Agent />} />
            <Route path="/settings/*"      element={<SettingsPage />} />
            <Route path="/login"           element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </PrivateRoute>
    </BrowserRouter>
  )
}
