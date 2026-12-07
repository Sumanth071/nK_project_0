# SafeText AI — Team Architecture Guide & Client Demo Playbook

**SafeText AI (Intelligent Explainable Content Moderation Platform)** is a full-stack AI SaaS application for multi-label toxicity detection, word-level Explainable AI (XAI), configurable enterprise policy governance, human-in-the-loop moderation, and respectful AI content rewriting.

---

## 1. Technology Stack

| Layer | Technologies | Purpose |
|---|---|---|
| **Frontend** | React 18, Vite, JavaScript, Tailwind CSS, Recharts, Lucide Icons, Axios | SaaS UI across 14 pages, interactive charts, token highlighting, RBAC routing |
| **Backend** | Python 3.11, FastAPI, Pydantic v2, Uvicorn, JWT (`python-jose`), `bcrypt` | REST APIs, request validation, JWT auth, RBAC, Swagger/OpenAPI docs |
| **AI / ML** | **Detoxify**, **Hugging Face ELECTRA**, **Captum (`LayerIntegratedGradients`)**, **SHAP**, **Perturbation Occlusion**, **Gemini / OpenAI Vision + Rewriter**, **Pillow** | 6-category text & image safety scoring, OCR extraction, bounding-box Visual XAI, word attribution, and respectful rewriting |
| **Database** | MongoDB + Motor (Async Driver) | 7 structured collections for records, scores, policies, reviews, feedback, and audit logs |

---

## 2. Project Folder Structure

```text
Nk_Project/
├── backend/
│   ├── app/
│   │   ├── ai/
│   │   │   ├── toxicity.py         # Detoxify 6-label inference + ELECTRA verification
│   │   │   ├── explainer.py        # Captum LIG, SHAP & perturbation word attribution
│   │   │   ├── image_moderator.py  # Pillow validation + Multimodal Vision XAI + OCR extraction
│   │   │   ├── language.py         # English, Hindi, Telugu & code-mix detection + coverage notes
│   │   │   └── rewriter.py         # Server-side Gemini / OpenAI "Rewrite Respectfully"
│   │   ├── middleware/
│   │   │   └── auth.py             # Password hashing, JWT tokens, RBAC role guards
│   │   ├── models/
│   │   │   └── schemas.py          # Pydantic v2 validation & response schemas
│   │   ├── routes/
│   │   │   ├── auth.py             # Register, login, logout, profile, password change
│   │   │   ├── moderation.py       # Analyze, predict, explain, rewrite, history, dashboard
│   │   │   ├── reviews.py          # Moderator queue, review history, review decisions
│   │   │   ├── policies.py         # Active policy & versioned threshold updates
│   │   │   └── admin.py            # User management, audit logs, platform analytics
│   │   ├── services/
│   │   │   ├── policy_engine.py    # Centralized threshold evaluator (APPROVED/FLAGGED/BLOCKED)
│   │   │   ├── moderation_service.py # End-to-end AI + Policy + MongoDB orchestration
│   │   │   ├── audit.py            # Security & compliance audit event writer
│   │   │   └── seeder.py           # Baseline Admin/Moderator/User accounts + Policy v1
│   │   ├── config.py               # Environment settings (.env)
│   │   ├── database.py             # Async Motor MongoDB client & index setup
│   │   └── main.py                 # FastAPI lifespan, CORS, PyMongo error handling, /health
│   ├── requirements.txt
│   ├── seed_samples.py             # Seeds 5 real Detoxify + Captum sample records
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/             # StatCard, StatusBadge, TokenHighlighter, ToxicityScoreChart, RewriteComparison
│   │   ├── context/                # AuthContext (JWT session & role state)
│   │   ├── layouts/                # DashboardLayout (dark navy sidebar + light SaaS canvas)
│   │   ├── pages/                  # All 14 application pages
│   │   ├── services/api.js         # Axios API client & auth interceptor
│   │   └── App.jsx                 # React Router + RBAC ProtectedRoute guards
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── package.json
├── tests/                          # pytest suite (Policy Engine, API RBAC, Real AI + Captum)
├── start-demo.ps1                  # One-command launcher for local/Atlas demo
├── README.md
└── DEMO.md
```

---

## 3. End-to-End Moderation Workflow

