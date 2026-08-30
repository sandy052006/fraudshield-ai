import { useEffect, useState, useRef } from 'react'
import {
  FolderOpen, Plus, Search, Filter, AlertTriangle, Clock,
  CheckCircle, User, Tag, ChevronRight, X, Edit3, Trash2,
  Loader2, Shield,
} from 'lucide-react'
import {
  getInvestigations, createInvestigation, updateInvestigation, deleteInvestigation,
  type Investigation, type CaseStatus, type CasePriority, type CreateInvestigationBody,
} from '../lib/api'

/* ─── Constants ───────────────────────────────────────────────────────────── */
const STATUS_META: Record<CaseStatus, { label: string; color: string; bg: string }> = {
  open:        { label: 'Open',        color: '#60a5fa', bg: 'rgba(59,130,246,0.12)' },
  in_progress: { label: 'In Progress', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
  escalated:   { label: 'Escalated',   color: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
  resolved:    { label: 'Resolved',    color: '#10b981', bg: 'rgba(16,185,129,0.12)' },
  closed:      { label: 'Closed',      color: '#475569', bg: 'rgba(71,85,105,0.12)' },
}

const PRIORITY_META: Record<CasePriority, { label: string; color: string }> = {
  critical: { label: 'Critical', color: '#ef4444' },
  high:     { label: 'High',     color: '#f97316' },
  medium:   { label: 'Medium',   color: '#f59e0b' },
  low:      { label: 'Low',      color: '#60a5fa' },
}

const ASSIGNEES = ['Sarah Chen', 'James Okafor', 'Priya Nair', 'Diego Rivera', 'Unassigned']

/* ─── Status badge ────────────────────────────────────────────────────────── */
function StatusBadge({ status }: { status: CaseStatus }) {
  const m = STATUS_META[status] ?? STATUS_META.open
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 6,
      color: m.color, background: m.bg, textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap',
    }}>
      {m.label}
    </span>
  )
}

/* ─── Priority dot ────────────────────────────────────────────────────────── */
function PriorityDot({ priority }: { priority: CasePriority }) {
  const m = PRIORITY_META[priority] ?? PRIORITY_META.medium
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: m.color, fontWeight: 600 }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: m.color, display: 'inline-block', flexShrink: 0 }} />
      {m.label}
    </span>
  )
}

/* ─── New Case Modal ──────────────────────────────────────────────────────── */
interface NewCaseModalProps {
  open: boolean
  onClose: () => void
  onCreated: (c: Investigation) => void
}

function NewCaseModal({ open, onClose, onCreated }: NewCaseModalProps) {
  const [form, setForm] = useState<CreateInvestigationBody>({
    title: '', priority: 'medium', notes: '', assigned_to: 'Unassigned',
  })
  const [saving, setSaving] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) setTimeout(() => titleRef.current?.focus(), 80)
  }, [open])

  if (!open) return null

  const submit = async () => {
    if (!form.title.trim()) return
    setSaving(true)
    try {
      const c = await createInvestigation(form)
      onCreated(c)
      setForm({ title: '', priority: 'medium', notes: '', assigned_to: 'Unassigned' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 200,
      background: 'rgba(4,11,26,0.85)', backdropFilter: 'blur(6px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }} onClick={onClose}>
      <div
        className="glass-card"
        style={{ width: 540, padding: 28, borderRadius: 16, position: 'relative' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 22 }}>
          <Shield size={18} color="#60a5fa" />
          <span style={{ fontSize: 16, fontWeight: 700 }}>Open New Investigation Case</span>
          <button onClick={onClose} style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 6 }}>
              Title *
            </label>
            <input
              id="new-case-title"
              ref={titleRef}
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Suspicious high-value transfer — ACC-1234"
              style={{
                width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid rgba(59,130,246,0.25)',
                background: 'rgba(7,15,36,0.8)', color: 'var(--text-primary)', fontSize: 13, outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 6 }}>Priority</label>
              <select
                id="new-case-priority"
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as CasePriority }))}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid rgba(59,130,246,0.25)', background: 'rgba(7,15,36,0.8)', color: 'var(--text-primary)', fontSize: 12 }}
              >
                {(['critical', 'high', 'medium', 'low'] as CasePriority[]).map((p) => (
                  <option key={p} value={p}>{PRIORITY_META[p].label}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 6 }}>Assigned To</label>
              <select
                id="new-case-assignee"
                value={form.assigned_to}
                onChange={(e) => setForm((f) => ({ ...f, assigned_to: e.target.value }))}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid rgba(59,130,246,0.25)', background: 'rgba(7,15,36,0.8)', color: 'var(--text-primary)', fontSize: 12 }}
              >
                {ASSIGNEES.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 6 }}>Transaction ID</label>
              <input
                id="new-case-txn-id"
                value={form.transaction_id ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, transaction_id: e.target.value || undefined }))}
                placeholder="TXN-…"
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid rgba(59,130,246,0.25)', background: 'rgba(7,15,36,0.8)', color: 'var(--text-primary)', fontSize: 12, outline: 'none' }}
              />
            </div>
          </div>

          <div>
            <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 6 }}>Notes</label>
            <textarea
              id="new-case-notes"
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              rows={3}
              placeholder="Describe the suspicious activity…"
              style={{
                width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid rgba(59,130,246,0.25)',
                background: 'rgba(7,15,36,0.8)', color: 'var(--text-primary)', fontSize: 12,
                resize: 'vertical', outline: 'none', fontFamily: 'inherit',
              }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
          <button onClick={onClose} style={{ padding: '9px 18px', borderRadius: 8, border: '1px solid rgba(59,130,246,0.2)', background: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 13 }}>
            Cancel
          </button>
          <button
            id="new-case-submit-btn"
            onClick={submit}
            disabled={saving || !form.title.trim()}
            style={{
              padding: '9px 20px', borderRadius: 8, border: 'none',
              background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', color: '#fff',
              cursor: saving || !form.title.trim() ? 'not-allowed' : 'pointer', fontWeight: 600, fontSize: 13,
              display: 'flex', alignItems: 'center', gap: 6, opacity: saving || !form.title.trim() ? 0.6 : 1,
            }}
          >
            {saving && <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />}
            Open Case
          </button>
        </div>
      </div>
    </div>
  )
}

