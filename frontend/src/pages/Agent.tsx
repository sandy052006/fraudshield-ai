import { useState } from 'react'
import {
  Cpu, Play, Loader2, ChevronDown, ChevronUp,
  CheckCircle, Wrench, Zap, FileText, AlertTriangle,
} from 'lucide-react'
import { runAgent, getAgentTools, type AgentResponse, type AgentStep } from '../lib/api'

/* ─── Preset tasks ───────────────────────────────────────────────────────── */
const PRESET_TASKS = [
  { icon: '📊', label: 'Full Fraud Report', task: 'Generate a comprehensive fraud analysis report with top risk categories and countries' },
  { icon: '🔴', label: 'Top Alerts', task: 'Find the top 5 highest-risk fraud alerts and summarize the key patterns' },
  { icon: '🌍', label: 'Country Risk', task: 'Analyze the geographic distribution of fraud and identify highest-risk countries' },
  { icon: '🏪', label: 'Category Analysis', task: 'Break down fraud by merchant category and identify the riskiest categories' },
  { icon: '📋', label: 'Create Case', task: 'Create an investigation case for the current high-risk alert patterns' },
  { icon: '📈', label: 'Platform Overview', task: 'Give me a complete overview of fraud statistics across all dimensions' },
]

/* ─── Step card ──────────────────────────────────────────────────────────── */
function StepCard({ step, index }: { step: AgentStep; index: number }) {
  const [expanded, setExpanded] = useState(false)
  const toolColors: Record<string, string> = {
    get_fraud_summary: '#3b82f6',
    get_top_alerts: '#ef4444',
    get_transactions_by_category: '#f59e0b',
    get_high_risk_countries: '#10b981',
    create_investigation: '#8b5cf6',
    generate_fraud_report: '#06b6d4',
  }
  const color = toolColors[step.tool] ?? '#60a5fa'

  return (
    <div style={{
      border: `1px solid ${color}25`,
      borderRadius: 12, overflow: 'hidden',
      background: `${color}06`,
      transition: 'all 0.2s',
    }}>
      <div
        style={{
          display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', cursor: 'pointer',
        }}
        onClick={() => setExpanded(v => !v)}
      >
        <div style={{
          width: 28, height: 28, borderRadius: 8, background: `${color}20`,
          border: `1px solid ${color}40`, display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 12, fontWeight: 700, color, flexShrink: 0,
        }}>
          {index + 1}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
            🔧 {step.tool.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{step.reason}</div>
        </div>
        <CheckCircle size={14} color="#10b981" />
        {expanded ? <ChevronUp size={13} color="var(--text-muted)" /> : <ChevronDown size={13} color="var(--text-muted)" />}
      </div>

      {expanded && (
        <div style={{
          padding: '0 16px 14px', borderTop: `1px solid ${color}15`,
          background: 'rgba(0,0,0,0.15)',
        }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, marginTop: 10 }}>Tool Output:</div>
          <pre style={{
            fontSize: 10, color: '#94a3b8', background: 'rgba(0,0,0,0.3)',
            borderRadius: 8, padding: 10, overflow: 'auto', maxHeight: 180,
            margin: 0, lineHeight: 1.5,
          }}>
            {JSON.stringify(step.result, null, 2)}
          </pre>
        </div>
      )}
    </div>
  )
}

