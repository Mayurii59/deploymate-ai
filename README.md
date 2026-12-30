# DeployMate AI

**Paste your GitHub repo. DeployMate AI prepares it for deployment, explains errors, and helps you ship safely.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-0ea5e9?style=flat-square)](https://deploymate-ai.vercel.app)
[![Backend Health](https://img.shields.io/badge/API_Health-Render-10b981?style=flat-square)](https://deploymate-ai-api.onrender.com/api/health)
[![CI Status](https://img.shields.io/badge/CI-4%2F4_Passing-10b981?style=flat-square)](https://github.com/Mayurii59/deploymate-ai/actions/runs/52708724337)
[![GitHub Repo](https://img.shields.io/badge/GitHub-Mayurii59%2Fdeploymate--ai-1f2937?style=flat-square&logo=github)](https://github.com/Mayurii59/deploymate-ai)

- **Live Demo:** https://deploymate-ai.vercel.app
- **GitHub Repository:** https://github.com/Mayurii59/deploymate-ai
- **Backend Health:** https://deploymate-ai-api.onrender.com/api/health

An agentic DevOps assistant built for students, freshers, freelancers, and small teams who can build an app but get stuck writing Dockerfiles, configuring CI/CD pipelines, managing environment variables, or reading failed deployment logs.

> **Production Mode Note:** The live app currently runs honestly in **demo/template mode** (`aiMode: "demo"` — deterministic templates, YAML/secret checks, and 12 evidence-based troubleshooting rules). Optional Google Gemini enrichment (`GEMINI_API_KEY`) is implemented with automatic fallback, and **live Gemini calls remain unverified** because no API key is configured in production. The backend runs on Render's free tier, so the first request after inactivity may experience a brief cold start (~30–60s).

---

## Screenshots

*(Captured from the app using disposable demo data — no real accounts, credentials, or personal information.)*

### Landing Page
![DeployMate AI landing page showing tagline, workflow preview card, and demo mode badge](docs/screenshots/landing-page.png)

### Dashboard & Built-In Demo Analysis
![DeployMate AI dashboard showing honest metrics that exclude demo runs and the sample MERN analysis](docs/screenshots/dashboard-demo-analysis.png)

### Generated Files, Agent Timeline & Human Approval Gate
![Analysis result page showing Waiting for Approval timeline, locked ZIP button before approval, and 6 generated DevOps files](docs/screenshots/generated-files-approval.png)

### Deterministic Validation Report
![Validation report showing 9 passed checks, 0 warnings, and 0 failures with plain-English explanations](docs/screenshots/validation-report.png)

### Troubleshooting Agent (With Secret Redaction)
![Troubleshooting diagnosis showing MongoDB authentication classification, redacted secret notice, evidence lines, fix steps, and verification command](docs/screenshots/troubleshooting-diagnosis.png)

---

## Problem & Solution

**Problem:** After building a React, Node.js, MERN, or FastAPI project, developers frequently struggle with containerization, mismatched ports, missing npm scripts in CI, leaked `.env` secrets, and cryptic build logs.

**Solution:** Submit a public GitHub repository URL. DeployMate AI executes a transparent, multi-step **planner-executor workflow** that inspects the repo, generates stack-accurate starter DevOps files, validates them deterministically, explains everything in plain English, and **pauses for human approval** before unlocking ZIP export. A separate Troubleshooting Agent diagnoses pasted build/deployment error logs with automatic secret redaction.

---

## Main Features

- **Public GitHub Analysis:** Inspects public `github.com` repos via the REST API, detects stack, port, build/start commands, and environment-variable **names only** (never values). Stops honestly on library packages (such as `expressjs/express`) or unsupported stacks instead of guessing.
- **Live Agent Timeline:** Shows real-time `pending`, `running`, `completed`, `failed`, and `skipped` states across every step. Polling stops automatically on final/paused statuses.
- **Deterministic DevOps Generation:** Creates `Dockerfile`, `.dockerignore`, `docker-compose.yml` (for MERN), `client/Dockerfile` (for MERN), `.env.example` (names only), and `.github/workflows/ci-cd.yml` without inventing missing `npm` scripts.
- **Validation & Safety Gate:** Checks Dockerfile instructions, port alignment, `.dockerignore` hygiene, `.env.example` placeholders, hardcoded secrets, real YAML parsing (`yaml`), and Compose consistency. **Approval is blocked in both the API and UI while any check has status `fail`** (warnings-only may still be approved).
- **Inline Editing & Revalidation:** Edit any generated file, save to re-run validation immediately, and re-approve before ZIP export. Editing after approval automatically locks ZIP download again.
- **ZIP Export:** Streams an archive via `archiver` preserving exact relative paths including `.github/workflows/ci-cd.yml`.
- **Evidence-Based Troubleshooting Agent:** Redacts likely secrets first, truncates oversized logs safely, matches 12 deterministic error categories (plus an honest `unknown` fallback), and optionally adds a secondary Gemini note when configured.
- **Built-in Demo Analysis:** One-click sample MERN fixture (`demo://sample-mern-task-tracker`) routed through the exact same generation/validation/approval/ZIP pipeline. Clearly badged **Demo** and excluded from `Successful Analyses` & `Files Generated` dashboard metrics.
- **History & Safe Deletion:** Search analyses by repo name, filter by status, reopen saved troubleshooting diagnoses, and delete records with a confirmation dialog (deleting an analysis safely unlinks linked troubleshooting reports to `analysisId: null`).
- **Profile & Honest Settings:** Update display name, view boolean AI engine status (`Demo / template mode` vs `Gemini configured`), supported stacks, and public-repo scope. No API key field or fake controls.

---

## How the Agentic Workflow Works

```mermaid
flowchart LR
  U[User submits public GitHub URL] --> P[PlannerAgent<br/>Creates ordered step list]
  P --> R[RepositoryAnalysisAgent<br/>GitHub REST API + repoParser]
  R -->|Unsupported / Failed| S[Mark remaining steps Skipped<br/>Stop safely]
  R -->|Supported stack| G[DevOpsGenerationAgent<br/>Deterministic templates]
  G --> V[ValidationAgent<br/>Ports, YAML, .env, secrets]
  V --> E[ExplanationAgent<br/>Plain-English guide + optional Gemini]
  E --> H[Human Approval Gate<br/>Edit & revalidate / Blocked on fail]
  H -->|Approved| Z[ZIP Export<br/>Preserves .github/workflows/ci-cd.yml]

  L[Pasted error log] --> T[TroubleshootingAgent<br/>Redact secrets -> Truncate -> 12 rules + optional Gemini]
```

### Generative AI vs Agentic AI vs DevOps in DeployMate AI

| Discipline | Role in This Project |
| :--- | :--- |
| **Generative AI** | Optional Google Gemini REST provider (`aiProvider.js`) that enriches plain-English explanations and adds a secondary troubleshooting tip when `GEMINI_API_KEY` is configured — always falling back cleanly to deterministic templates. |
| **Agentic AI** | Modular planner-executor agents (`PlannerAgent`, `RepositoryAnalysisAgent`, `DevOpsGenerationAgent`, `ValidationAgent`, `ExplanationAgent`, `TroubleshootingAgent`) returning structured JSON, updating persisted workflow state, using tools (GitHub API, parser, YAML validator, redactor), and pausing at a human approval gate. Structured to be wrapped in LangGraph later. |
| **DevOps** | Automated generation of Dockerfiles, `.dockerignore`, Docker Compose, and GitHub Actions CI/CD pipelines — plus DeployMate AI's own pinned multi-stage Dockerfiles, unprivileged Nginx reverse proxy, Compose health checks, and CI workflow (`.github/workflows/ci.yml`). |

---

## Production Architecture

| Layer | Provider / Tool | Details |
| :--- | :--- | :--- |
| **Frontend** | Vercel (Production) | React + Vite + Tailwind CSS SPA served from `client/` with `client/vercel.json` rewrite for client-side routes |
| **Backend API** | Render Web Service (`deploymate-ai-api`) | Node.js + Express (`server/`), health check `/api/health`, `trust proxy` enabled for rate limiters, free-tier cold start possible after idle |
| **Database** | MongoDB Atlas (M0 Free) | Cluster `DeployMateCluster`, database `deploymate_ai` via Mongoose |
| **CI** | GitHub Actions (`.github/workflows/ci.yml`) | Runs on push & PR: `server-ci`, `client-ci`, `docker-verify`, and `secret-scan` |
| **AI Mode** | Demo / Template Engine | `aiMode: "demo"` in production (optional `GEMINI_API_KEY` supported server-side; live Gemini not yet verified) |

---

## Supported Stacks & Honest MVP Limitations

**Supported Stacks:**
- React + Vite
- Node.js / Express
- MERN (client + server monorepos)
- Python / FastAPI

**MVP Limitations (Out of Scope):**
- Public `github.com` repositories only (no private-repo OAuth)
- No Kubernetes manifests or Helm charts
- No automatic production cloud deployment or automatic pull-request creation
- No billing, payments, or admin panel
- No password-change endpoint yet (planned as future work)
- Live Google Gemini API calls remain unverified without a configured `GEMINI_API_KEY`

---

## Repository Structure

```text
DeployMate AI/
├── .github/workflows/ci.yml       # Server/client lint, tests, build, Docker/Compose & secret scan
├── docs/
│   ├── portfolio.md               # Resume bullets, LinkedIn blurb, HR mention & 60s pitch
│   └── screenshots/               # Real desktop screenshots captured with disposable demo data
├── .dockerignore                  # Root Docker build exclusions
├── .env.example                   # Compose env-variable names & safe placeholders
├── docker-compose.yml             # mongo (7.0) + server (node:22-alpine) + client (nginx-unprivileged)
├── client/                        # React + Vite + Tailwind CSS + Vitest
│   ├── Dockerfile                 # Multi-stage build -> unprivileged nginx on :8080
│   ├── nginx.conf                 # SPA fallback, /api/ proxy, caching, security headers
│   ├── vercel.json                # SPA rewrite for Vercel React Router refreshes
│   └── src/
└── server/                        # Node.js + Express + MongoDB/Mongoose + Vitest
    ├── Dockerfile                 # Production deps only, non-root node user, /api/health check
    ├── src/
    │   ├── agents/                # Planner + specialized executor agents + orchestrator
    │   ├── services/              # GitHub API, parser, templates, validator, AI, redactor, ZIP
    │   ├── controllers/           # Auth, analyses, troubleshoot, health
    │   ├── models/                # User, Analysis, TroubleshootingReport
    │   └── middleware/            # JWT auth, rate limiters, ObjectId check, error handler
    └── tests/
```

---

## Local Development Setup (Without Docker)

**Prerequisites:** Node.js 22+ and MongoDB running locally (or a MongoDB Atlas URI).

```bash
# 1. Create local env files (never commit .env)
cp server/.env.example server/.env
cp client/.env.example client/.env
```

> **macOS note:** Port `5000` is often used by AirPlay Receiver. If you see `EADDRINUSE :::5000`, set `PORT=5001` in `server/.env` and `VITE_API_URL=http://localhost:5001/api` in `client/.env`.

```bash
# 2. Install dependencies
npm --prefix server install
npm --prefix client install

# 3. Terminal 1 — Start backend API
cd server && npm run dev

# 4. Terminal 2 — Start frontend UI (http://localhost:5173)
cd client && npm run dev
```

---

## Docker Compose Setup

**Prerequisites:** Docker Desktop / Docker CLI with Compose v2+.

```bash
# 1. Optional: copy .env.example to .env and customize JWT_SECRET / optional keys
cp .env.example .env

# 2. Build and start MongoDB, backend, and unprivileged nginx frontend
docker compose up --build
```

Open **`http://localhost:8080`** in your browser.
- Frontend serves via unprivileged Nginx on port `8080` and proxies `/api/` to the `server` container internally (no hardcoded developer hostnames).
- Health check: `http://localhost:8080/api/health`
- MongoDB (`mongo:7.0`) persists in a named volume (`mongo_data`) and binds to **`127.0.0.1:27017` only** for optional local debugging — not publicly exposed.

Stop cleanly (keeping your data volume):
```bash
docker compose down
```

---

## Environment Variables (Names Only)

| Variable | Location | Required | Purpose |
| :--- | :--- | :--- | :--- |
| `PORT` | `server/.env` | No | Backend port (defaults to `5000`; Render injects automatically) |
| `NODE_ENV` | `server/.env` | No | `development` or `production` |
| `MONGODB_URI` | `server/.env` / Render | Yes | MongoDB connection string (local or Atlas URI; enforced in production) |
| `JWT_SECRET` | `server/.env` / Render | Yes (prod) | Long random string used to sign JWT tokens |
| `JWT_EXPIRES_IN` | `server/.env` | No | Token lifetime (default `7d`) |
| `CLIENT_URL` | `server/.env` / Render | Yes | Exact allowed frontend origin for CORS (trailing slashes trimmed) |
| `GEMINI_API_KEY` | `server/.env` / Render | No | Optional Gemini API key; leave blank for demo/template mode |
| `GEMINI_MODEL` | `server/.env` | No | Gemini model name (default `gemini-2.5-flash`) |
| `GITHUB_TOKEN` | `server/.env` / Render | No | Optional GitHub token to raise public API rate limits |
| `VITE_API_URL` | `client/.env` / Vercel | No | API base URL (`/api` for Docker/proxy; `https://<api>/api` for Vercel) |

> **Never commit `.env` or paste real keys/passwords in chat or code.**

---

## Testing & Verification Evidence

Latest verified pre-deploy run on commit `74b9e2f` (GitHub Actions [Run #52708724337](https://github.com/Mayurii59/deploymate-ai/actions/runs/52708724337) — `4/4` jobs green):
- **Server Lint (`eslint src tests`):** `0` errors, `0` warnings
- **Client Lint (`eslint src`):** `0` errors, `0` warnings
- **Server Tests (`vitest run`):** `14` test files, **`70/70` passed**
- **Client Tests (`vitest run`):** `3` test files, **`6/6` passed**
- **Frontend Build (`vite build`):** succeeded

```bash
npm --prefix server run lint
npm --prefix client run lint
npm --prefix server test
npm --prefix client test
npm --prefix client run build
docker compose config
```

---

## Security Notes

- **Environment-variable names only:** Secret values from repositories are never read or stored; `.env` files are skipped by `githubService.js` and ignored by Git and Docker.
- **Automatic log redaction:** `logRedactor.js` strips API keys, bearer/GitHub tokens, DB URIs with credentials, private key blocks, password assignments, JWTs, and long token-like values **before** storage, analysis, or response.
- **Human-in-the-loop safety gate:** ZIP export returns `403` before approval, and approval returns `400` while any validation check is failing. Editing after approval automatically locks ZIP export again.
- **Strict ownership isolation:** Every analysis and troubleshooting route verifies JWT authentication and `userId` ownership. Disallowed CORS origins return HTTP `403`.
- **No API keys in browser:** `GEMINI_API_KEY` and `GITHUB_TOKEN` exist strictly server-side; `/api/auth/me` returns only boolean `aiConfigured`.
- **Rate limits & payload caps:** Auth, analysis, and troubleshooting routes are rate-limited; JSON payloads are capped (`100kb` default, `150kb` on `/api/troubleshoot`).

---

## Future Scope

- Private repository analysis via GitHub OAuth
- Automatic pull-request creation with generated DevOps files
- Live Gemini verification & optional LangGraph state-graph wrapper
- Secure change-password flow with current-password verification
- Kubernetes manifest generation & multi-cloud deployment targets
- Team workspaces and role-based access control

---

## How I Would Explain This Project in an Interview

See [docs/portfolio.md](docs/portfolio.md) for resume bullets, LinkedIn description, and a full 60-second interview pitch.