/* ─── Case detail panel ───────────────────────────────────────────────────── */
interface CaseDetailProps {
  inv: Investigation
  onUpdate: (id: string, updated: Investigation) => void
  onDelete: (id: string) => void
  onClose: () => void
}

function CaseDetail({ inv, onUpdate, onDelete, onClose }: CaseDetailProps) {
  const [editing, setEditing] = useState(false)
  const [notes, setNotes] = useState(inv.notes)
  const [status, setStatus] = useState<CaseStatus>(inv.status)
  const [resolution, setResolution] = useState(inv.resolution ?? '')
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    try {
      const updated = await updateInvestigation(inv.id, { notes, status, resolution: resolution || undefined })
      onUpdate(inv.id, updated)
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm(`Delete case ${inv.id}? This cannot be undone.`)) return
    await deleteInvestigation(inv.id)
    onDelete(inv.id)
    onClose()
  }

  const fm = STATUS_META[inv.status]

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 200,
      background: 'rgba(4,11,26,0.85)', backdropFilter: 'blur(6px)',
      display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-end',
    }} onClick={onClose}>
      <div
        className="glass-card"
        style={{
          width: 480, height: '100vh', overflow: 'auto',
          borderRadius: '16px 0 0 16px', padding: 28,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 24 }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <StatusBadge status={inv.status} />
              <PriorityDot priority={inv.priority} />
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.4 }}>{inv.title}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
              {inv.id} · Created {new Date(inv.created_at).toLocaleDateString()}
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', flexShrink: 0 }}>
            <X size={18} />
          </button>
        </div>

        {/* Meta fields */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
          {[
            { label: 'Transaction', value: inv.transaction_id ?? '—' },
            { label: 'Account', value: inv.account_id ?? '—' },
            { label: 'Assigned To', value: inv.assigned_to },
            { label: 'Updated', value: new Date(inv.updated_at).toLocaleDateString() },
          ].map(({ label, value }) => (
            <div key={label} style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(59,130,246,0.05)', border: '1px solid rgba(59,130,246,0.1)' }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>{label}</div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>{value}</div>
            </div>
          ))}
        </div>

        {/* Status selector */}
        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 8 }}>Status</label>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(Object.keys(STATUS_META) as CaseStatus[]).map((s) => (
              <button
                key={s}
                onClick={() => setStatus(s)}
                style={{
                  padding: '5px 12px', borderRadius: 6, border: `1px solid ${STATUS_META[s].color}40`,
                  background: status === s ? STATUS_META[s].bg : 'transparent',
                  color: STATUS_META[s].color, fontSize: 11, fontWeight: 600, cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
              >
                {STATUS_META[s].label}
              </button>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 8 }}>Notes</label>
          {editing ? (
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={5}
              style={{
                width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid rgba(59,130,246,0.25)',
                background: 'rgba(7,15,36,0.8)', color: 'var(--text-primary)', fontSize: 12,
                resize: 'vertical', outline: 'none', fontFamily: 'inherit',
              }}
            />
          ) : (
            <div
              onClick={() => setEditing(true)}
              style={{
                padding: '12px 14px', borderRadius: 8, background: 'rgba(59,130,246,0.04)',
                border: '1px solid rgba(59,130,246,0.1)', fontSize: 12,
                color: notes ? 'var(--text-secondary)' : 'var(--text-muted)',
                lineHeight: 1.6, cursor: 'text', minHeight: 80,
              }}
            >
              {notes || 'Click to add notes…'}
            </div>
          )}
        </div>

        {/* Resolution */}
        <div style={{ marginBottom: 24 }}>
          <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 8 }}>Resolution Notes</label>
          <textarea
            value={resolution}
            onChange={(e) => setResolution(e.target.value)}
            rows={3}
            placeholder="Document the resolution or outcome…"
            style={{
              width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid rgba(59,130,246,0.25)',
              background: 'rgba(7,15,36,0.8)', color: 'var(--text-primary)', fontSize: 12,
              resize: 'vertical', outline: 'none', fontFamily: 'inherit',
            }}
          />
        </div>

        {/* Action buttons */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={save}
            disabled={saving}
            style={{
              flex: 1, padding: '10px 0', borderRadius: 8, border: 'none',
              background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
              color: '#fff', fontWeight: 600, fontSize: 13, cursor: saving ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            }}
          >
            {saving && <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />}
            Save Changes
          </button>
          <button
            onClick={handleDelete}
            style={{
              padding: '10px 14px', borderRadius: 8, border: '1px solid rgba(239,68,68,0.3)',
              background: 'rgba(239,68,68,0.08)', color: '#ef4444', cursor: 'pointer',
            }}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}

