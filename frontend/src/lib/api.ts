import axios from 'axios'
import { saveAuth, clearAuth, getToken } from './auth'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
})

// Request interceptor — attach auth token when available
api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Response interceptor — surface errors consistently
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const message =
      err.response?.data?.detail ?? err.message ?? 'Unknown error'
    console.error('[FraudShield API]', message, err)
    return Promise.reject(err)
  }
)

export default api

/* ─── Health ──────────────────────────────────────────────────────────────── */

export interface HealthResponse {
  status: string
  version: string
  timestamp: string
  environment: string
}

export const getHealth = () =>
  api.get<HealthResponse>('/health').then((r) => r.data)

/* ─── Transactions ────────────────────────────────────────────────────────── */

export interface Transaction {
  id: string
  timestamp: string
  amount: number
  currency: string
  merchant_name: string
  merchant_category: string
  card_last4: string
  card_brand: string
  country: string
  city: string
  status: 'approved' | 'declined' | 'flagged'
  is_fraud: boolean
  risk_score: number
  account_id: string
}

export interface TransactionListResponse {
  items: Transaction[]
  total: number
  page: number
  page_size: number
  total_pages: number
  has_next: boolean
  has_prev: boolean
}

export interface TransactionSummary {
  total_transactions: number
  fraud_count: number
  fraud_rate: number
  total_volume: number
  avg_risk_score: number
  flagged_count: number
  declined_count: number
}

export interface TransactionListParams {
  page?: number
  page_size?: number
  search?: string
  status?: string
  is_fraud?: boolean
  min_amount?: number
  max_amount?: number
  merchant_category?: string
  country?: string
  sort_by?: string
  sort_dir?: 'asc' | 'desc'
}

export const getTransactions = (params: TransactionListParams = {}) => {
  // Strip undefined so axios doesn't send empty query params
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== null)
  )
  return api.get<TransactionListResponse>('/transactions', { params: clean }).then((r) => r.data)
}

export const getTransaction = (id: string) =>
  api.get<Transaction>(`/transactions/${id}`).then((r) => r.data)

export const getTransactionSummary = () =>
  api.get<TransactionSummary>('/transactions/stats/summary').then((r) => r.data)

/* ─── Alerts ──────────────────────────────────────────────────────────────── */

export interface Alert {
  id: string
  transaction_id: string
  timestamp: string
  merchant_name: string
  merchant_category: string
  amount: number
  currency: string
  country: string
  city: string
  account_id: string
  card_brand: string
  card_last4: string
  fraud_prob: number
  risk_score: number
  severity: 'critical' | 'high' | 'medium' | 'low'
  is_fraud: boolean
  status: string
}

export interface AlertListResponse {
  items: Alert[]
  total: number
  page: number
  page_size: number
  total_pages: number
  has_next: boolean
  has_prev: boolean
}

export interface AlertSummary {
  total_alerts: number
  critical_count: number
  high_count: number
  medium_count: number
  model_ready: boolean
  fraud_threshold: number
}

export interface ModelInfo {
  model_type: string
  trained_at: string
  train_samples: number
  test_samples: number
  feature_count: number
  metrics: {
    accuracy: number
    precision: number
    recall: number
    f1_score: number
    roc_auc: number
  }
  top_features: { name: string; importance: number }[]
  fraud_threshold: number
}

export interface AlertListParams {
  page?: number
  page_size?: number
  severity?: string
  threshold?: number
  sort_by?: string
  sort_dir?: 'asc' | 'desc'
}

export const getAlerts = (params: AlertListParams = {}) => {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== null)
  )
  return api.get<AlertListResponse>('/alerts', { params: clean }).then((r) => r.data)
}

export const getAlertSummary = (threshold?: number) =>
  api.get<AlertSummary>('/alerts/summary', { params: threshold !== undefined ? { threshold } : {} })
    .then((r) => r.data)

export const getModelInfo = () =>
  api.get<ModelInfo>('/alerts/model-info').then((r) => r.data)

/* ─── Analytics ───────────────────────────────────────────────────────────── */

export interface TrendPoint {
  date: string
  fraud: number
  legitimate: number
  total: number
  volume: number
  fraud_rate: number
}

export interface CategoryPoint {
  category: string
  total: number
  fraud: number
  fraud_rate: number
  volume: number
}

export interface CountryPoint {
  country: string
  total: number
  fraud: number
  fraud_rate: number
}

export interface HourlyPoint {
  hour: number
  total: number
  fraud: number
}

export interface ModelPerformance {
  available: boolean
  metrics?: {
    accuracy: number
    precision: number
    recall: number
    f1_score: number
    roc_auc: number
  }
  top_features?: { name: string; importance: number }[]
  model_type?: string
  trained_at?: string
  train_samples?: number
  test_samples?: number
}

export const getAnalyticsTrends = (days = 30) =>
  api.get<{ data: TrendPoint[]; days: number }>('/analytics/trends', { params: { days } }).then((r) => r.data)

export const getAnalyticsByCategory = () =>
  api.get<{ data: CategoryPoint[] }>('/analytics/by-category').then((r) => r.data)

export const getAnalyticsByCountry = (top = 15) =>
  api.get<{ data: CountryPoint[] }>('/analytics/by-country', { params: { top } }).then((r) => r.data)

