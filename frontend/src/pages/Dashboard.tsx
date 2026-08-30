import { useEffect, useState } from 'react'
import {
  Shield,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  Zap,
} from 'lucide-react'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { getHealth, getTransactionSummary, getAlerts, getAnalyticsTrends, type HealthResponse, type TransactionSummary, type Alert, type TrendPoint } from '../lib/api'

interface KpiCardProps {
  label: string
  value: string
  change: string
  positive: boolean
  icon: React.ReactNode
  color: string
  loading?: boolean
}

function KpiCard({ label, value, change, positive, icon, color, loading }: KpiCardProps) {
  return (
    <div className="glass-card animate-glow" style={{ padding: 24 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
            {label}
          </div>
          {loading ? (
            <div className="skeleton" style={{ height: 28, width: 80, marginBottom: 10 }} />
          ) : (
            <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1 }}>
              {value}
            </div>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 10 }}>
            {positive
              ? <ArrowUpRight size={13} color="var(--success)" />
              : <ArrowDownRight size={13} color="var(--danger)" />}
            <span style={{ fontSize: 12, color: positive ? 'var(--success)' : 'var(--danger)', fontWeight: 500 }}>
              {change}
            </span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>vs last week</span>
          </div>
        </div>
        <div style={{
          width: 46, height: 46, borderRadius: 14,
          background: color, display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: `0 0 20px ${color}66`,
        }}>
          {icon}
        </div>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [summary, setSummary] = useState<TransactionSummary | null>(null)
  const [summaryLoading, setSummaryLoading] = useState(true)
  const [recentAlerts, setRecentAlerts] = useState<Alert[]>([])
  const [trendData, setTrendData] = useState<TrendPoint[]>([])

  useEffect(() => {
    getHealth().then(setHealth).catch(() => null)
    getTransactionSummary()
      .then(setSummary)
      .catch(() => null)
      .finally(() => setSummaryLoading(false))
    getAlerts({ page: 1, page_size: 6, sort_by: 'fraud_prob', sort_dir: 'desc' })
      .then((r) => setRecentAlerts(r.items))
      .catch(() => null)
    getAnalyticsTrends(14)
      .then((r) => setTrendData(r.data))
      .catch(() => null)
  }, [])

  const kpis: KpiCardProps[] = [
    {
      label: 'Transactions Today',
      value: summary ? summary.total_transactions.toLocaleString() : '—',
      change: '+12.4%',
      positive: true,
      icon: <Activity size={20} color="#fff" />,
      color: 'rgba(59,130,246,0.7)',
      loading: summaryLoading,
    },
    {
      label: 'Fraud Detected',
      value: summary ? summary.fraud_count.toLocaleString() : '—',
      change: `${summary?.fraud_rate ?? '—'}% rate`,
      positive: false,
      icon: <AlertTriangle size={20} color="#fff" />,
      color: 'rgba(239,68,68,0.7)',
      loading: summaryLoading,
    },
    {
      label: 'Flagged Transactions',
      value: summary ? summary.flagged_count.toLocaleString() : '—',
      change: 'Under review',
      positive: false,
      icon: <CheckCircle size={20} color="#fff" />,
      color: 'rgba(16,185,129,0.7)',
      loading: summaryLoading,
    },
    {
      label: 'Avg Risk Score',
      value: summary ? String(summary.avg_risk_score) : '—',
      change: '+2.1 pts',
      positive: false,
      icon: <Zap size={20} color="#fff" />,
      color: 'rgba(139,92,246,0.7)',
      loading: summaryLoading,
    },
  ]

  return (
    <div>
      {/* Hero greeting */}
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 6 }}>
          Good morning, Analyst 👋
        </h1>
        <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
          Here's what's happening across your fraud detection pipeline right now.
        </p>
      </div>

      {/* Backend health pill */}
      {health && (
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          padding: '8px 16px', borderRadius: 10, marginBottom: 24,
          background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)',
          fontSize: 12, color: '#34d399',
        }}>
          <Shield size={13} />
          Backend API: {health.status.toUpperCase()} · v{health.version} · {health.environment}
        </div>
      )}

      {/* KPI cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16, marginBottom: 32 }}>
        {kpis.map((k) => <KpiCard key={k.label} {...k} />)}
      </div>

      {/* Placeholder charts row */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16, marginBottom: 16 }}>
        <div className="glass-card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <TrendingUp size={16} color="var(--blue-400)" />
            <span style={{ fontSize: 14, fontWeight: 600 }}>Fraud Trend — Last 14 Days</span>
          </div>
          {trendData.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={trendData.map((t) => ({ ...t, dateShort: t.date.slice(5) }))} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="dGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(59,130,246,0.08)" />
                <XAxis dataKey="dateShort" tick={{ fontSize: 10, fill: '#475569' }} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#475569' }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ background: 'rgba(7,15,36,0.97)', border: '1px solid rgba(59,130,246,0.25)', borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: 'var(--text-primary)', fontWeight: 700 }}
                />
                <Area type="monotone" dataKey="fraud" name="Fraud" stroke="#ef4444" fill="url(#dGrad)" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
              Loading trend data…
            </div>
          )}
        </div>

        <div className="glass-card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <AlertTriangle size={16} color="#f59e0b" />
            <span style={{ fontSize: 14, fontWeight: 600 }}>Recent High-Risk Alerts</span>
            {recentAlerts.length > 0 && (
              <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>
                Top by ML score
              </span>
            )}
          </div>
          {recentAlerts.length === 0 ? (
            <div style={{
              height: 180, borderRadius: 10,
              background: 'linear-gradient(135deg, rgba(245,158,11,0.06), rgba(239,68,68,0.04))',
              border: '1px dashed rgba(245,158,11,0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexDirection: 'column', gap: 8,
            }}>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Loading alerts…</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {recentAlerts.map((a) => {
                const sevColors: Record<string, string> = {
                  critical: '#ef4444', high: '#f97316', medium: '#f59e0b', low: '#60a5fa'
                }
                const c = sevColors[a.severity] ?? '#60a5fa'
                return (
                  <div key={a.id} style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '8px 10px', borderRadius: 8,
                    background: `${c}10`, border: `1px solid ${c}30`,
                  }}>
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: c, flexShrink: 0 }} />
                    <span style={{ fontSize: 12, fontWeight: 600, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {a.merchant_name}
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {(a.fraud_prob * 100).toFixed(0)}% fraud
                    </span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: c, textTransform: 'uppercase' }}>
                      {a.severity}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
