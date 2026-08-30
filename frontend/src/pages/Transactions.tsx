import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  X,
  AlertTriangle,
  RefreshCw,
  Shield,
  Sparkles,
  Loader2,
} from 'lucide-react'
import {
  getTransactions,
  getTransactionSummary,
  predictTransaction,
  type Transaction,
  type TransactionListResponse,
  type TransactionSummary,
  type ShapFeature,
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

function riskColor(score: number) {
  if (score >= 70) return '#ef4444'
  if (score >= 40) return '#f59e0b'
  return '#10b981'
}

function fmtVolume(v: number) {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `$${(v / 1_000).toFixed(0)}K`
  return `$${v.toFixed(0)}`
}

/* ─── Sub-components ─────────────────────────────────────────────────────── */

function StatusBadge({ status }: { status: string }) {
  const dots: Record<string, string> = {
    approved: '#10b981',
    declined: '#ef4444',
    flagged: '#f59e0b',
  }
  return (
    <span className={`status-badge ${status}`}>
      <span style={{ width: 5, height: 5, borderRadius: '50%', background: dots[status], display: 'inline-block' }} />
      {status}
    </span>
  )
}

function RiskBar({ score }: { score: number }) {
  const color = riskColor(score)
  return (
    <div className="risk-cell">
      <div className="risk-bar-track">
        <div className="risk-bar-fill" style={{ width: `${score}%`, background: color }} />
      </div>
      <span className="risk-value" style={{ color }}>{score}</span>
    </div>
  )
}

function SkeletonRows({ count = 12 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <tr key={i} className="skeleton-row">
          {Array.from({ length: 8 }).map((__, j) => (
            <td key={j}>
              <div className="skeleton" style={{ height: 14, width: j === 1 ? 140 : j === 2 ? 80 : 60 }} />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

/* ─── Detail Panel ───────────────────────────────────────────────────────── */

function DetailPanel({ tx, onClose }: { tx: Transaction; onClose: () => void }) {
  const color = riskColor(tx.risk_score)

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const fields: [string, string][] = [
    ['Account', tx.account_id],
    ['Card', `${tx.card_brand} ···· ${tx.card_last4}`],
    ['Currency', tx.currency],
    ['Category', tx.merchant_category],
    ['Location', `${tx.city}, ${tx.country}`],
    ['Date/Time', fmtDate(tx.timestamp)],
  ]

  return (
    <>
      <div className="detail-overlay" onClick={onClose} />
      <div className="detail-panel" role="dialog" aria-label="Transaction detail">
        <div className="detail-header">
          <span className="detail-header-title">Transaction Detail</span>
          <button id="detail-close-btn" className="detail-close-btn" onClick={onClose} aria-label="Close">
            <X size={14} />
          </button>
        </div>

        <div className="detail-body">
          {/* Amount hero */}
          <div className="detail-amount-hero">
            <div className="detail-amount-value">{fmt(tx.amount, tx.currency)}</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <StatusBadge status={tx.status} />
              <span className={`fraud-pill ${tx.is_fraud ? 'fraud' : 'legit'}`}>
                {tx.is_fraud ? '⚠ FRAUD' : 'LEGIT'}
              </span>
            </div>
          </div>

          {/* Merchant */}
          <div>
            <div className="detail-section-title">Merchant</div>
            <div className="detail-field" style={{ gridColumn: 'span 2' }}>
              <div className="detail-field-label">Name</div>
              <div className="detail-field-value" style={{ fontSize: 15 }}>{tx.merchant_name}</div>
            </div>
          </div>

          {/* Fields grid */}
          <div>
            <div className="detail-section-title">Details</div>
            <div className="detail-grid">
              {fields.map(([label, value]) => (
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
              <div className="detail-section-title" style={{ marginBottom: 0 }}>Risk Score</div>
              <span style={{ fontSize: 22, fontWeight: 800, color }}>{tx.risk_score}</span>
            </div>
            <div className="detail-risk-bar-track">
              <div className="detail-risk-bar-fill" style={{ width: `${tx.risk_score}%`, background: color }} />
            </div>
            <div className="detail-risk-labels">
              <span>Low</span><span>Medium</span><span>High</span>
            </div>
          </div>

          {/* ID */}
          <div>
            <div className="detail-section-title">Transaction ID</div>
            <div className="detail-id">{tx.id}</div>
          </div>
        </div>
      </div>
    </>
  )
}

/* ─── SHAP Explain Drawer ────────────────────────────────────────────────── */

function ShapDrawer({ tx, onClose }: { tx: Transaction; onClose: () => void }) {
  const [loading, setLoading] = useState(true)
  const [shap, setShap] = useState<ShapFeature[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  useEffect(() => {
    predictTransaction(tx as any)
      .then(r => {
        setShap(r.shap_breakdown ?? [])
        setLoading(false)
      })
      .catch(() => {
        setError('Could not load SHAP explanation. Is the ML model trained?')
        setLoading(false)
      })
  }, [tx])

  const maxAbs = Math.max(...shap.map(f => Math.abs(f.shap_value)), 0.001)

  return (
    <>
      <div className="detail-overlay" onClick={onClose} />
      <div className="detail-panel" role="dialog" aria-label="SHAP explanation" style={{ width: 420 }}>
        <div className="detail-header">
          <span className="detail-header-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={14} color="#8b5cf6" /> SHAP Explanation
          </span>
          <button className="detail-close-btn" onClick={onClose}><X size={14} /></button>
        </div>
        <div className="detail-body">
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
            Feature contributions for <strong>{tx.merchant_name}</strong> · ${tx.amount.toFixed(2)}
          </div>
          {loading && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 24, justifyContent: 'center' }}>
              <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} color="#3b82f6" />
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Computing SHAP values…</span>
            </div>
          )}
          {error && (
            <div style={{ padding: 16, borderRadius: 10, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', fontSize: 12, color: '#f87171' }}>
              {error}
            </div>
          )}
          {!loading && !error && shap.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>
                <span>← Safe</span>
                <span>Fraud →</span>
              </div>
              {shap.map(f => (
                <div key={f.feature} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                    <span style={{ color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{f.feature}</span>
                    <span style={{ color: f.direction === 'fraud' ? '#f87171' : '#34d399', fontWeight: 700 }}>
                      {f.shap_value > 0 ? '+' : ''}{f.shap_value.toFixed(4)}
                    </span>
                  </div>
                  <div style={{ height: 8, background: 'rgba(255,255,255,0.05)', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{
                      height: '100%', borderRadius: 4,
                      width: `${(Math.abs(f.shap_value) / maxAbs) * 100}%`,
                      background: f.direction === 'fraud'
                        ? 'linear-gradient(90deg, #ef4444, #f87171)'
                        : 'linear-gradient(90deg, #059669, #34d399)',
                      marginLeft: f.direction === 'fraud' ? 'auto' : '0',
                      float: f.direction === 'fraud' ? 'right' : 'left',
                      transition: 'width 0.4s ease',
                    }} />
                  </div>
                </div>
              ))}
              <div style={{ marginTop: 12, padding: '10px 12px', borderRadius: 8, background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)', fontSize: 11, color: 'var(--text-muted)' }}>
                🔴 Red bars push score toward <strong>fraud</strong> · 🟢 Green bars push toward <strong>legitimate</strong>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}

/* ─── Main Component ─────────────────────────────────────────────────────── */

type SortField = 'timestamp' | 'amount' | 'risk_score' | 'merchant_name' | 'country' | 'status'

const COLUMNS: { key: SortField | null; label: string }[] = [
  { key: 'timestamp',     label: 'Time' },
  { key: 'merchant_name', label: 'Merchant' },
  { key: null,            label: 'Amount' },
  { key: 'country',       label: 'Country' },
  { key: 'status',        label: 'Status' },
  { key: 'risk_score',    label: 'Risk Score' },
  { key: null,            label: 'Fraud' },
  { key: null,            label: '' },
]

export default function Transactions() {
  // Summary
  const [summary, setSummary] = useState<TransactionSummary | null>(null)

  // Filters
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [fraudOnly, setFraudOnly] = useState(false)
  const [minAmount, setMinAmount] = useState('')
  const [maxAmount, setMaxAmount] = useState('')

  // Sort
  const [sortBy, setSortBy] = useState<SortField>('timestamp')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  // Pagination
  const [page, setPage] = useState(1)
  const PAGE_SIZE = 20

  // Data
  const [data, setData] = useState<TransactionListResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Detail panel
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null)
  const [shapTx, setShapTx] = useState<Transaction | null>(null)

  // Search debounce
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Load summary once
  useEffect(() => {
    getTransactionSummary().then(setSummary).catch(() => null)
  }, [])

  // Load transactions when any filter/sort/page changes
  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await getTransactions({
        page,
        page_size: PAGE_SIZE,
        search: search || undefined,
        status: statusFilter || undefined,
        is_fraud: fraudOnly ? true : undefined,
        min_amount: minAmount ? Number(minAmount) : undefined,
        max_amount: maxAmount ? Number(maxAmount) : undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
      })
      setData(res)
    } catch {
      setError('Failed to load transactions. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }, [page, search, statusFilter, fraudOnly, minAmount, maxAmount, sortBy, sortDir])

  useEffect(() => { load() }, [load])

  // Debounced search
  const handleSearchChange = (val: string) => {
    setSearchInput(val)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setSearch(val)
      setPage(1)
    }, 350)
  }

  const handleSort = (field: SortField) => {
    if (field === sortBy) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(field)
      setSortDir('desc')
    }
    setPage(1)
  }

  const resetFilters = () => {
    setSearchInput('')
    setSearch('')
    setStatusFilter('')
    setFraudOnly(false)
    setMinAmount('')
    setMaxAmount('')
    setPage(1)
  }

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortBy !== field) return <ArrowUpDown size={11} className="sort-indicator" />
    return sortDir === 'asc'
      ? <ArrowUp size={11} className="sort-indicator" />
      : <ArrowDown size={11} className="sort-indicator" />
  }

  const hasActiveFilters = search || statusFilter || fraudOnly || minAmount || maxAmount

  return (
    <div>
      {/* ── Page header ── */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 4 }}>Transactions</h1>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          Browse, filter, and inspect synthetic transaction data with fraud labels and risk scores.
        </p>
      </div>

      {/* ── Stats bar ── */}
      <div className="tx-stats-bar">
        {summary ? (
          <>
            <div className="tx-stat-chip">
              <span className="tx-stat-label">Total Transactions</span>
              <span className="tx-stat-value">{summary.total_transactions.toLocaleString()}</span>
              <span className="tx-stat-sub">Last 30 days</span>
            </div>
            <div className="tx-stat-chip">
              <span className="tx-stat-label">Fraud Detected</span>
              <span className="tx-stat-value" style={{ color: '#f87171' }}>{summary.fraud_count.toLocaleString()}</span>
              <span className="tx-stat-sub">{summary.fraud_rate}% fraud rate</span>
            </div>
            <div className="tx-stat-chip">
              <span className="tx-stat-label">Total Volume</span>
              <span className="tx-stat-value">{fmtVolume(summary.total_volume)}</span>
              <span className="tx-stat-sub">USD equivalent</span>
            </div>
            <div className="tx-stat-chip">
              <span className="tx-stat-label">Avg Risk Score</span>
              <span className="tx-stat-value" style={{ color: riskColor(summary.avg_risk_score) }}>
                {summary.avg_risk_score}
              </span>
              <span className="tx-stat-sub">Out of 100</span>
            </div>
            <div className="tx-stat-chip">
              <span className="tx-stat-label">Flagged</span>
              <span className="tx-stat-value" style={{ color: '#fbbf24' }}>{summary.flagged_count.toLocaleString()}</span>
              <span className="tx-stat-sub">Pending review</span>
            </div>
            <div className="tx-stat-chip">
              <span className="tx-stat-label">Declined</span>
              <span className="tx-stat-value">{summary.declined_count.toLocaleString()}</span>
              <span className="tx-stat-sub">Blocked</span>
            </div>
          </>
        ) : (
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="tx-stat-chip">
              <div className="skeleton" style={{ height: 11, width: 80, marginBottom: 8 }} />
              <div className="skeleton" style={{ height: 22, width: 60 }} />
            </div>
          ))
        )}
      </div>

      {/* ── Toolbar ── */}
      <div className="tx-toolbar">
        {/* Search */}
        <div className="tx-search-wrap">
          <Search size={14} className="search-icon" />
          <input
            id="tx-search-input"
            className="tx-search-input"
            placeholder="Search merchant, city, account…"
            value={searchInput}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
        </div>

        {/* Status filter */}
        <select
          id="tx-status-filter"
          className="tx-select"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
          style={{ background: 'var(--bg-card)', color: statusFilter ? 'var(--text-primary)' : 'var(--text-muted)' }}
        >
          <option value="">All Status</option>
          <option value="approved">Approved</option>
          <option value="declined">Declined</option>
          <option value="flagged">Flagged</option>
        </select>

        {/* Amount range */}
        <div className="tx-amount-range">
          <input
            id="tx-min-amount"
            className="tx-amount-input"
            placeholder="Min $"
            type="number"
            value={minAmount}
            onChange={(e) => { setMinAmount(e.target.value); setPage(1) }}
          />
          <span className="tx-filter-sep">—</span>
          <input
            id="tx-max-amount"
            className="tx-amount-input"
            placeholder="Max $"
            type="number"
            value={maxAmount}
            onChange={(e) => { setMaxAmount(e.target.value); setPage(1) }}
          />
        </div>

        {/* Fraud toggle */}
        <div
          id="tx-fraud-toggle"
          className={`tx-fraud-toggle ${fraudOnly ? 'active' : ''}`}
          onClick={() => { setFraudOnly((v) => !v); setPage(1) }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setFraudOnly((v) => !v)}
        >
          <AlertTriangle size={13} />
          Fraud Only
        </div>

        {/* Reset */}
        {hasActiveFilters && (
          <button id="tx-reset-filters" className="btn-ghost" style={{ fontSize: 12, padding: '8px 12px' }} onClick={resetFilters}>
            <X size={12} /> Reset
          </button>
        )}

        {/* Refresh */}
        <button
          id="tx-refresh-btn"
          className="btn-ghost"
          style={{ fontSize: 12, padding: '8px 12px', marginLeft: 'auto' }}
          onClick={load}
          disabled={loading}
        >
          <RefreshCw size={12} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
          Refresh
        </button>
      </div>

      {/* ── Table ── */}
      {error ? (
        <div className="glass-card" style={{ padding: 32, textAlign: 'center' }}>
          <Shield size={32} color="var(--danger)" style={{ margin: '0 auto 12px' }} />
          <div style={{ fontWeight: 600, marginBottom: 6 }}>Connection Error</div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>{error}</div>
          <button className="btn-primary" onClick={load}>Retry</button>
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
                      <div className="tx-empty-icon">🔍</div>
                      <div style={{ fontWeight: 600, marginBottom: 4 }}>No transactions found</div>
                      <div style={{ fontSize: 12 }}>Try adjusting your filters</div>
                    </div>
                  </td>
                </tr>
              ) : (
                data?.items.map((tx) => (
                  <tr
                    key={tx.id}
                    className={selectedTx?.id === tx.id ? 'selected' : ''}
                    onClick={() => setSelectedTx(tx)}
                  >
                    <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{fmtDate(tx.timestamp)}</td>
                    <td>
                      <div className="tx-merchant-cell">
                        <span className="tx-merchant-name">{tx.merchant_name}</span>
                        <span className="tx-merchant-cat">{tx.merchant_category}</span>
                      </div>
                    </td>
                    <td>
                      <span className="tx-amount">{fmt(tx.amount, tx.currency)}</span>
                    </td>
                    <td>
                      <span style={{ fontSize: 12 }}>
                        <span style={{ marginRight: 4 }}>
                          {tx.country === 'US' ? '🇺🇸' : tx.country === 'GB' ? '🇬🇧' : tx.country === 'CA' ? '🇨🇦' : tx.country === 'DE' ? '🇩🇪' : tx.country === 'FR' ? '🇫🇷' : tx.country === 'AU' ? '🇦🇺' : '🌍'}
                        </span>
                        {tx.country}
                      </span>
                    </td>
                    <td><StatusBadge status={tx.status} /></td>
                    <td><RiskBar score={tx.risk_score} /></td>
                    <td>
                      <span className={`fraud-pill ${tx.is_fraud ? 'fraud' : 'legit'}`}>
                        {tx.is_fraud ? 'FRAUD' : 'LEGIT'}
                      </span>
                    </td>
                    <td onClick={e => e.stopPropagation()}>
                      <button
                        title="Explain with SHAP"
                        onClick={() => setShapTx(tx)}
                        style={{
                          padding: '4px 8px', borderRadius: 6, border: '1px solid rgba(139,92,246,0.3)',
                          background: 'rgba(139,92,246,0.08)', color: '#a78bfa',
                          fontSize: 11, cursor: 'pointer', fontWeight: 600,
                          display: 'flex', alignItems: 'center', gap: 4,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <Sparkles size={10} /> Explain
                      </button>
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
                {loading ? 'Loading…' : `${data.total.toLocaleString()} results · showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, data.total)}`}
              </span>
              <div className="tx-page-controls">
                <button
                  id="tx-prev-page"
                  className="tx-page-btn"
                  onClick={() => setPage((p) => p - 1)}
                  disabled={!data.has_prev || loading}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="tx-page-num">Page {page} of {data.total_pages}</span>
                <button
                  id="tx-next-page"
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

      {/* ── Detail panel ── */}
      {selectedTx && (
        <DetailPanel tx={selectedTx} onClose={() => setSelectedTx(null)} />
      )}

      {/* ── SHAP drawer ── */}
      {shapTx && (
        <ShapDrawer tx={shapTx} onClose={() => setShapTx(null)} />
      )}

      {/* Spin animation for refresh icon */}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