/* ─── Main ───────────────────────────────────────────────────────────────── */
export default function Agent() {
  const [task, setTask] = useState('')
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<AgentResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  const runTask = async (taskText: string) => {
    if (!taskText.trim() || running) return
    setRunning(true)
    setResult(null)
    setError(null)
    try {
      const res = await runAgent(taskText, 5)
      setResult(res)
    } catch (e: any) {
      setError(e?.response?.data?.detail ?? 'Agent execution failed. Is the backend running?')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <h1 style={{ fontSize: 22, fontWeight: 800 }}>Agentic AI Risk Manager</h1>
          <div style={{
            padding: '4px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600,
            background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.3)',
            color: '#a78bfa', display: 'flex', alignItems: 'center', gap: 5,
          }}>
            <Cpu size={10} /> Autonomous Agent
          </div>
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          Describe a task and the AI agent will autonomously execute multiple tools to complete it.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 20 }}>
        {/* Main panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Task input */}
          <div className="glass-card" style={{ padding: 24 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Zap size={14} color="#8b5cf6" /> Define Agent Task
            </div>
            <textarea
              id="agent-task-input"
              value={task}
              onChange={e => setTask(e.target.value)}
              placeholder="Describe what you want the agent to do... e.g. 'Generate a fraud report and highlight the top 3 risk areas'"
              rows={3}
              style={{
                width: '100%', padding: '12px 14px', borderRadius: 10, fontSize: 13,
                background: 'rgba(15,23,42,0.6)', border: '1px solid rgba(139,92,246,0.2)',
                color: 'var(--text-primary)', outline: 'none', resize: 'vertical',
                lineHeight: 1.6, fontFamily: 'inherit', boxSizing: 'border-box',
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
              <button
                id="agent-run-btn"
                onClick={() => runTask(task)}
                disabled={running || !task.trim()}
                style={{
                  padding: '10px 24px', borderRadius: 10, border: 'none',
                  background: 'linear-gradient(135deg, #8b5cf6, #3b82f6)',
                  color: '#fff', fontSize: 13, fontWeight: 700,
                  cursor: running || !task.trim() ? 'not-allowed' : 'pointer',
                  opacity: running || !task.trim() ? 0.5 : 1,
                  display: 'flex', alignItems: 'center', gap: 8,
                  boxShadow: '0 0 20px rgba(139,92,246,0.3)',
                  transition: 'opacity 0.2s',
                }}
              >
                {running
                  ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                  : <Play size={14} />}
                {running ? 'Agent Running…' : 'Run Agent'}
              </button>
            </div>
          </div>

          {/* Running animation */}
          {running && (
            <div className="glass-card" style={{ padding: 32, textAlign: 'center' }}>
              <div style={{
                width: 52, height: 52, borderRadius: '50%', margin: '0 auto 16px',
                background: 'linear-gradient(135deg, #8b5cf6, #3b82f6)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 0 30px rgba(139,92,246,0.4)',
                animation: 'pulse 1.5s ease-in-out infinite',
              }}>
                <Cpu size={22} color="#fff" />
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>Agent is working…</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Executing tools and gathering data</div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="glass-card" style={{ padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#f87171', marginBottom: 8 }}>
                <AlertTriangle size={15} />
                <span style={{ fontWeight: 700, fontSize: 13 }}>Agent Error</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{error}</div>
            </div>
          )}

          {/* Result */}
          {result && !running && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Summary bar */}
              <div className="glass-card" style={{ padding: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <CheckCircle size={18} color="#10b981" />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700 }}>Agent completed successfully</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {result.steps_taken} tools executed · Mode: {result.mode.replace(/_/g, ' ')}
                    </div>
                  </div>
                </div>
              </div>

              {/* Steps */}
              <div className="glass-card" style={{ padding: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Wrench size={13} color="#8b5cf6" /> Execution Steps ({result.steps_taken})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {result.steps.map((step, i) => (
                    <StepCard key={i} step={step} index={i} />
                  ))}
                </div>
              </div>

              {/* Final answer */}
              <div className="glass-card" style={{ padding: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FileText size={13} color="#3b82f6" /> Agent Summary
                </div>
                <div style={{
                  fontSize: 12, lineHeight: 1.7, color: 'var(--text-secondary)',
                  whiteSpace: 'pre-wrap',
                }}>
                  {result.final_answer}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar — preset tasks */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="glass-card" style={{ padding: 18 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 12 }}>
              ⚡ PRESET TASKS
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {PRESET_TASKS.map(p => (
                <button
                  key={p.label}
                  onClick={() => { setTask(p.task); runTask(p.task) }}
                  disabled={running}
                  style={{
                    padding: '10px 12px', borderRadius: 10, textAlign: 'left',
                    border: '1px solid rgba(139,92,246,0.15)',
                    background: 'rgba(139,92,246,0.04)',
                    color: 'var(--text-secondary)', fontSize: 12,
                    cursor: running ? 'not-allowed' : 'pointer',
                    opacity: running ? 0.5 : 1, transition: 'all 0.15s',
                    fontWeight: 600,
                  }}
                  onMouseEnter={e => { if (!running) (e.currentTarget.style.background = 'rgba(139,92,246,0.1)') }}
                  onMouseLeave={e => { (e.currentTarget.style.background = 'rgba(139,92,246,0.04)') }}
                >
                  {p.icon} {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Available tools */}
          <div className="glass-card" style={{ padding: 18 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 10 }}>
              🔧 AVAILABLE TOOLS
            </div>
            {[
              'get_fraud_summary',
              'get_top_alerts',
              'get_transactions_by_category',
              'get_high_risk_countries',
              'create_investigation',
              'generate_fraud_report',
            ].map(t => (
              <div key={t} style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 4, height: 4, borderRadius: '50%', background: '#8b5cf6', display: 'inline-block', flexShrink: 0 }} />
                {t}
              </div>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse { 0%,100% { box-shadow: 0 0 30px rgba(139,92,246,0.4); } 50% { box-shadow: 0 0 50px rgba(139,92,246,0.7); } }
      `}</style>
    </div>
  )
}
