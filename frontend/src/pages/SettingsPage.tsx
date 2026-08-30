import { useState, useEffect } from 'react'
import {
  Settings, Cpu, Key, Bell, Shield, User, Save,
  CheckCircle, AlertTriangle, Info, ChevronRight, RotateCcw, Eye, EyeOff,
} from 'lucide-react'
import { getModelInfo, getHealth, type ModelInfo, type HealthResponse } from '../lib/api'

/* ─── Section card ────────────────────────────────────────────────────────── */
function SettingsSection({
  icon, title, description, children,
}: {
  icon: React.ReactNode; title: string; description: string; children: React.ReactNode
}) {
  return (
    <div className="glass-card" style={{ padding: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, paddingBottom: 16, borderBottom: '1px solid rgba(59,130,246,0.1)' }}>
        <div style={{
          width: 38, height: 38, borderRadius: 10,
          background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.2)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>{icon}</div>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{description}</div>
        </div>
      </div>
      {children}
    </div>
  )
}

/* ─── Toggle switch ───────────────────────────────────────────────────────── */
function Toggle({ value, onChange, id }: { value: boolean; onChange: (v: boolean) => void; id: string }) {
  return (
    <button
      id={id}
      onClick={() => onChange(!value)}
      style={{
        width: 42, height: 24, borderRadius: 12, border: 'none', cursor: 'pointer',
        background: value ? 'linear-gradient(135deg, #3b82f6, #8b5cf6)' : 'rgba(71,85,105,0.4)',
        position: 'relative', transition: 'all 0.2s', flexShrink: 0,
        boxShadow: value ? '0 0 10px rgba(59,130,246,0.3)' : 'none',
      }}
    >
      <span style={{
        position: 'absolute', top: 3, left: value ? 20 : 3,
        width: 18, height: 18, borderRadius: '50%', background: '#fff',
        transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
      }} />
    </button>
  )
}

/* ─── Field row ───────────────────────────────────────────────────────────── */
function FieldRow({ label, desc, children }: { label: string; desc?: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid rgba(59,130,246,0.06)' }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{label}</div>
        {desc && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>{desc}</div>}
      </div>
      <div style={{ flexShrink: 0, marginLeft: 20 }}>{children}</div>
    </div>
  )
}

/* ─── Toast notification ──────────────────────────────────────────────────── */
function Toast({ message, visible }: { message: string; visible: boolean }) {
  return (
    <div style={{
      position: 'fixed', bottom: 24, right: 24, zIndex: 300,
      padding: '12px 18px', borderRadius: 10,
      background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.3)',
      display: 'flex', alignItems: 'center', gap: 8,
      color: '#34d399', fontSize: 13, fontWeight: 600,
      transform: visible ? 'translateY(0)' : 'translateY(80px)',
      opacity: visible ? 1 : 0, transition: 'all 0.3s ease',
      pointerEvents: 'none',
    }}>
      <CheckCircle size={15} /> {message}
    </div>
  )
}

