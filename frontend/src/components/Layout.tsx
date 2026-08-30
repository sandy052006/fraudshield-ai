import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  ArrowLeftRight,
  Bell,
  FolderOpen,
  Bot,
  BarChart3,
  Shield,
  Settings,
  Cpu,
  LogOut,
} from 'lucide-react'
import { getHealth, getAlertSummary } from '../lib/api'
import { logout, getUser } from '../lib/auth'

interface NavItem {
  to: string
  label: string
  icon: React.ReactNode
  badge?: number
  description: string
}

const navItems: NavItem[] = [
  {
    to: '/',
    label: 'Dashboard',
    icon: <LayoutDashboard size={18} />,
    description: 'Overview & KPIs',
  },
  {
    to: '/transactions',
    label: 'Transactions',
    icon: <ArrowLeftRight size={18} />,
    description: 'Browse & filter',
  },
  {
    to: '/alerts',
    label: 'Alerts',
    icon: <Bell size={18} />,
    badge: 0,
    description: 'Risk signals',
  },
  {
    to: '/investigations',
    label: 'Investigations',
    icon: <FolderOpen size={18} />,
    description: 'Case management',
  },
  {
    to: '/copilot',
    label: 'AI Copilot',
    icon: <Bot size={18} />,
    description: 'LLM chat assistant',
  },
  {
    to: '/agent',
    label: 'AI Agent',
    icon: <Cpu size={18} />,
    description: 'Autonomous tasks',
  },
  {
    to: '/analytics',
    label: 'Analytics',
    icon: <BarChart3 size={18} />,
    description: 'Trends & insights',
  },
]

function BackendStatus() {
  const [online, setOnline] = useState<boolean | null>(null)
  const navigate = useNavigate()
  const user = getUser()

  useEffect(() => {
    let mounted = true
    const check = async () => {
      try {
        await getHealth()
        if (mounted) setOnline(true)
      } catch {
        if (mounted) setOnline(false)
      }
    }
    check()
    const id = setInterval(check, 15_000)
    return () => {
      mounted = false
      clearInterval(id)
    }
  }, [])

  const handleLogout = () => {
    logout()
    window.location.href = '/login'
  }

  if (online === null) return null

  return (
    <div className="sidebar-footer">
      {user && (
        <div style={{ marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            <div style={{ fontWeight: 700 }}>{user.full_name ?? user.username}</div>
            <div style={{ color: 'var(--text-muted)', textTransform: 'capitalize' }}>{user.role}</div>
          </div>
          <button
            onClick={handleLogout}
            title="Sign out"
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--text-muted)', padding: 4, borderRadius: 6,
            }}
          >
            <LogOut size={13} />
          </button>
        </div>
      )}
      <div className="sidebar-status">
        <span className={`status-dot ${online ? '' : 'offline'}`} />
        <span>API {online ? 'connected' : 'offline'}</span>
      </div>
      <div style={{ marginTop: 6, fontSize: 10, color: 'var(--text-muted)' }}>
        FraudShield AI v2.0.0
      </div>
    </div>
  )
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const [alertCount, setAlertCount] = useState<number>(0)

  useEffect(() => {
    let mounted = true
    const fetchAlerts = async () => {
      try {
        const s = await getAlertSummary()
        if (mounted) setAlertCount(s.critical_count + s.high_count)
      } catch {
        // ignore
      }
    }
    fetchAlerts()
    const id = setInterval(fetchAlerts, 30_000)
    return () => { mounted = false; clearInterval(id) }
  }, [])

  const currentPage = navItems.find((n) =>
    n.to === '/'
      ? location.pathname === '/'
      : location.pathname.startsWith(n.to)
  )

  return (
    <div className="app-shell">
      {/* ── Sidebar ── */}
      <aside className="sidebar">
        {/* Logo */}
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">
            <Shield size={18} color="#fff" />
          </div>
          <div className="sidebar-logo-text">
            <span className="sidebar-logo-title">FraudShield</span>
            <span className="sidebar-logo-subtitle">AI Platform</span>
          </div>
        </div>

        {/* Nav */}
        <div style={{ padding: '8px 0' }}>
          <div className="sidebar-section-label">Navigation</div>
          <nav className="sidebar-nav">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `nav-link${isActive ? ' active' : ''}`
                }
              >
                <span className="nav-icon">{item.icon}</span>
                <span style={{ flex: 1 }}>{item.label}</span>
                {item.to === '/alerts' && alertCount > 0 && (
                  <span className="nav-badge">{alertCount}</span>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        <div style={{ padding: '16px 10px 0' }}>
          <div className="sidebar-section-label">System</div>
          <nav className="sidebar-nav">
            <NavLink
              to="/settings"
              className={({ isActive }) =>
                `nav-link${isActive ? ' active' : ''}`
              }
            >
              <span className="nav-icon">
                <Settings size={18} />
              </span>
              <span style={{ flex: 1 }}>Settings</span>
            </NavLink>
          </nav>
        </div>

        <BackendStatus />
      </aside>

      {/* ── Main ── */}
      <div className="main-content">
        {/* Top bar */}
        <header className="topbar">
          <div>
            <div className="topbar-title">{currentPage?.label ?? 'FraudShield AI'}</div>
            <div className="topbar-meta">{currentPage?.description ?? 'Real-time fraud detection platform'}</div>
          </div>
          <div className="topbar-right">
            <div className="topbar-chip">
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: '#10b981',
                  display: 'inline-block',
                }}
              />
              Live
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="page-body">{children}</main>
      </div>
    </div>
  )
}
