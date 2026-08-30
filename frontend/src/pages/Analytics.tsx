import { useEffect, useState } from 'react'
import {
  BarChart3, TrendingUp, Activity, Cpu, Globe, Clock,
  AlertTriangle, CheckCircle, RefreshCw,
} from 'lucide-react'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend,
} from 'recharts'
import {
  getAnalyticsTrends, getAnalyticsByCategory, getAnalyticsHourly,
  getModelPerformance,
  type TrendPoint, type CategoryPoint, type HourlyPoint, type ModelPerformance,
} from '../lib/api'

/* ─── Colour helpers ──────────────────────────────────────────────────────── */
const SEV_COLORS = ['#ef4444', '#f97316', '#f59e0b', '#60a5fa', '#10b981', '#a78bfa', '#34d399', '#fb923c']
const BLUE = '#3b82f6'
const RED  = '#ef4444'
const GREEN = '#10b981'
const VIOLET = '#8b5cf6'

/* ─── Small section header ────────────────────────────────────────────────── */
function SectionHeader({ icon, title, subtitle }: { icon: React.ReactNode; title: string; subtitle?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
      <div style={{
        width: 36, height: 36, borderRadius: 10,
        background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.25)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}>
        {icon}
      </div>
      <div>
        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</div>
        {subtitle && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{subtitle}</div>}
      </div>
    </div>
  )
}

/* ─── Metric pill ─────────────────────────────────────────────────────────── */
function MetricPill({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', gap: 4,
      padding: '12px 16px', borderRadius: 10,
      background: `${color}12`, border: `1px solid ${color}30`,
      minWidth: 110,
    }}>
      <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</span>
      <span style={{ fontSize: 22, fontWeight: 800, color }}>{value}</span>
    </div>
  )
}

/* ─── Custom tooltip ──────────────────────────────────────────────────────── */
function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: 'rgba(7,15,36,0.97)', border: '1px solid rgba(59,130,246,0.25)',
      borderRadius: 8, padding: '10px 14px', fontSize: 12,
    }}>
      <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>{label}</div>
      {payload.map((p: any) => (
        <div key={p.name} style={{ color: p.color, display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: p.color, display: 'inline-block' }} />
          <span style={{ color: 'var(--text-secondary)' }}>{p.name}:</span>
          <span style={{ fontWeight: 600 }}>{typeof p.value === 'number' && p.value > 999 ? p.value.toLocaleString() : p.value}</span>
        </div>
      ))}
    </div>
  )
}

/* ─── Day range selector ──────────────────────────────────────────────────── */
function DayRangePill({ value, active, onClick }: { value: number; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '5px 12px', borderRadius: 6, border: 'none', cursor: 'pointer',
        fontSize: 12, fontWeight: 600,
        background: active ? 'rgba(59,130,246,0.25)' : 'rgba(59,130,246,0.06)',
        color: active ? '#60a5fa' : 'var(--text-muted)',
        transition: 'all 0.15s',
      }}
    >
      {value}d
    </button>
  )
}

