import { useState, useRef, useEffect } from 'react'
import {
  Bot, Send, Sparkles, Loader2, RotateCcw,
  Copy, CheckCheck, BookOpen, Zap, Shield, Database,
} from 'lucide-react'
import {
  streamCopilotChat, getCopilotStatus,
  getTransactionSummary, getAlertSummary,
  type CopilotMessage, type CopilotStatus,
} from '../lib/api'

/* ─── Markdown-lite renderer ─────────────────────────────────────────────── */
function renderMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code style="background:rgba(59,130,246,0.15);padding:1px 5px;border-radius:4px;font-size:11px">$1</code>')
    .replace(/^### (.+)$/gm, '<div style="font-size:13px;font-weight:700;margin:12px 0 4px;color:var(--text-primary)">$1</div>')
    .replace(/^## (.+)$/gm, '<div style="font-size:14px;font-weight:800;margin:14px 0 6px;color:var(--text-primary)">$1</div>')
    .replace(/^# (.+)$/gm, '<div style="font-size:15px;font-weight:800;margin:16px 0 6px;color:var(--text-primary)">$1</div>')
    .replace(/^\| (.+) \|$/gm, (_, row) => {
      if (row.includes('---')) return ''
      const cells = row.split(' | ').map((c: string) =>
        `<td style="padding:4px 8px;border:1px solid rgba(59,130,246,0.12)">${c}</td>`
      ).join('')
      return `<tr>${cells}</tr>`
    })
    .replace(/(<tr>.*<\/tr>\n?)+/gs, m => `<table style="border-collapse:collapse;width:100%;margin:8px 0;font-size:12px">${m}</table>`)
    .replace(/^- (.+)$/gm, '<div style="display:flex;gap:6px;margin:2px 0"><span style="color:#3b82f6;margin-top:2px">•</span><span>$1</span></div>')
    .replace(/\n\n/g, '<br/><br/>')
    .replace(/\n/g, '<br/>')
}

/* ─── Quick-action prompts ───────────────────────────────────────────────── */
const QUICK_PROMPTS = [
  { icon: '📊', label: 'Fraud rate?', text: 'What is the current fraud rate?' },
  { icon: '🔴', label: 'Critical alerts', text: 'How many critical alerts are there right now?' },
  { icon: '🤖', label: 'Model metrics', text: 'What is the ML model ROC-AUC and precision?' },
  { icon: '🌍', label: 'Top risk country', text: 'Which countries have the highest fraud rates?' },
  { icon: '💡', label: 'SHAP explain', text: 'How does the SHAP explainability feature work?' },
  { icon: '🔒', label: 'AML compliance', text: 'What are the AML compliance requirements?' },
]

/* ─── Message bubble ─────────────────────────────────────────────────────── */
function MessageBubble({ msg, isLast }: { msg: CopilotMessage & { id: string; streaming?: boolean }; isLast: boolean }) {
  const [copied, setCopied] = useState(false)
  const isBot = msg.role === 'assistant'

  const copy = () => {
    navigator.clipboard.writeText(msg.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div style={{
      display: 'flex', gap: 12, padding: '16px 0',
      borderBottom: '1px solid rgba(59,130,246,0.04)',
      flexDirection: isBot ? 'row' : 'row-reverse',
    }}>
      {/* Avatar */}
      <div style={{
        width: 34, height: 34, borderRadius: 10, flexShrink: 0,
        background: isBot
          ? 'linear-gradient(135deg, #3b82f6, #8b5cf6)'
          : 'rgba(16,185,129,0.15)',
        border: isBot ? 'none' : '1px solid rgba(16,185,129,0.3)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: isBot ? '0 0 12px rgba(59,130,246,0.3)' : 'none',
      }}>
        {isBot ? <Bot size={16} color="#fff" /> : <span style={{ fontSize: 13, fontWeight: 700, color: '#34d399' }}>A</span>}
      </div>

      {/* Content */}
      <div style={{ flex: 1, maxWidth: '85%' }}>
        <div style={{
          padding: '12px 16px', borderRadius: isBot ? '4px 14px 14px 14px' : '14px 4px 14px 14px',
          background: isBot ? 'rgba(59,130,246,0.06)' : 'rgba(16,185,129,0.06)',
          border: `1px solid ${isBot ? 'rgba(59,130,246,0.12)' : 'rgba(16,185,129,0.12)'}`,
          fontSize: 13, lineHeight: 1.6, color: 'var(--text-primary)',
        }}>
          {isBot ? (
            <div dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }} />
          ) : (
            <span>{msg.content}</span>
          )}
          {msg.streaming && isLast && (
            <span style={{
              display: 'inline-block', width: 6, height: 14, background: '#3b82f6',
              marginLeft: 2, borderRadius: 2, animation: 'blink 0.8s ease-in-out infinite',
            }} />
          )}
        </div>

        {/* Actions */}
        {isBot && !msg.streaming && (
          <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
            <button
              onClick={copy}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: 'var(--text-muted)', fontSize: 11, display: 'flex', alignItems: 'center', gap: 4,
                padding: '3px 6px', borderRadius: 6,
              }}
            >
              {copied ? <CheckCheck size={11} color="#10b981" /> : <Copy size={11} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

/* ─── Main Component ─────────────────────────────────────────────────────── */

interface ChatEntry extends CopilotMessage {
  id: string
  streaming?: boolean
}

export default function Copilot() {
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: '👋 **Welcome to FraudShield AI Copilot!**\n\nI\'m your intelligent fraud analysis assistant powered by a **RAG knowledge base** with 20 fraud investigation documents.\n\nAsk me about fraud rates, risk scores, ML model performance, SHAP explanations, country risk tiers, AML compliance, or investigation workflows.',
    },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState<CopilotStatus | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    getCopilotStatus().then(setStatus).catch(() => null)
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const getHistory = (): CopilotMessage[] =>
    messages
      .filter(m => m.id !== 'welcome' && !m.streaming)
      .map(m => ({ role: m.role, content: m.content }))

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return
    setInput('')
    setLoading(true)

    const userMsg: ChatEntry = { id: `u-${Date.now()}`, role: 'user', content: text }
    const botId = `b-${Date.now()}`
    const botMsg: ChatEntry = { id: botId, role: 'assistant', content: '', streaming: true }

    setMessages(prev => [...prev, userMsg, botMsg])

    try {
      await streamCopilotChat(text, getHistory(), (partial) => {
        setMessages(prev =>
          prev.map(m => m.id === botId ? { ...m, content: partial, streaming: true } : m)
        )
      })
      setMessages(prev =>
        prev.map(m => m.id === botId ? { ...m, streaming: false } : m)
      )
    } catch {
      setMessages(prev =>
        prev.map(m => m.id === botId ? {
          ...m,
          content: '⚠️ Could not reach the backend. Make sure the server is running on port 8000.',
          streaming: false,
        } : m)
      )
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(input)
    }
  }

  const clearChat = () => {
    setMessages([{
      id: 'welcome',
      role: 'assistant',
      content: '👋 **Chat cleared.** Ask me anything about fraud detection!',
    }])
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 100px)', maxHeight: 900 }}>
      {/* Header */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <h1 style={{ fontSize: 22, fontWeight: 800 }}>AI Copilot</h1>
          {status && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '4px 10px', borderRadius: 20,
              background: status.gemini_available ? 'rgba(139,92,246,0.1)' : 'rgba(59,130,246,0.08)',
              border: `1px solid ${status.gemini_available ? 'rgba(139,92,246,0.3)' : 'rgba(59,130,246,0.2)'}`,
              fontSize: 11, fontWeight: 600,
              color: status.gemini_available ? '#a78bfa' : '#60a5fa',
            }}>
              {status.gemini_available ? <Sparkles size={10} /> : <Zap size={10} />}
              {status.mode}
            </div>
          )}
          {status?.rag_enabled && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 5,
              padding: '4px 10px', borderRadius: 20,
              background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)',
              fontSize: 11, fontWeight: 600, color: '#34d399',
            }}>
              <Database size={10} /> RAG · {status.kb_documents} docs
            </div>
          )}
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          Intelligent fraud analysis assistant with knowledge base retrieval.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: 16, flex: 1, minHeight: 0 }}>
        {/* Chat area */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }}>
          {/* Messages */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '8px 20px' }}>
            {messages.map((msg, i) => (
              <MessageBubble key={msg.id} msg={msg} isLast={i === messages.length - 1} />
            ))}
            <div ref={bottomRef} />
          </div>

          {/* Input area */}
          <div style={{
            padding: '16px 20px', borderTop: '1px solid rgba(59,130,246,0.1)',
            background: 'rgba(7,15,36,0.5)',
          }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
              <textarea
                ref={inputRef}
                id="copilot-input"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Ask about fraud rates, risk scores, SHAP explanations, AML compliance…  (Enter to send)"
                rows={2}
                style={{
                  flex: 1, padding: '10px 14px', borderRadius: 12, fontSize: 13,
                  background: 'rgba(15,23,42,0.6)', border: '1px solid rgba(59,130,246,0.2)',
                  color: 'var(--text-primary)', outline: 'none', resize: 'none',
                  lineHeight: 1.5, fontFamily: 'inherit',
                }}
              />
              <button
                id="copilot-send"
                onClick={() => sendMessage(input)}
                disabled={loading || !input.trim()}
                style={{
                  width: 44, height: 44, borderRadius: 12, border: 'none',
                  background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: loading || !input.trim() ? 'not-allowed' : 'pointer',
                  opacity: loading || !input.trim() ? 0.5 : 1,
                  flexShrink: 0, transition: 'opacity 0.2s',
                  boxShadow: '0 0 15px rgba(59,130,246,0.3)',
                }}
              >
                {loading
                  ? <Loader2 size={16} color="#fff" style={{ animation: 'spin 1s linear infinite' }} />
                  : <Send size={16} color="#fff" />}
              </button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Shift+Enter for newline</span>
              <button
                onClick={clearChat}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--text-muted)', fontSize: 11,
                  display: 'flex', alignItems: 'center', gap: 4,
                }}
              >
                <RotateCcw size={11} /> Clear
              </button>
            </div>
          </div>
        </div>

        {/* Sidebar — quick prompts */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="glass-card" style={{ padding: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
              <BookOpen size={12} /> QUICK PROMPTS
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {QUICK_PROMPTS.map(p => (
                <button
                  key={p.label}
                  onClick={() => sendMessage(p.text)}
                  disabled={loading}
                  style={{
                    padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(59,130,246,0.15)',
                    background: 'rgba(59,130,246,0.04)', color: 'var(--text-secondary)',
                    fontSize: 12, cursor: loading ? 'not-allowed' : 'pointer',
                    textAlign: 'left', transition: 'all 0.15s',
                    display: 'flex', alignItems: 'center', gap: 6,
                  }}
                  onMouseEnter={e => { if (!loading) (e.currentTarget.style.background = 'rgba(59,130,246,0.1)') }}
                  onMouseLeave={e => { (e.currentTarget.style.background = 'rgba(59,130,246,0.04)') }}
                >
                  <span>{p.icon}</span> {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Info card */}
          <div className="glass-card" style={{ padding: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
              <Shield size={11} /> CAPABILITIES
            </div>
            {[
              '20 fraud KB documents',
              'TF-IDF retrieval (RAG)',
              'Multi-turn context',
              'Live platform stats',
              'Gemini ready (add key)',
            ].map(cap => (
              <div key={cap} style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 4, height: 4, borderRadius: '50%', background: '#3b82f6', flexShrink: 0, display: 'inline-block' }} />
                {cap}
              </div>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes blink { 0%,100% { opacity:1 } 50% { opacity:0 } }
      `}</style>
    </div>
  )
}