export const getAnalyticsHourly = () =>
  api.get<{ data: HourlyPoint[] }>('/analytics/hourly').then((r) => r.data)

export const getModelPerformance = () =>
  api.get<ModelPerformance>('/analytics/model-performance').then((r) => r.data)

/* ─── Investigations ──────────────────────────────────────────────────────── */

export type CaseStatus = 'open' | 'in_progress' | 'escalated' | 'resolved' | 'closed'
export type CasePriority = 'critical' | 'high' | 'medium' | 'low'

export interface Investigation {
  id: string
  title: string
  transaction_id: string | null
  account_id: string | null
  status: CaseStatus
  priority: CasePriority
  notes: string
  assigned_to: string
  resolution: string | null
  created_at: string
  updated_at: string
}

export interface InvestigationListResponse {
  items: Investigation[]
  total: number
  page: number
  page_size: number
  total_pages: number
  has_next: boolean
  has_prev: boolean
}

export interface CreateInvestigationBody {
  title: string
  transaction_id?: string
  account_id?: string
  priority?: CasePriority
  notes?: string
  assigned_to?: string
}

export interface UpdateInvestigationBody {
  status?: CaseStatus
  priority?: CasePriority
  notes?: string
  assigned_to?: string
  resolution?: string
}

export const getInvestigations = (params: {
  page?: number
  page_size?: number
  status?: string
  priority?: string
  search?: string
} = {}) => {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== null)
  )
  return api.get<InvestigationListResponse>('/investigations', { params: clean }).then((r) => r.data)
}

export const getInvestigation = (id: string) =>
  api.get<Investigation>(`/investigations/${id}`).then((r) => r.data)

export const createInvestigation = (body: CreateInvestigationBody) =>
  api.post<Investigation>('/investigations', body).then((r) => r.data)

export const updateInvestigation = (id: string, body: UpdateInvestigationBody) =>
  api.patch<Investigation>(`/investigations/${id}`, body).then((r) => r.data)

export const deleteInvestigation = (id: string) =>
  api.delete(`/investigations/${id}`)


/* ─── Auth (Phase 11) ─────────────────────────────────────────────────────── */

export interface LoginResponse {
  access_token: string
  token_type: string
  expires_in: number
  user: { username: string; full_name: string; role: string }
}

export const login = async (username: string, password: string): Promise<LoginResponse> => {
  const form = new URLSearchParams()
  form.append('username', username)
  form.append('password', password)
  const res = await api.post<LoginResponse>('/auth/login', form, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  })
  saveAuth(res.data.access_token, res.data.user)
  return res.data
}

export const logout = () => {
  clearAuth()
}

export const getMe = () =>
  api.get('/auth/me').then((r) => r.data)

export const getDemoCredentials = () =>
  api.get('/auth/demo-credentials').then((r) => r.data)


/* ─── Copilot (Phases 8+9) ────────────────────────────────────────────────── */

export interface CopilotMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface CopilotStatus {
  gemini_available: boolean
  mode: string
  rag_enabled: boolean
  kb_documents: number
}

export const getCopilotStatus = () =>
  api.get<CopilotStatus>('/copilot/status').then((r) => r.data)

export const searchKB = (q: string, top_k = 5) =>
  api.get('/copilot/kb', { params: { q, top_k } }).then((r) => r.data)

/**
 * Stream a copilot chat response.
 * Calls onChunk with each text chunk as it arrives.
 * Returns the complete response text.
 */
export async function streamCopilotChat(
  message: string,
  history: CopilotMessage[],
  onChunk: (text: string) => void,
): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/copilot/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    },
    body: JSON.stringify({ message, history }),
  })

  if (!response.ok) throw new Error(`Copilot error: ${response.status}`)

  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let fullText = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    const chunk = decoder.decode(value, { stream: true })
    fullText += chunk
    onChunk(fullText)
  }

  return fullText
}


/* ─── Agent (Phase 10) ────────────────────────────────────────────────────── */

export interface AgentStep {
  tool: string
  params: Record<string, unknown>
  reason: string
  result: unknown
}

export interface AgentResponse {
  task: string
  steps_taken: number
  steps: AgentStep[]
  final_answer: string
  mode: string
}

export const runAgent = (task: string, max_steps = 5) =>
  api.post<AgentResponse>('/agent/run', { task, max_steps }).then((r) => r.data)

export const getAgentTools = () =>
  api.get('/agent/tools').then((r) => r.data)


/* ─── Predict with SHAP (Phase 5) ────────────────────────────────────────── */

export interface ShapFeature {
  feature: string
  shap_value: number
  feature_value: number
  direction: 'fraud' | 'safe'
}

export interface RiskSignal {
  key: string
  label: string
  score: number
  triggered: boolean
  reason: string
  weight: number
}

export interface PredictResponse {
  fraud_prob: number
  risk_score: number
  fraud_flag: boolean
  severity: string
  threshold_used: number
  composite_score?: number
  risk_level?: string
  primary_reason?: string
  shap_breakdown?: ShapFeature[]
  risk_signals?: RiskSignal[]
}

export const predictTransaction = (tx: Record<string, unknown>) =>
  api.post<PredictResponse>('/predict', { ...tx, include_shap: true, include_risk_signals: true })
    .then((r) => r.data)