```mermaid
flowchart LR
    A["User Submits Text"] --> B["Preprocess & Language Detection"]
    B --> C["Detoxify 6-Label Scoring + ELECTRA Check"]
    C --> D["Captum / SHAP Token Attribution"]
    D --> E["Centralized Policy Engine (DB Thresholds)"]
    E -->|Low Risk| F["APPROVED"]
    E -->|Medium Risk| G["FLAGGED -> Moderator Queue"]
    E -->|High Risk| H["BLOCKED"]
    G --> I["Respectful AI Rewrite Option"]
    G --> J["Moderator Review + Model Feedback"]
    F & G & H --> K["MongoDB Storage + Admin Analytics"]
```

### How Each Layer Works
1. **Multi-Label Toxicity (`backend/app/ai/toxicity.py`)**: Scores 6 categories (`toxicity`, `severe_toxicity`, `obscene`, `threat`, `insult`, `identity_hate`) using Detoxify and verifies contextual tokenization with Hugging Face ELECTRA.
2. **Explainable AI (`backend/app/ai/explainer.py`)**: Runs **Captum `LayerIntegratedGradients`** on the Transformer embedding layer, merges subwords back into readable words, and tags each token:
   - **Green (`safe`)**: benign or toxicity-reducing attribution
   - **Yellow (`concerning`)**: moderate toxicity contribution
   - **Red (`harmful`)**: strong toxicity driver
   - *Strict Honesty Rule*: If explainability is disabled or fails, the API returns `available: false` with the reason—never fabricated highlights.
3. **Centralized Policy Engine (`backend/app/services/policy_engine.py`)**: All `APPROVED` / `FLAGGED` / `BLOCKED` decisions come from active `policy_settings` in MongoDB (`flag_threshold < block_threshold` per category). Nothing is hardcoded in routes or UI.
4. **Generative AI Rewriting (`backend/app/ai/rewriter.py`)**: Server-side integration for Google Gemini (`GEMINI_API_KEY`) or OpenAI (`OPENAI_API_KEY`). Preserves meaning while removing hostility, showing original vs. rewritten text side by side. Returns an explicit unavailable notice when unconfigured.
5. **Multilingual Awareness (`backend/app/ai/language.py`)**: Detects English, Hindi (Devanagari), Telugu (Telugu script), and Romanized Hinglish/Tenglish code-mixing, and transparently reports whether the loaded model natively supports the script.

---

## 4. Database Design (7 MongoDB Collections)

| Collection | Responsibility |
|---|---|
| `users` | Accounts, bcrypt password hashes, RBAC roles (`user`, `moderator`, `admin`), active status, language |
| `moderation_records` | Submitted text, detected language metadata, decision, status, triggered rules, policy/model versions, rewrites |
| `toxicity_scores` | 6-category probability map, max score, top category, and token-level XAI explanation payload |
| `policy_settings` | Versioned per-category `flag_threshold` and `block_threshold` configurations (`is_active`) |
| `moderator_reviews` | Human decisions, overrides, comments, moderator IDs, timestamps |
| `audit_logs` | Immutable trail of logins, analyses, rewrites, reviews, policy updates, and role changes |
| `model_feedback` | Captures `predicted_decision` vs. `human_decision` agreement for model accuracy tracking & future calibration |

---

## 5. All 14 Pages & Role Access

| # | Page | Route | Access |
|---|---|---|---|
| 1 | Landing Page | `/` | Public |
| 2 | Login Page (with 1-click Demo buttons) | `/login` | Public |
| 3 | Registration Page | `/register` | Public |
| 4 | User Dashboard | `/dashboard` | User, Moderator, Admin |
| 5 | Text Analysis Studio | `/analyze` | User, Moderator, Admin |
| 6 | Analysis Results & XAI Details | `/results/:id` | Owner, Moderator, Admin |
| 7 | Moderation History | `/history` | User, Moderator, Admin |
| 8 | Moderator Workbench (Queue) | `/moderator` | Moderator, Admin |
| 9 | Review Details & Override | `/moderator/review/:id` | Moderator, Admin |
| 10 | Admin Dashboard | `/admin` | Admin |
| 11 | User & Role Management | `/admin/users` | Admin |
| 12 | Policy Configuration | `/admin/policies` | Admin |
| 13 | Platform Analytics & Audit Logs | `/admin/analytics` | Admin |
| 14 | Profile Settings | `/settings` | User, Moderator, Admin |

