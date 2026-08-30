import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  X,
  Zap,
  ShieldAlert,
  Activity,
  Brain,
  TrendingUp,
} from 'lucide-react'
import {
  getAlerts,
  getAlertSummary,
  getModelInfo,
  type Alert,
  type AlertListResponse,
  type AlertSummary,
  type ModelInfo,
} from '../lib/api'

/* ─── Helpers ────────────────────────────────────────────────────────────── */

function fmt(amount: number, currency: string) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function fmtPct(val: number) {
  return `${(val * 100).toFixed(1)}%`
}

const SEVERITY_CONFIG = {
  critical: {
    color: '#ef4444',
    bg: 'rgba(239,68,68,0.12)',
    border: 'rgba(239,68,68,0.35)',
    glow: '0 0 16px rgba(239,68,68,0.3)',
    label: 'CRITICAL',
    icon: '🔴',
  },
  high: {
    color: '#f97316',
    bg: 'rgba(249,115,22,0.12)',
    border: 'rgba(249,115,22,0.35)',
    glow: '0 0 12px rgba(249,115,22,0.2)',
    label: 'HIGH',
    icon: '🟠',
  },
  medium: {
    color: '#f59e0b',
    bg: 'rgba(245,158,11,0.10)',
    border: 'rgba(245,158,11,0.3)',
    glow: '',
    label: 'MEDIUM',
    icon: '🟡',
  },
  low: {
    color: '#60a5fa',
    bg: 'rgba(96,165,250,0.08)',
    border: 'rgba(96,165,250,0.2)',
    glow: '',
    label: 'LOW',
    icon: '🔵',
  },
}

/* ─── Severity Badge ─────────────────────────────────────────────────────── */

function SeverityBadge({ severity }: { severity: Alert['severity'] }) {
  const cfg = SEVERITY_CONFIG[severity]
  return (
    <span
      className="alert-severity-badge"
      style={{
        background: cfg.bg,
        border: `1px solid ${cfg.border}`,
        color: cfg.color,
        boxShadow: cfg.glow || undefined,
      }}
    >
      {cfg.icon} {cfg.label}
    </span>
  )
}

/* ─── Prob Bar ───────────────────────────────────────────────────────────── */

function ProbBar({ prob, severity }: { prob: number; severity: Alert['severity'] }) {
  const cfg = SEVERITY_CONFIG[severity]
  return (
    <div className="alert-prob-cell">
      <div className="alert-prob-track">
        <div
          className="alert-prob-fill"
          style={{ width: `${prob * 100}%`, background: cfg.color }}
        />
      </div>
      <span className="alert-prob-value" style={{ color: cfg.color }}>
        {fmtPct(prob)}
      </span>
    </div>
  )
}

/* ─── Skeleton ───────────────────────────────────────────────────────────── */

