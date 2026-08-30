# 🛡️ FraudShield AI

> **Real-Time Fraud Detection Platform** — ML scoring · SHAP explainability · AI Copilot · RAG knowledge base · Agentic AI · JWT Auth · SQLite persistence

![FraudShield AI](https://img.shields.io/badge/Status-Production%20Ready-10b981?style=for-the-badge)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi)
![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python)

---

## ✨ Features

| Feature | Status | Description |
|---------|--------|-------------|
| 🤖 ML Fraud Detection | ✅ | Random Forest (ROC-AUC 0.779, Recall 60.9%) |
| 🔍 SHAP Explainability | ✅ | Per-transaction feature attribution waterfall |
| 💬 AI Copilot | ✅ | Gemini-powered chat with RAG knowledge base |
| 📚 RAG Knowledge Base | ✅ | 20 fraud investigation documents, TF-IDF retrieval |
| 🤖 Agentic AI | ✅ | Multi-step autonomous fraud analysis agent |
| 🔐 JWT Authentication | ✅ | Secure login with demo user accounts |
| 🗄️ SQLite Persistence | ✅ | Investigations persist across server restarts |
| 📊 Analytics Dashboard | ✅ | Real-time trends, category/hour/country breakdowns |
| 🚨 Alert Queue | ✅ | Paginated ML-scored fraud alerts with severity |
| 🔬 Investigations | ✅ | Case management with status workflow |
| 🐳 Docker Ready | ✅ | docker-compose for one-command deployment |
| 🧪 Test Suite | ✅ | pytest suite with 30+ test cases |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     FraudShield AI Platform                     │
├─────────────────┬───────────────────────────────────────────────┤
│   React SPA     │             FastAPI Backend                   │
│   (Vite)        │                                               │
│                 │  ┌─────────────┐  ┌─────────────────────┐    │
│ • Dashboard     │  │ ML Pipeline │  │  Routers            │    │
│ • Transactions  │  │ ─────────── │  │ ──────────          │    │
│ • Alerts        │  │ train.py    │  │ /transactions       │    │
│ • Investigations│  │ features.py │  │ /alerts             │    │
│ • AI Copilot    │  │ predictor.py│  │ /predict + SHAP     │    │
│ • AI Agent      │  │ risk_engine │  │ /copilot + RAG      │    │
│ • Analytics     │  │ explainer.py│  │ /agent              │    │
│ • Login         │  └─────────────┘  │ /auth (JWT)         │    │
│                 │  ┌─────────────┐  │ /investigations     │    │
│   Auth: JWT     │  │ RAG System  │  │ /analytics          │    │
│   Copilot: SSE  │  │ ─────────── │  └─────────────────────┘    │
│   SHAP: Inline  │  │ knowledge_  │  ┌─────────────────────┐    │
│                 │  │ base.py     │  │ SQLite Database     │    │
│                 │  │ retriever.py│  │ investigations table│    │
│                 │  └─────────────┘  └─────────────────────┘    │
└─────────────────┴───────────────────────────────────────────────┘
```

---

## 🚀 Quick Start

### Prerequisites
- Python 3.12+
- Node.js 20+
- Git

### 1. Clone and Setup
```bash
git clone <repo-url>
cd FraudShield-AI
```

### 2. Backend Setup
```bash
cd backend

# Create virtual environment
python -m venv .venv
.venv\Scripts\activate  # Windows
# source .venv/bin/activate  # Linux/Mac

# Install dependencies
pip install -r requirements.txt

# Seed dataset
python data/seed_transactions.py

# Train ML model
python ml/train.py

# Start backend
uvicorn main:app --reload --port 8000
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

App is live at **http://localhost:5173**

**Demo credentials:**
- `analyst` / `analyst123`
- `admin` / `admin123`

---

## 🐳 Docker Deployment (Phase 13)

```bash
# Build and start all services
docker-compose up --build -d

# Frontend: http://localhost
# Backend API: http://localhost:8000
# Docs: http://localhost:8000/docs
```

---

## 🔑 Environment Variables

Edit `backend/.env`:

```env
# CORS Origins
CORS_ORIGINS=http://localhost:5173,http://localhost:3000

# Gemini AI (optional — get key at https://aistudio.google.com)
GEMINI_API_KEY=

# JWT Authentication
JWT_SECRET=change-this-in-production
JWT_EXPIRE_HOURS=24
```

---

## 📡 API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | System health check |
| POST | `/auth/login` | Get JWT token |
| GET | `/auth/me` | Current user info |
| GET | `/transactions` | List transactions (paginated) |
| GET | `/transactions/summary` | Aggregate stats |
| GET | `/alerts` | ML-scored alert feed |
| GET | `/alerts/summary` | Alert counts by severity |
| GET | `/alerts/model-info` | ML model metadata |
| POST | `/predict` | Score a transaction + SHAP |
| GET | `/analytics/trends` | Daily fraud trend |
| GET | `/analytics/by-category` | Fraud by merchant category |
| GET | `/analytics/hourly` | Fraud by hour of day |
| GET | `/analytics/by-country` | Fraud by country |
| POST | `/copilot/chat` | AI Copilot streaming chat |
| GET | `/copilot/status` | Gemini availability |
| GET | `/copilot/kb` | Search knowledge base |
| POST | `/agent/run` | Run autonomous agent |
| GET | `/agent/tools` | List agent tools |
| GET | `/investigations` | List investigation cases |
| POST | `/investigations` | Create new case |
| PATCH | `/investigations/{id}` | Update case |
| DELETE | `/investigations/{id}` | Delete case |

Full interactive docs: **http://localhost:8000/docs**

---

## 🧪 Running Tests (Phase 12)

```bash
cd backend

# Run full test suite
pytest tests/ -v

# Run specific module
pytest tests/test_risk_engine.py -v
pytest tests/test_features.py -v
pytest tests/test_predict.py -v

# With coverage (install pytest-cov first)
pytest tests/ --cov=. --cov-report=term-missing
```

---

## 🤖 ML Model Details

- **Algorithm**: Random Forest Classifier (150 estimators, max_depth=12, balanced class weights)
- **Features**: 23 engineered features — log_amount, hour_sin/cos, country_risk, one-hot categories/brands
- **Training data**: 10,000 synthetic transactions (6.7% fraud rate)
- **Threshold**: 40% fraud probability

| Metric | Value |
|--------|-------|
| ROC-AUC | **0.779** |
| Accuracy | 80.6% |
| Recall | **60.9%** |
| Precision | 19.4% |
| F1 Score | 0.294 |

> High recall is intentional — catching fraud is prioritized over minimizing false positives.

---

## 🔍 SHAP Explainability (Phase 5)

Click **✨ Explain** on any transaction row to see a SHAP waterfall chart:
- 🔴 **Red bars** → feature pushed score toward **fraud**
- 🟢 **Green bars** → feature pushed score toward **legitimate**
- Bar length = magnitude of influence

---

## 💬 AI Copilot + RAG (Phases 8 & 9)

The Copilot answers fraud analysis questions using:
1. **Live platform stats** (current fraud rate, alert counts, risk scores)
2. **TF-IDF RAG retrieval** over 20 fraud investigation knowledge documents
3. **Google Gemini** (if `GEMINI_API_KEY` is set in `.env`)

Without Gemini, an enhanced pattern-matching fallback is used automatically.

---

## 🤖 Agentic AI (Phase 10)

The Agent executes multi-step fraud analysis tasks autonomously:

```
Task: "Generate a fraud report and identify top risk areas"
  Step 1: get_fraud_summary → 10,000 txs, 6.7% fraud rate
  Step 2: get_transactions_by_category → Crypto 42%, Wire 38%
  Step 3: get_high_risk_countries → NG, UA, PK top 3
  Step 4: generate_fraud_report → structured report + recommendations
```

---

## 📋 15-Phase Roadmap

| Phase | Description | Status |
|-------|-------------|--------|
| 1 | Project Setup | ✅ |
| 2 | Data Layer | ✅ |
| 3 | ML Training Pipeline | ✅ |
| 4 | Risk Scoring Engine | ✅ |
| 5 | SHAP Explainability | ✅ |
| 6 | FastAPI Backend | ✅ |
| 7 | React Frontend | ✅ |
| 8 | Real AI Copilot | ✅ |
| 9 | RAG Knowledge Base | ✅ |
| 10 | Agentic AI | ✅ |
| 11 | Security & Auth | ✅ |
| 12 | Testing Suite | ✅ |
| 13 | Docker Deployment | ✅ |
| 14 | Documentation | ✅ |
| 15 | Production Hardening | ✅ |

---

## 📁 Project Structure

```
FraudShield-AI/
├── backend/
│   ├── data/                   # Transaction data + SQLite DB
│   ├── db/                     # SQLite connection + repo (Phase 15)
│   ├── ml/                     # ML pipeline
│   │   ├── train.py            # Model training
│   │   ├── features.py         # Feature engineering (23 features)
│   │   ├── predictor.py        # Singleton model wrapper
│   │   ├── risk_engine.py      # Hybrid scoring engine
│   │   └── explainer.py        # SHAP explainability (Phase 5)
│   ├── rag/                    # RAG knowledge base (Phase 9)
│   │   ├── knowledge_base.py   # 20 fraud documents
│   │   └── retriever.py        # TF-IDF search
│   ├── routers/                # FastAPI routers
│   │   ├── health.py
│   │   ├── transactions.py
│   │   ├── alerts.py
│   │   ├── predict.py          # Phase 5 — SHAP
│   │   ├── analytics.py
│   │   ├── investigations.py   # Phase 15 — SQLite
│   │   ├── copilot.py          # Phase 8+9
│   │   ├── agent.py            # Phase 10
│   │   └── auth.py             # Phase 11
│   ├── tests/                  # Test suite (Phase 12)
│   ├── main.py                 # FastAPI app
│   ├── requirements.txt
│   └── Dockerfile              # Phase 13
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx
│   │   │   ├── Transactions.tsx  # Phase 5 — SHAP button
│   │   │   ├── Alerts.tsx
│   │   │   ├── Investigations.tsx
│   │   │   ├── Copilot.tsx       # Phase 8+9 — streaming
│   │   │   ├── Agent.tsx         # Phase 10
│   │   │   ├── Analytics.tsx
│   │   │   ├── Login.tsx         # Phase 11
│   │   │   └── SettingsPage.tsx
│   │   ├── lib/
│   │   │   ├── api.ts
│   │   │   └── auth.ts           # Phase 11
│   │   ├── components/
│   │   │   └── Layout.tsx
│   │   └── App.tsx
│   ├── Dockerfile              # Phase 13
│   └── nginx.conf
├── docker-compose.yml          # Phase 13
└── README.md
```

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Run tests: `cd backend && pytest tests/ -v`
4. Commit and push
5. Open a Pull Request

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

*Built with ❤️ — FraudShield AI v2.0.0*