/* ─── Case row ────────────────────────────────────────────────────────────── */
function CaseRow({ inv, onClick }: { inv: Investigation; onClick: () => void }) {
  return (
    <div
      id={`case-row-${inv.id}`}
      onClick={onClick}
      className="glass-card"
      style={{
        padding: '14px 18px', cursor: 'pointer', transition: 'all 0.15s',
        display: 'flex', alignItems: 'center', gap: 14,
      }}
      onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'rgba(59,130,246,0.35)')}
      onMouseLeave={(e) => (e.currentTarget.style.borderColor = '')}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
          <StatusBadge status={inv.status} />
          <PriorityDot priority={inv.priority} />
          <span style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 'auto', flexShrink: 0 }}>
            {inv.id}
          </span>
        </div>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {inv.title}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 5, fontSize: 11, color: 'var(--text-muted)' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <User size={11} />{inv.assigned_to}
          </span>
          {inv.transaction_id && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Tag size={11} />{inv.transaction_id}
            </span>
          )}
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Clock size={11} />{new Date(inv.created_at).toLocaleDateString()}
          </span>
        </div>
      </div>
      <ChevronRight size={16} color="var(--text-muted)" style={{ flexShrink: 0 }} />
    </div>
  )
}

/* ─── Main page ───────────────────────────────────────────────────────────── */
export default function Investigations() {
  const [cases, setCases] = useState<Investigation[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [selectedCase, setSelectedCase] = useState<Investigation | null>(null)
  const [showNew, setShowNew] = useState(false)

  const fetch = () => {
    setLoading(true)
    getInvestigations({ search, status: statusFilter, priority: priorityFilter, page_size: 50 })
      .then((r) => { setCases(r.items); setTotal(r.total) })
      .catch(() => null)
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetch() }, [search, statusFilter, priorityFilter])

  const handleCreated = (c: Investigation) => {
    setCases((prev) => [c, ...prev])
    setTotal((t) => t + 1)
    setShowNew(false)
    setSelectedCase(c)
  }

  const handleUpdate = (id: string, updated: Investigation) => {
    setCases((prev) => prev.map((c) => c.id === id ? updated : c))
    setSelectedCase(updated)
  }

  const handleDelete = (id: string) => {
    setCases((prev) => prev.filter((c) => c.id !== id))
    setTotal((t) => Math.max(0, t - 1))
  }

  // Summary counts
  const counts = {
    open: cases.filter((c) => c.status === 'open').length,
    in_progress: cases.filter((c) => c.status === 'in_progress').length,
    escalated: cases.filter((c) => c.status === 'escalated').length,
    resolved: cases.filter((c) => c.status === 'resolved').length,
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800 }}>Investigations</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            {total} case{total !== 1 ? 's' : ''} · Track, assign, and resolve fraud investigations
          </p>
        </div>
        <button
          id="new-investigation-btn"
          onClick={() => setShowNew(true)}
          style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '10px 18px', borderRadius: 10, border: 'none',
            background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
            color: '#fff', fontWeight: 600, fontSize: 13, cursor: 'pointer',
            boxShadow: '0 0 20px rgba(59,130,246,0.3)',
          }}
        >
          <Plus size={15} /> New Case
        </button>
      </div>

      {/* Status pills summary */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {([
          { key: '', label: 'All', count: total, color: 'var(--text-secondary)' },
          { key: 'open', label: 'Open', count: counts.open, color: '#60a5fa' },
          { key: 'in_progress', label: 'In Progress', count: counts.in_progress, color: '#f59e0b' },
          { key: 'escalated', label: 'Escalated', count: counts.escalated, color: '#ef4444' },
          { key: 'resolved', label: 'Resolved', count: counts.resolved, color: '#10b981' },
        ] as { key: string; label: string; count: number; color: string }[]).map(({ key, label, count, color }) => (
          <button
            key={key}
            onClick={() => setStatusFilter(key)}
            style={{
              padding: '7px 14px', borderRadius: 8, border: `1px solid ${statusFilter === key ? color + '50' : 'rgba(59,130,246,0.15)'}`,
              background: statusFilter === key ? `${color}12` : 'transparent',
              color: statusFilter === key ? color : 'var(--text-muted)',
              fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.15s',
              display: 'flex', alignItems: 'center', gap: 6,
            }}
          >
            {label}
            <span style={{
              padding: '1px 6px', borderRadius: 10, fontSize: 10,
              background: statusFilter === key ? `${color}25` : 'rgba(59,130,246,0.08)',
              color: statusFilter === key ? color : 'var(--text-muted)',
            }}>{count}</span>
          </button>
        ))}
      </div>

      {/* Search + filter bar */}
      <div style={{ display: 'flex', gap: 10 }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <input
            id="investigations-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title or account…"
            style={{
              width: '100%', paddingLeft: 36, paddingRight: 14, paddingTop: 9, paddingBottom: 9,
              borderRadius: 8, border: '1px solid rgba(59,130,246,0.2)', background: 'rgba(7,15,36,0.6)',
              color: 'var(--text-primary)', fontSize: 13, outline: 'none',
            }}
          />
          {search && (
            <button onClick={() => setSearch('')} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
              <X size={13} />
            </button>
          )}
        </div>

        <select
          id="investigations-priority-filter"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          style={{
            padding: '9px 14px', borderRadius: 8, border: '1px solid rgba(59,130,246,0.2)',
            background: 'rgba(7,15,36,0.6)', color: 'var(--text-secondary)', fontSize: 13,
          }}
        >
          <option value="">All Priorities</option>
          {(['critical', 'high', 'medium', 'low'] as CasePriority[]).map((p) => (
            <option key={p} value={p}>{PRIORITY_META[p].label}</option>
          ))}
        </select>
      </div>

      {/* Case list */}
      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, gap: 10, color: 'var(--text-muted)' }}>
          <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> Loading cases…
        </div>
      ) : cases.length === 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 200, gap: 12, color: 'var(--text-muted)' }}>
          <FolderOpen size={36} color="rgba(59,130,246,0.3)" />
          <div style={{ fontSize: 14 }}>No cases found</div>
          <button onClick={() => setShowNew(true)} style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.25)', borderRadius: 8, padding: '8px 16px', color: '#60a5fa', cursor: 'pointer', fontSize: 12 }}>
            <Plus size={13} style={{ marginRight: 6, verticalAlign: 'middle' }} />Open First Case
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {cases.map((inv) => (
            <CaseRow key={inv.id} inv={inv} onClick={() => setSelectedCase(inv)} />
          ))}
        </div>
      )}

      {/* Modals */}
      <NewCaseModal open={showNew} onClose={() => setShowNew(false)} onCreated={handleCreated} />
      {selectedCase && (
        <CaseDetail
          inv={selectedCase}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          onClose={() => setSelectedCase(null)}
        />
      )}
    </div>
  )
}