function SkeletonRows({ count = 15 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <tr key={i} className="skeleton-row">
          {Array.from({ length: 7 }).map((__, j) => (
            <td key={j}>
              <div className="skeleton" style={{ height: 14, width: j === 1 ? 140 : 70 }} />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

/* ─── Detail Panel ───────────────────────────────────────────────────────── */

function AlertDetailPanel({ alert, onClose }: { alert: Alert; onClose: () => void }) {
  const cfg = SEVERITY_CONFIG[alert.severity]

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  return (
    <>
      <div className="detail-overlay" onClick={onClose} />
      <div className="detail-panel" role="dialog" aria-label="Alert detail">
        <div className="detail-header">
          <span className="detail-header-title">Alert Detail</span>
          <button id="alert-detail-close" className="detail-close-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="detail-body">
          {/* Severity hero */}
          <div
            className="alert-detail-hero"
            style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, boxShadow: cfg.glow || undefined }}
          >
            <div style={{ fontSize: 32, marginBottom: 8 }}>{cfg.icon}</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: cfg.color, lineHeight: 1 }}>
              {fmtPct(alert.fraud_prob)} Fraud Probability
            </div>
            <div style={{ marginTop: 8 }}>
              <SeverityBadge severity={alert.severity} />
            </div>
          </div>

          {/* Amount */}
          <div className="detail-amount-hero" style={{ padding: '16px 24px' }}>
            <div className="detail-amount-value" style={{ fontSize: 32 }}>
              {fmt(alert.amount, alert.currency)}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              {alert.merchant_name} · {alert.merchant_category}
            </div>
          </div>

          {/* Ground truth */}
          <div
            style={{
              padding: '10px 16px',
              borderRadius: 10,
              fontSize: 12,
              fontWeight: 600,
              background: alert.is_fraud ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.08)',
              border: `1px solid ${alert.is_fraud ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.2)'}`,
              color: alert.is_fraud ? '#f87171' : '#34d399',
              textAlign: 'center',
            }}
          >
            Ground Truth: {alert.is_fraud ? '⚠ CONFIRMED FRAUD' : '✓ LEGITIMATE'}
          </div>

          {/* Details grid */}
          <div>
            <div className="detail-section-title">Transaction Details</div>
            <div className="detail-grid">
              {[
                ['Account', alert.account_id],
                ['Card', `${alert.card_brand} ···· ${alert.card_last4}`],
                ['Location', `${alert.city}, ${alert.country}`],
                ['Date/Time', fmtDate(alert.timestamp)],
                ['Status', alert.status],
                ['Risk Score', String(alert.risk_score)],
              ].map(([label, value]) => (
                <div key={label} className="detail-field">
                  <div className="detail-field-label">{label}</div>
                  <div className="detail-field-value">{value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Risk gauge */}
          <div className="detail-risk-gauge">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="detail-section-title" style={{ marginBottom: 0 }}>ML Fraud Probability</div>
              <span style={{ fontSize: 20, fontWeight: 800, color: cfg.color }}>
                {fmtPct(alert.fraud_prob)}
              </span>
            </div>
            <div className="detail-risk-bar-track">
              <div
                className="detail-risk-bar-fill"
                style={{ width: `${alert.fraud_prob * 100}%`, background: cfg.color }}
              />
            </div>
            <div className="detail-risk-labels">
              <span>0%</span><span>50%</span><span>100%</span>
            </div>
          </div>

          {/* Alert ID */}
          <div>
            <div className="detail-section-title">Alert ID</div>
            <div className="detail-id">{alert.id}</div>
          </div>
        </div>
      </div>
    </>
  )
}

/* ─── Model Info Panel ───────────────────────────────────────────────────── */

function ModelInfoPanel({ info }: { info: ModelInfo }) {
  return (
    <div className="alert-model-panel glass-card">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
        <Brain size={16} color="var(--violet-400)" />
        <span style={{ fontSize: 13, fontWeight: 700 }}>ML Model: {info.model_type}</span>
        <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>
          Trained {new Date(info.trained_at).toLocaleDateString()}
        </span>
      </div>

      {/* Metrics row */}
      <div className="alert-metric-grid">
        {[
          { label: 'ROC-AUC', value: info.metrics.roc_auc.toFixed(3), color: '#a78bfa' },
          { label: 'Recall', value: fmtPct(info.metrics.recall), color: '#34d399' },
          { label: 'Precision', value: fmtPct(info.metrics.precision), color: '#60a5fa' },
          { label: 'F1 Score', value: info.metrics.f1_score.toFixed(3), color: '#fbbf24' },
        ].map(({ label, value, color }) => (
          <div key={label} className="alert-metric-chip">
            <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
              {label}
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color }}>{value}</div>
          </div>
        ))}
      </div>

      {/* Top features */}
      <div style={{ marginTop: 16 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8, textTransform: 'uppercase' }}>
          Top Feature Importances
        </div>
        {info.top_features.slice(0, 6).map(({ name, importance }) => (
          <div key={name} className="alert-feature-row">
            <span className="alert-feature-name">{name.replace(/_/g, ' ')}</span>
            <div className="alert-feature-bar-track">
              <div
                className="alert-feature-bar-fill"
                style={{ width: `${importance * 100 * 5}%` }}
              />
            </div>
            <span className="alert-feature-pct">{(importance * 100).toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ─── Main Component ─────────────────────────────────────────────────────── */

type SortField = 'fraud_prob' | 'amount' | 'timestamp'

const COLUMNS: { key: SortField | null; label: string }[] = [
  { key: 'timestamp',  label: 'Time' },
  { key: null,         label: 'Merchant' },
  { key: 'amount',     label: 'Amount' },
  { key: null,         label: 'Severity' },
  { key: 'fraud_prob', label: 'Fraud Prob' },
  { key: null,         label: 'Location' },
  { key: null,         label: 'Ground Truth' },
]

export default function Alerts() {
  const [summary, setSummary] = useState<AlertSummary | null>(null)
  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null)
  const [data, setData] = useState<AlertListResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedAlert, setSelectedAlert] = useState<Alert | null>(null)
  const [showModel, setShowModel] = useState(false)

  // Filters
  const [severityFilter, setSeverityFilter] = useState('')
  const [sortBy, setSortBy] = useState<SortField>('fraud_prob')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const PAGE_SIZE = 20

  // Load summary + model info once
  useEffect(() => {
    getAlertSummary().then(setSummary).catch(() => null)
    getModelInfo().then(setModelInfo).catch(() => null)
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await getAlerts({
        page,
        page_size: PAGE_SIZE,
        severity: severityFilter || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
      })
      setData(res)
    } catch {
      setError('Failed to load alerts. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }, [page, severityFilter, sortBy, sortDir])

  useEffect(() => { load() }, [load])

  const handleSort = (field: SortField) => {
    if (field === sortBy) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(field)
      setSortDir('desc')
    }
    setPage(1)
  }

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortBy !== field) return <ArrowUpDown size={11} className="sort-indicator" />
    return sortDir === 'asc'
      ? <ArrowUp size={11} className="sort-indicator" />
      : <ArrowDown size={11} className="sort-indicator" />
  }

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 4 }}>Fraud Alerts</h1>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          ML-powered fraud signals — transactions scored by the Random Forest classifier above the detection threshold.
        </p>
      </div>

      {/* Summary stat chips */}
      {summary && (
        <div className="alert-summary-bar">
          <div className="alert-stat-chip alert-stat-critical">
            <ShieldAlert size={16} />
            <span className="alert-stat-num">{summary.critical_count}</span>
            <span className="alert-stat-lbl">Critical</span>
          </div>
          <div className="alert-stat-chip alert-stat-high">
            <AlertTriangle size={16} />
            <span className="alert-stat-num">{summary.high_count}</span>
            <span className="alert-stat-lbl">High</span>
          </div>
          <div className="alert-stat-chip alert-stat-medium">
            <Zap size={16} />
            <span className="alert-stat-num">{summary.medium_count}</span>
            <span className="alert-stat-lbl">Medium</span>
          </div>
          <div className="alert-stat-chip alert-stat-total">
            <Activity size={16} />
            <span className="alert-stat-num">{summary.total_alerts}</span>
            <span className="alert-stat-lbl">Total Alerts</span>
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Threshold: {fmtPct(summary.fraud_threshold)}
            </span>
            <button
              className="btn-ghost"
              style={{ fontSize: 12, padding: '7px 14px' }}
              onClick={() => setShowModel((v) => !v)}
            >
              <TrendingUp size={13} />
              {showModel ? 'Hide' : 'Show'} Model Info
            </button>
          </div>
        </div>
      )}

      {/* Model info panel */}
      {showModel && modelInfo && (
        <div style={{ marginBottom: 20 }}>
          <ModelInfoPanel info={modelInfo} />
        </div>
      )}

      {/* Toolbar */}
      <div className="tx-toolbar" style={{ marginBottom: 16 }}>
        {/* Severity filter */}
        <select
          id="alert-severity-filter"
          className="tx-select"
          value={severityFilter}
          onChange={(e) => { setSeverityFilter(e.target.value); setPage(1) }}
          style={{ background: 'var(--bg-card)', color: severityFilter ? 'var(--text-primary)' : 'var(--text-muted)' }}
        >
          <option value="">All Severities</option>
          <option value="critical">🔴 Critical</option>
          <option value="high">🟠 High</option>
          <option value="medium">🟡 Medium</option>
        </select>

        {severityFilter && (
          <button
            className="btn-ghost"
            style={{ fontSize: 12, padding: '8px 12px' }}
            onClick={() => { setSeverityFilter(''); setPage(1) }}
          >
            <X size={12} /> Clear
          </button>
        )}

        <button
          id="alerts-refresh-btn"
          className="btn-ghost"
          style={{ fontSize: 12, padding: '8px 12px', marginLeft: 'auto' }}
          onClick={load}
          disabled={loading}
        >
          <RefreshCw size={12} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
          Refresh
        </button>
      </div>

      {/* Table */}
      {error ? (
        <div className="glass-card" style={{ padding: 32, textAlign: 'center' }}>
          <ShieldAlert size={32} color="var(--danger)" style={{ margin: '0 auto 12px' }} />
          <div style={{ fontWeight: 600, marginBottom: 6 }}>Connection Error</div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>{error}</div>
          <button className="btn-primary" onClick={load}>Retry</button>
        </div>
      ) : !summary?.model_ready ? (
        <div className="glass-card" style={{ padding: 48, textAlign: 'center' }}>
          <Brain size={36} color="var(--violet-400)" style={{ margin: '0 auto 16px' }} />
          <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 8 }}>Model Not Trained Yet</div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16, maxWidth: 380, margin: '0 auto 16px' }}>
            Run <code style={{ background: 'rgba(139,92,246,0.1)', padding: '2px 8px', borderRadius: 6 }}>python ml/train.py</code> in the backend directory to train the fraud detection model.
          </div>
        </div>
      ) : (
        <div className="tx-table-wrap">
          <table className="tx-table">
            <thead>
              <tr>
                {COLUMNS.map((col) => (
                  <th
                    key={col.label}
                    className={`${col.key ? 'sortable' : ''} ${col.key === sortBy ? 'sort-active' : ''}`}
                    onClick={() => col.key && handleSort(col.key)}
                  >
                    {col.label}
                    {col.key && <SortIcon field={col.key} />}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <SkeletonRows count={PAGE_SIZE} />
              ) : data?.items.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="tx-empty">
                      <div className="tx-empty-icon">✅</div>
                      <div style={{ fontWeight: 600, marginBottom: 4 }}>No alerts at this threshold</div>
                      <div style={{ fontSize: 12 }}>Try lowering the severity filter</div>
                    </div>
                  </td>
                </tr>
              ) : (
                data?.items.map((alert) => (
                  <tr
                    key={alert.id}
                    className={selectedAlert?.id === alert.id ? 'selected' : ''}
                    onClick={() => setSelectedAlert(alert)}
                    style={{
                      borderLeft: `3px solid ${SEVERITY_CONFIG[alert.severity].color}`,
                    }}
                  >
                    <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{fmtDate(alert.timestamp)}</td>
                    <td>
                      <div className="tx-merchant-cell">
                        <span className="tx-merchant-name">{alert.merchant_name}</span>
                        <span className="tx-merchant-cat">{alert.merchant_category}</span>
                      </div>
                    </td>
                    <td>
                      <span className="tx-amount">{fmt(alert.amount, alert.currency)}</span>
                    </td>
                    <td>
                      <SeverityBadge severity={alert.severity} />
                    </td>
                    <td>
                      <ProbBar prob={alert.fraud_prob} severity={alert.severity} />
                    </td>
                    <td>
                      <span style={{ fontSize: 12 }}>
                        {alert.city}, {alert.country}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`fraud-pill ${alert.is_fraud ? 'fraud' : 'legit'}`}
                      >
                        {alert.is_fraud ? 'FRAUD' : 'LEGIT'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {/* Pagination */}
          {data && (
            <div className="tx-pagination">
              <span className="tx-page-info">
                {loading
                  ? 'Loading…'
                  : `${data.total.toLocaleString()} alerts · showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, data.total)}`}
              </span>
              <div className="tx-page-controls">
                <button
                  id="alerts-prev-page"
                  className="tx-page-btn"
                  onClick={() => setPage((p) => p - 1)}
                  disabled={!data.has_prev || loading}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="tx-page-num">Page {page} of {data.total_pages}</span>
                <button
                  id="alerts-next-page"
                  className="tx-page-btn"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={!data.has_next || loading}
                  aria-label="Next page"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Detail panel */}
      {selectedAlert && (
        <AlertDetailPanel alert={selectedAlert} onClose={() => setSelectedAlert(null)} />
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