/* ─── Main component ──────────────────────────────────────────────────────── */
export default function Analytics() {
  const [days, setDays] = useState(30)
  const [trends, setTrends] = useState<TrendPoint[]>([])
  const [categories, setCategories] = useState<CategoryPoint[]>([])
  const [hourly, setHourly] = useState<HourlyPoint[]>([])
  const [modelPerf, setModelPerf] = useState<ModelPerformance | null>(null)
  const [loading, setLoading] = useState(true)
  const [lastRefresh, setLastRefresh] = useState(new Date())

  const fetchAll = (d: number) => {
    setLoading(true)
    Promise.all([
      getAnalyticsTrends(d).then((r) => setTrends(r.data)).catch(() => null),
      getAnalyticsByCategory().then((r) => setCategories(r.data)).catch(() => null),
      getAnalyticsHourly().then((r) => setHourly(r.data)).catch(() => null),
      getModelPerformance().then(setModelPerf).catch(() => null),
    ]).finally(() => {
      setLoading(false)
      setLastRefresh(new Date())
    })
  }

  useEffect(() => { fetchAll(days) }, [days])

  const m = modelPerf?.metrics

  // Trend chart: compress date labels
  const trendData = trends.map((t) => ({
    ...t,
    dateShort: t.date.slice(5), // MM-DD
  }))

  // Top 10 categories by fraud count
  const topCats = categories.slice(0, 10)

  // Pie data — category fraud distribution
  const pieData = categories.slice(0, 8).map((c) => ({ name: c.category, value: c.fraud }))

  // Feature importance (top 10)
  const features = (modelPerf?.top_features ?? []).slice(0, 10).map((f) => ({
    name: f.name.replace(/_/g, ' '),
    importance: parseFloat((f.importance * 100).toFixed(2)),
  }))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

      {/* ── Header row ── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800 }}>Analytics</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            Fraud trends, model performance, and category breakdowns
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {loading ? 'Loading…' : `Updated ${lastRefresh.toLocaleTimeString()}`}
          </span>
          <button
            id="analytics-refresh-btn"
            onClick={() => fetchAll(days)}
            style={{
              background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.25)',
              borderRadius: 8, padding: '6px 10px', color: '#60a5fa', cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 6, fontSize: 12,
            }}
          >
            <RefreshCw size={13} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
            Refresh
          </button>
        </div>
      </div>

      {/* ── Model KPI pills ── */}
      {m && (
        <div className="glass-card" style={{ padding: 20 }}>
          <SectionHeader icon={<Cpu size={16} color={VIOLET} />} title="Model Performance" subtitle={`${modelPerf?.model_type} · trained on ${(modelPerf?.train_samples ?? 0).toLocaleString()} samples`} />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <MetricPill label="ROC-AUC"  value={(m.roc_auc * 100).toFixed(1) + '%'} color={BLUE} />
            <MetricPill label="Accuracy"  value={(m.accuracy * 100).toFixed(1) + '%'} color={GREEN} />
            <MetricPill label="Precision" value={(m.precision * 100).toFixed(1) + '%'} color={VIOLET} />
            <MetricPill label="Recall"    value={(m.recall * 100).toFixed(1) + '%'} color='#f59e0b' />
            <MetricPill label="F1 Score"  value={(m.f1_score * 100).toFixed(1) + '%'} color='#34d399' />
            <MetricPill label="Train Set" value={(modelPerf?.train_samples ?? 0).toLocaleString()} color='#60a5fa' />
            <MetricPill label="Test Set"  value={(modelPerf?.test_samples ?? 0).toLocaleString()} color='#a78bfa' />
          </div>
        </div>
      )}

      {/* ── Fraud trend + hourly ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
        {/* Trend area chart */}
        <div className="glass-card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <SectionHeader icon={<TrendingUp size={16} color={BLUE} />} title="Fraud Trend" subtitle="Daily fraud vs. legitimate transactions" />
            <div style={{ display: 'flex', gap: 6 }}>
              {[7, 14, 30, 60, 90].map((d) => (
                <DayRangePill key={d} value={d} active={days === d} onClick={() => setDays(d)} />
              ))}
            </div>
          </div>
          {trendData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={trendData} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="gFraud" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={RED} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={RED} stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gLegit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={GREEN} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={GREEN} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(59,130,246,0.08)" />
                <XAxis dataKey="dateShort" tick={{ fontSize: 10, fill: '#475569' }} tickLine={false} interval={Math.ceil(trendData.length / 8)} />
                <YAxis tick={{ fontSize: 10, fill: '#475569' }} tickLine={false} axisLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="fraud" name="Fraud" stroke={RED} fill="url(#gFraud)" strokeWidth={2} dot={false} />
                <Area type="monotone" dataKey="legitimate" name="Legitimate" stroke={GREEN} fill="url(#gLegit)" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              {loading ? 'Loading chart data…' : 'No trend data available'}
            </div>
          )}
        </div>

        {/* Hourly heatmap-style bar */}
        <div className="glass-card" style={{ padding: 24 }}>
          <SectionHeader icon={<Clock size={16} color='#f59e0b' />} title="Fraud by Hour" subtitle="UTC — transactions per hour of day" />
          {hourly.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={hourly} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(59,130,246,0.08)" vertical={false} />
                <XAxis dataKey="hour" tick={{ fontSize: 9, fill: '#475569' }} tickLine={false} />
                <YAxis tick={{ fontSize: 9, fill: '#475569' }} tickLine={false} axisLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="fraud" name="Fraud" radius={[3, 3, 0, 0]}>
                  {hourly.map((h, i) => (
                    <Cell key={i} fill={h.hour >= 0 && h.hour < 5 ? RED : h.hour >= 22 ? '#f97316' : '#3b82f640'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              {loading ? 'Loading…' : 'No data'}
            </div>
          )}
          <div style={{ display: 'flex', gap: 12, marginTop: 10, fontSize: 10, color: 'var(--text-muted)' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: RED, display: 'inline-block' }} />00–04 high-risk</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#f97316', display: 'inline-block' }} />22–23</span>
          </div>
        </div>
      </div>

      {/* ── Category breakdown + pie ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 16 }}>
        {/* Bar chart by category */}
        <div className="glass-card" style={{ padding: 24 }}>
          <SectionHeader icon={<BarChart3 size={16} color={VIOLET} />} title="Fraud by Merchant Category" subtitle="Top 10 categories by fraud count" />
          {topCats.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={topCats} layout="vertical" margin={{ top: 4, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(59,130,246,0.08)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: '#475569' }} tickLine={false} axisLine={false} />
                <YAxis
                  dataKey="category" type="category"
                  tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false}
                  width={110}
                />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="fraud" name="Fraud Count" radius={[0, 4, 4, 0]}>
                  {topCats.map((_, i) => (
                    <Cell key={i} fill={SEV_COLORS[i % SEV_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: 280, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              {loading ? 'Loading…' : 'No data'}
            </div>
          )}
        </div>

        {/* Pie chart fraud distribution */}
        <div className="glass-card" style={{ padding: 24 }}>
          <SectionHeader icon={<AlertTriangle size={16} color='#f59e0b' />} title="Fraud Distribution" subtitle="Share of fraud by category" />
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%" cy="50%"
                  innerRadius={55} outerRadius={95}
                  paddingAngle={3}
                  dataKey="value"
                  nameKey="name"
                >
                  {pieData.map((_, i) => (
                    <Cell key={i} fill={SEV_COLORS[i % SEV_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
                <Legend
                  iconType="circle" iconSize={8}
                  formatter={(v) => <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{v}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: 280, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              {loading ? 'Loading…' : 'No data'}
            </div>
          )}
        </div>
      </div>

      {/* ── Feature importance ── */}
      {features.length > 0 && (
        <div className="glass-card" style={{ padding: 24 }}>
          <SectionHeader
            icon={<CheckCircle size={16} color={GREEN} />}
            title="Feature Importance"
            subtitle="Top model features ranked by Random Forest importance score"
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {features.map((f, i) => (
              <div key={f.name} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{
                  fontSize: 11, color: 'var(--text-muted)', fontWeight: 600,
                  width: 16, textAlign: 'right', flexShrink: 0,
                }}>{i + 1}</span>
                <span style={{
                  fontSize: 12, color: 'var(--text-secondary)',
                  width: 200, flexShrink: 0, textTransform: 'capitalize',
                }}>{f.name}</span>
                <div style={{ flex: 1, height: 8, borderRadius: 4, background: 'rgba(59,130,246,0.08)', overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', borderRadius: 4,
                    width: `${(f.importance / features[0].importance) * 100}%`,
                    background: `linear-gradient(90deg, ${SEV_COLORS[i % SEV_COLORS.length]}, ${SEV_COLORS[i % SEV_COLORS.length]}aa)`,
                    transition: 'width 0.6s ease',
                  }} />
                </div>
                <span style={{
                  fontSize: 11, fontWeight: 700, width: 44, textAlign: 'right', flexShrink: 0,
                  color: SEV_COLORS[i % SEV_COLORS.length],
                }}>{f.importance.toFixed(1)}%</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Category table ── */}
      <div className="glass-card" style={{ padding: 24 }}>
        <SectionHeader icon={<Globe size={16} color={BLUE} />} title="Category Detail Table" subtitle="Complete breakdown with fraud rate and volume" />
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(59,130,246,0.12)' }}>
                {['Category', 'Total Txns', 'Fraud Count', 'Fraud Rate', 'Volume'].map((h) => (
                  <th key={h} style={{ padding: '8px 12px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {categories.map((c, i) => (
                <tr key={c.category} style={{ borderBottom: '1px solid rgba(59,130,246,0.06)' }}>
                  <td style={{ padding: '9px 12px', fontWeight: 600, color: 'var(--text-primary)' }}>{c.category}</td>
                  <td style={{ padding: '9px 12px', color: 'var(--text-secondary)' }}>{c.total.toLocaleString()}</td>
                  <td style={{ padding: '9px 12px', color: c.fraud > 0 ? RED : 'var(--text-muted)' }}>{c.fraud.toLocaleString()}</td>
                  <td style={{ padding: '9px 12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 50, height: 5, borderRadius: 3, background: 'rgba(59,130,246,0.1)', overflow: 'hidden' }}>
                        <div style={{ height: '100%', borderRadius: 3, width: `${Math.min(100, c.fraud_rate * 3)}%`, background: c.fraud_rate > 20 ? RED : c.fraud_rate > 10 ? '#f97316' : GREEN }} />
                      </div>
                      <span style={{ color: c.fraud_rate > 20 ? RED : c.fraud_rate > 10 ? '#f97316' : GREEN, fontWeight: 600 }}>{c.fraud_rate.toFixed(1)}%</span>
                    </div>
                  </td>
                  <td style={{ padding: '9px 12px', color: 'var(--text-secondary)' }}>${c.volume.toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  )
}