/* ─── Main Settings page ──────────────────────────────────────────────────── */
export default function SettingsPage() {
  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null)
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [toast, setToast] = useState(false)
  const [showApiKey, setShowApiKey] = useState(false)

  // Persistent settings (localStorage)
  const load = (key: string, def: any) => {
    try { return JSON.parse(localStorage.getItem(`fs_${key}`) ?? JSON.stringify(def)) } catch { return def }
  }
  const save = (key: string, val: any) => localStorage.setItem(`fs_${key}`, JSON.stringify(val))

  const [fraudThreshold, setFraudThreshold] = useState<number>(() => load('threshold', 0.40))
  const [alertSounds, setAlertSounds] = useState<boolean>(() => load('alert_sounds', false))
  const [autoRefresh, setAutoRefresh] = useState<boolean>(() => load('auto_refresh', true))
  const [refreshInterval, setRefreshInterval] = useState<number>(() => load('refresh_interval', 30))
  const [emailNotifs, setEmailNotifs] = useState<boolean>(() => load('email_notifs', false))
  const [criticalOnly, setCriticalOnly] = useState<boolean>(() => load('critical_only', false))
  const [darkMode] = useState(true) // Always dark — light mode not implemented
  const [apiBase] = useState('http://localhost:8000')

  useEffect(() => {
    getModelInfo().then(setModelInfo).catch(() => null)
    getHealth().then(setHealth).catch(() => null)
  }, [])

  const showToast = (msg = 'Settings saved') => {
    setToast(true)
    setTimeout(() => setToast(false), 2500)
  }

  const saveAll = () => {
    save('threshold', fraudThreshold)
    save('alert_sounds', alertSounds)
    save('auto_refresh', autoRefresh)
    save('refresh_interval', refreshInterval)
    save('email_notifs', emailNotifs)
    save('critical_only', criticalOnly)
    showToast('Settings saved successfully')
  }

  const resetDefaults = () => {
    setFraudThreshold(0.40)
    setAlertSounds(false)
    setAutoRefresh(true)
    setRefreshInterval(30)
    setEmailNotifs(false)
    setCriticalOnly(false)
    showToast('Reset to defaults')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 760 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800 }}>Settings</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            Model thresholds, notifications, API configuration, and system preferences
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            id="settings-reset-btn"
            onClick={resetDefaults}
            style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '9px 16px',
              borderRadius: 8, border: '1px solid rgba(59,130,246,0.2)', background: 'none',
              color: 'var(--text-muted)', cursor: 'pointer', fontSize: 12,
            }}
          >
            <RotateCcw size={13} /> Defaults
          </button>
          <button
            id="settings-save-btn"
            onClick={saveAll}
            style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '9px 18px',
              borderRadius: 8, border: 'none',
              background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
              color: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 600,
            }}
          >
            <Save size={13} /> Save All
          </button>
        </div>
      </div>

      {/* Model configuration */}
      <SettingsSection icon={<Cpu size={16} color="#60a5fa" />} title="Model Configuration" description="Tune ML model thresholds and scoring behaviour">
        <FieldRow
          label="Fraud Probability Threshold"
          desc="Transactions above this probability are surfaced as alerts (default: 0.40)"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <input
              id="settings-threshold-slider"
              type="range" min={0.1} max={0.9} step={0.01}
              value={fraudThreshold}
              onChange={(e) => setFraudThreshold(parseFloat(e.target.value))}
              style={{ width: 120, accentColor: '#3b82f6', cursor: 'pointer' }}
            />
            <span style={{
              fontSize: 13, fontWeight: 700,
              color: fraudThreshold >= 0.6 ? '#10b981' : fraudThreshold <= 0.25 ? '#ef4444' : '#f59e0b',
              minWidth: 36, textAlign: 'right',
            }}>
              {(fraudThreshold * 100).toFixed(0)}%
            </span>
          </div>
        </FieldRow>

        <div style={{ padding: '12px 14px', borderRadius: 8, background: 'rgba(245,158,11,0.05)', border: '1px solid rgba(245,158,11,0.15)', marginTop: 8, fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          <Info size={14} color="#f59e0b" style={{ flexShrink: 0, marginTop: 1 }} />
          <span>
            <strong style={{ color: '#f59e0b' }}>Precision-Recall tradeoff:</strong>{' '}
            Lowering the threshold catches more fraud but increases false positives. Current threshold:{' '}
            <strong style={{ color: '#60a5fa' }}>{(fraudThreshold * 100).toFixed(0)}%</strong> probability.{' '}
            Severity bands: Critical ≥75%, High ≥55%, Medium ≥40%.
          </span>
        </div>

        {modelInfo && (
          <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            {[
              { label: 'Model', value: modelInfo.model_type },
              { label: 'ROC-AUC', value: (modelInfo.metrics.roc_auc * 100).toFixed(1) + '%' },
              { label: 'F1 Score', value: (modelInfo.metrics.f1_score * 100).toFixed(1) + '%' },
              { label: 'Accuracy', value: (modelInfo.metrics.accuracy * 100).toFixed(1) + '%' },
              { label: 'Train Samples', value: modelInfo.train_samples.toLocaleString() },
              { label: 'Features', value: modelInfo.feature_count.toString() },
            ].map(({ label, value }) => (
              <div key={label} style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(59,130,246,0.05)', border: '1px solid rgba(59,130,246,0.1)' }}>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>{label}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{value}</div>
              </div>
            ))}
          </div>
        )}
      </SettingsSection>

      {/* Notifications */}
      <SettingsSection icon={<Bell size={16} color="#f59e0b" />} title="Notifications" description="Configure alert notification preferences">
        <FieldRow label="Alert Sounds" desc="Play an audio tone when a new critical alert arrives">
          <Toggle id="settings-toggle-sounds" value={alertSounds} onChange={setAlertSounds} />
        </FieldRow>
        <FieldRow label="Email Notifications" desc="Send email digests for critical & high severity alerts">
          <Toggle id="settings-toggle-email" value={emailNotifs} onChange={setEmailNotifs} />
        </FieldRow>
        <FieldRow label="Critical Alerts Only" desc="Only notify for critical severity alerts (≥75% fraud prob)">
          <Toggle id="settings-toggle-critical-only" value={criticalOnly} onChange={setCriticalOnly} />
        </FieldRow>
        {emailNotifs && (
          <div style={{ marginTop: 8, padding: '10px 14px', borderRadius: 8, background: 'rgba(245,158,11,0.05)', border: '1px solid rgba(245,158,11,0.15)', fontSize: 12, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={13} /> Email delivery requires SMTP configuration in the backend .env file.
          </div>
        )}
      </SettingsSection>

      {/* Auto-refresh */}
      <SettingsSection icon={<Settings size={16} color="#a78bfa" />} title="Dashboard Preferences" description="Appearance and data refresh settings">
        <FieldRow label="Auto-Refresh Data" desc="Automatically poll the backend API for new transactions and alerts">
          <Toggle id="settings-toggle-autorefresh" value={autoRefresh} onChange={setAutoRefresh} />
        </FieldRow>
        <FieldRow label="Refresh Interval" desc="How often to poll for new data (seconds)">
          <select
            id="settings-refresh-interval"
            value={refreshInterval}
            onChange={(e) => setRefreshInterval(parseInt(e.target.value))}
            disabled={!autoRefresh}
            style={{
              padding: '7px 12px', borderRadius: 8, border: '1px solid rgba(59,130,246,0.2)',
              background: 'rgba(7,15,36,0.8)', color: autoRefresh ? 'var(--text-primary)' : 'var(--text-muted)',
              fontSize: 12, cursor: autoRefresh ? 'pointer' : 'not-allowed',
            }}
          >
            {[10, 15, 30, 60, 120].map((v) => <option key={v} value={v}>{v}s</option>)}
          </select>
        </FieldRow>
        <FieldRow label="Color Theme" desc="UI appearance (light mode not yet available)">
          <div style={{ padding: '5px 12px', borderRadius: 8, background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.2)', color: '#60a5fa', fontSize: 12, fontWeight: 600 }}>
            Dark Mode
          </div>
        </FieldRow>
      </SettingsSection>

      {/* API Config */}
      <SettingsSection icon={<Key size={16} color="#34d399" />} title="API Configuration" description="Backend connection and authentication settings">
        <FieldRow label="Backend URL" desc="FastAPI server endpoint">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ padding: '7px 14px', borderRadius: 8, background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)', fontSize: 12, fontFamily: 'monospace', color: '#60a5fa' }}>
              {apiBase}
            </div>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: health ? '#10b981' : '#ef4444', flexShrink: 0 }} />
          </div>
        </FieldRow>
        <FieldRow label="API Version" desc="Currently running backend version">
          <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
            v{health?.version ?? '—'} · {health?.environment ?? '—'}
          </span>
        </FieldRow>
        <FieldRow label="Auth Token" desc="Bearer token for API authentication (stored in localStorage)">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              id="settings-api-token"
              type={showApiKey ? 'text' : 'password'}
              defaultValue="fs_demo_token_placeholder"
              style={{
                padding: '7px 12px', borderRadius: 8, border: '1px solid rgba(59,130,246,0.2)',
                background: 'rgba(7,15,36,0.8)', color: 'var(--text-primary)', fontSize: 12,
                fontFamily: 'monospace', width: 200, outline: 'none',
              }}
              onChange={(e) => localStorage.setItem('fs_token', e.target.value)}
            />
            <button
              onClick={() => setShowApiKey((v) => !v)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
            >
              {showApiKey ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
        </FieldRow>
      </SettingsSection>

      {/* System info */}
      <SettingsSection icon={<Shield size={16} color="#ef4444" />} title="System Information" description="Platform version, environment, and audit details">
        {[
          { label: 'Platform', value: 'FraudShield AI v1.0.0' },
          { label: 'Backend Status', value: health ? '✅ Online' : '❌ Offline' },
          { label: 'API Status', value: health?.status ?? '—' },
          { label: 'Environment', value: health?.environment ?? '—' },
          { label: 'Frontend Stack', value: 'React 19 + Vite 8 + TypeScript 6' },
          { label: 'Backend Stack', value: 'FastAPI + Python 3.11 + Scikit-learn' },
          { label: 'ML Model', value: modelInfo?.model_type ?? '—' },
          { label: 'Model Trained', value: modelInfo?.trained_at ? new Date(modelInfo.trained_at).toLocaleDateString() : '—' },
        ].map(({ label, value }) => (
          <FieldRow key={label} label={label}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontFamily: label.includes('Stack') ? 'monospace' : 'inherit' }}>{value}</span>
          </FieldRow>
        ))}
      </SettingsSection>

      {/* Save banner */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '14px 20px', borderRadius: 12,
        background: 'rgba(59,130,246,0.05)', border: '1px solid rgba(59,130,246,0.15)',
      }}>
        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          Settings are persisted to <code style={{ fontFamily: 'monospace', color: '#60a5fa', fontSize: 11 }}>localStorage</code> — they survive page reloads.
        </span>
        <button
          id="settings-save-bottom-btn"
          onClick={saveAll}
          style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '9px 18px',
            borderRadius: 8, border: 'none',
            background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
            color: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 600,
          }}
        >
          <Save size={13} /> Save Settings
        </button>
      </div>

      <Toast message="Settings saved successfully ✓" visible={toast} />
    </div>
  )
}