---

## 6. Key REST API Endpoints (`/api/v1`)

- **Auth**: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/me`, `POST /auth/change-password`
- **Moderation & AI**: `POST /moderation/analyze`, `POST /moderation/analyze-image`, `POST /moderation/predict`, `POST /moderation/explain`, `POST /moderation/records/{record_id}/explain`, `POST /moderation/rewrite`, `GET /moderation/history`, `GET /moderation/dashboard-summary`, `GET /moderation/records/{record_id}`
- **Human Review**: `GET /reviews/queue`, `GET /reviews/{record_id}/history`, `POST /reviews/{record_id}`
- **Policy Engine**: `GET /policies/active`, `GET /policies`, `PUT /policies/active`
- **Admin & Telemetry**: `GET /admin/users`, `PATCH /admin/users/{user_id}`, `GET /admin/audit-logs`, `GET /admin/analytics`
- **System**: `GET /health`, Swagger UI at `GET /docs`

---

## 7. Running the Application

### Quick Start (Windows PowerShell)
```powershell
.\start-demo.ps1
```
Or run backend and frontend separately:

**Terminal 1 — Backend (FastAPI + AI Models):**
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

**Terminal 2 — Frontend (React + Vite):**
```powershell
cd frontend
npm run dev
```

- **App URL**: `http://localhost:5173` (or `http://127.0.0.1:5173`)
- **Swagger API Docs**: `http://127.0.0.1:8000/docs`
- **Health Check**: `http://127.0.0.1:8000/health`

> **Note for "Rewrite Respectfully"**: Set `GEMINI_API_KEY` (or `OPENAI_API_KEY` with `LLM_PROVIDER=openai`) inside `backend/.env` and restart the backend before demoing generative rewriting.

---

## 8. 5-Minute Live Client Demo Script

### Demo Credentials (1-Click Fill on `/login`)
- **Regular User**: `user@safetext.ai` / `User@1234`
- **Moderator**: `moderator@safetext.ai` / `Moderator@1234`
- **Admin**: `admin@safetext.ai` / `Admin@1234`

### Walkthrough Flow
1. **Landing Page (`/`)**: Introduce SafeText AI's architecture and click **Explore Demo Roles**.
2. **User Flow (`user@safetext.ai`)**:
   - View KPI cards and Toxicity Distribution chart on **User Dashboard** (`/dashboard`).
   - Open **Analyze Text** (`/analyze`), click the **Harsh Insult** sample (or type a toxic message), and click **Analyze Content**.
   - On **Analysis Results** (`/results/:id`), show:
     - Policy decision badge (`FLAGGED` or `BLOCKED`) + triggered rules
     - **Green / Yellow / Red** Captum token attribution & Explanation Summary
     - 6-category confidence chart
     - **Rewrite Respectfully** side-by-side panel (requires API key in `backend/.env`; otherwise shows transparent unavailable status)
3. **Moderator Flow (`moderator@safetext.ai`)**:
   - Open **Moderator Queue** (`/moderator`), showing Flagged & Blocked messages.
   - Click **Review** on a flagged item (`/moderator/review/:id`), inspect XAI highlights, add a moderator comment, approve or block the message, and show the updated **Review Audit History**.
4. **Admin Flow (`admin@safetext.ai`)**:
   - Open **Admin Overview** (`/admin`): highlight platform KPIs, AI Agreement Rate (from human reviews), 14-day trend chart, and **AI Service Health** (Detoxify Online, ELECTRA Online).
   - Open **Policy Engine** (`/admin/policies`): adjust a category slider, publish a new policy version, and show the version history table.
   - Open **User Management** (`/admin/users`) and **Analytics & Logs** (`/admin/analytics`) to demonstrate RBAC role controls, language distribution, and audit trails.

---

## 9. Verification Commands for the Team

```powershell
# Run full backend unit + integration + real Detoxify/Captum tests
.\backend\.venv\Scripts\python.exe -m pytest tests -v

# Verify frontend production bundle
npm --prefix frontend run build

# Seed 5 real-AI sample moderation records into configured MongoDB
.\backend\.venv\Scripts\python.exe backend\seed_samples.py
```
