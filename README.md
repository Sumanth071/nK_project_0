# SafeText AI – Multimodal Explainable Content Moderation Platform

A full-stack AI SaaS platform for multi-label text and image toxicity detection, token- and region-level Explainable AI (XAI), configurable policy governance, human-in-the-loop moderation, and respectful AI content rewriting.

## Architecture & Tech Stack

- **Frontend**: React 18, Vite, JavaScript, Tailwind CSS (Midnight Aurora & Prism Indigo/Cyan theme), Recharts, Lucide Icons, Axios
- **Backend**: Python 3.11, FastAPI, Pydantic v2, Motor (Async MongoDB), JWT + bcrypt RBAC, Pillow
- **AI / ML**:
  - **Detoxify** (`original` / `unbiased` / `multilingual`) for 6-label toxicity detection (`toxicity`, `severe_toxicity`, `obscene`, `threat`, `insult`, `identity_hate`)
  - **Hugging Face ELECTRA** (`google/electra-small-discriminator`) for contextual representation verification
  - **Captum (`LayerIntegratedGradients`) / SHAP / Perturbation Occlusion** for word-level Explainable AI across English, Indic scripts, code-mixed text, and emojis (`Green` safe, `Yellow` concerning, `Red` harmful)
  - **Multimodal Vision AI** (`Google Gemini` or `OpenAI` Vision + Pillow) for image safety detection (NSFW, violence, hate symbols, harassment memes, weapons), OCR text extraction fused with Detoxify + Captum, and localized bounding-box XAI overlays
  - **Generative AI** (`Google Gemini` or `OpenAI` via server-side `.env`) for *"Rewrite Respectfully"*
- **Database**: MongoDB (`users`, `moderation_records`, `toxicity_scores`, `policy_settings`, `moderator_reviews`, `audit_logs`, `model_feedback`)

## Setup Instructions

### 1. Prerequisites
- **Python 3.11** (installed in `backend\.venv`)
- **Node.js 20+** and **npm**
- **MongoDB** (local `mongodb://localhost:27017` or MongoDB Atlas URI)

### 2. Backend Configuration
```powershell
cd backend
copy .env.example .env
# Edit backend/.env with your MONGODB_URI, JWT_SECRET_KEY, and GEMINI_API_KEY or OPENAI_API_KEY
```

Install dependencies (if not already installed in `backend\.venv`):
```powershell
uv venv --python 3.11 backend\.venv
uv pip install --python backend\.venv\Scripts\python.exe -r backend\requirements.txt
```

Start FastAPI server:
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```
- Swagger UI: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/health`

*(Optional)* Seed sample real-AI moderation records into MongoDB:
```powershell
cd backend
.\.venv\Scripts\python.exe seed_samples.py
```

### 3. Frontend Configuration
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### 4. Demo Accounts (seeded when `SEED_DEMO_DATA=true`)
- **Admin**: `admin@safetext.ai` / `Admin@1234`
- **Moderator**: `moderator@safetext.ai` / `Moderator@1234`
- **Regular User**: `user@safetext.ai` / `User@1234`

### 5. Running Tests
```powershell
.\backend\.venv\Scripts\python.exe -m pytest tests -v
```

## Research Paper
- **IEEE-Style PDF Manuscript:** [docs/research_paper.pdf](docs/research_paper.pdf)
- **IEEE-Style Manuscript (Markdown):** [docs/research_paper.md](docs/research_paper.md)
- **IEEE Conference LaTeX Source:** [docs/research_paper.tex](docs/research_paper.tex)
