# DeployMate AI

**Paste your GitHub repo. DeployMate AI prepares it for deployment, explains errors, and helps you ship safely.**

An agentic DevOps assistant built for students, freshers, freelancers, and small teams who can build an app but get stuck writing Dockerfiles, configuring CI/CD pipelines, managing environment variables, or reading failed deployment logs.

> **Status Note:** Local full-stack development, Docker Compose verification, and the first GitHub Actions CI run (`52707225855`) are complete and passing. Live cloud deployment, live Google Gemini verification (requires a user-supplied `GEMINI_API_KEY`), screenshots, and demo media remain pending for **Phase 6C**.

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

  L[Pasted error log] --> T[TroubleshootingAgent<br/>Redact secrets → Truncate → 12 rules + optional Gemini]
```

### Generative AI vs Agentic AI vs DevOps in DeployMate AI

| Discipline | Role in This Project |
| :--- | :--- |
| **Generative AI** | Optional Google Gemini REST provider (`aiProvider.js`) that enriches plain-English explanations and adds a secondary troubleshooting tip when `GEMINI_API_KEY` is configured — always falling back cleanly to deterministic templates. |
| **Agentic AI** | Modular planner-executor agents (`PlannerAgent`, `RepositoryAnalysisAgent`, `DevOpsGenerationAgent`, `ValidationAgent`, `ExplanationAgent`, `TroubleshootingAgent`) returning structured JSON, updating persisted workflow state, using tools (GitHub API, parser, YAML validator, redactor), and pausing at a human approval gate. Structured to be wrapped in LangGraph later. |
| **DevOps** | Automated generation of Dockerfiles, `.dockerignore`, Docker Compose, and GitHub Actions CI/CD pipelines — plus DeployMate AI's own pinned multi-stage Dockerfiles, unprivileged Nginx reverse proxy, Compose health checks, and CI workflow (`.github/workflows/ci.yml`). |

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

---

## Architecture Overview

```text
DeployMate AI/
├── .github/workflows/ci.yml       # Server/client lint, tests, build, Docker/Compose & secret scan
├── .dockerignore                  # Root Docker build exclusions
├── .env.example                   # Compose env-variable names & safe placeholders
├── docker-compose.yml             # mongo (7.0) + server (node:22-alpine) + client (nginx-unprivileged)
├── client/                        # React + Vite + Tailwind CSS + Vitest
│   ├── Dockerfile                 # Multi-stage build -> unprivileged nginx on :8080
│   ├── nginx.conf                 # SPA fallback, /api/ proxy, caching, security headers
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
| `PORT` | `server/.env` | No | Backend port (defaults to `5000`; use `5001` on macOS if AirPlay uses `5000`) |
| `NODE_ENV` | `server/.env` | No | `development` or `production` |
| `MONGODB_URI` | `server/.env` | Yes | MongoDB connection string (local or Atlas URI) |
| `JWT_SECRET` | `server/.env` | Yes (prod) | Long random string used to sign JWT tokens |
| `JWT_EXPIRES_IN` | `server/.env` | No | Token lifetime (default `7d`) |
| `CLIENT_URL` | `server/.env` | Yes | Exact allowed frontend origin for CORS |
| `GEMINI_API_KEY` | `server/.env` | No | Optional Gemini API key; leave blank for demo/template mode |
| `GEMINI_MODEL` | `server/.env` | No | Gemini model name (default `gemini-2.5-flash`) |
| `GITHUB_TOKEN` | `server/.env` | No | Optional GitHub token to raise public API rate limits |
| `VITE_API_URL` | `client/.env` / build arg | No | API base URL (`/api` for Docker/proxy; full backend URL for Vercel/Render) |

> **Never commit `.env` or paste real keys/passwords in chat or code.**

---

## Demo Mode Explanation

When `GEMINI_API_KEY` is blank (or if Gemini times out, fails, or returns invalid JSON):
- The app runs completely on **deterministic templates, YAML/secret validation rules, and 12 evidence-based troubleshooting patterns**.
- The UI displays a single **`Demo mode: template engine`** badge in the top bar (and Settings honestly reports `Demo / template mode` without exposing or asking for any key).
- When `GEMINI_API_KEY` is set on the server and restarted, Gemini only enhances explanation wording and adds a secondary troubleshooting tip — generated Docker/CI files remain deterministic so they stay accurate.

---

## Testing & Verification Commands

```bash
# Lint
npm --prefix server run lint
npm --prefix client run lint

# Unit & Integration Tests (Vitest)
npm --prefix server test
npm --prefix client test

# Production Frontend Build
npm --prefix client run build

# Docker Compose Config Validation
docker compose config
```

---

## Security Notes

- **Environment-variable names only:** Secret values from repositories are never read or stored; `.env` files are skipped by `githubService.js` and ignored by Git and Docker.
- **Automatic log redaction:** `logRedactor.js` strips API keys, bearer/GitHub tokens, DB URIs with credentials, private key blocks, password assignments, JWTs, and long token-like values **before** storage, analysis, or response.
- **Human-in-the-loop safety gate:** ZIP export returns `403` before approval, and approval returns `400` while any validation check is failing. Editing after approval automatically locks ZIP export again.
- **Strict ownership isolation:** Every analysis and troubleshooting route verifies JWT authentication and `userId` ownership.
- **No API keys in browser:** `GEMINI_API_KEY` and `GITHUB_TOKEN` exist strictly server-side; `/api/auth/me` returns only boolean `aiConfigured`.
- **Rate limits & payload caps:** Auth, analysis, and troubleshooting routes are rate-limited; JSON payloads are capped (`100kb` default, `150kb` on `/api/troubleshoot`).

---

## Screenshots & Live Links

- **Screenshots:** *Placeholder — to be captured and added in Phase 6C.*
- **Live Demo:** *Coming in Phase 6C (Vercel frontend, Render backend, MongoDB Atlas).*
- **GitHub Repository:** https://github.com/Mayurii59/deploymate-ai
- **CI Status:** First GitHub Actions run passed (`4/4` jobs green) — [Run #52707225855](https://github.com/Mayurii59/deploymate-ai/actions/runs/52707225855)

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

> "I built **DeployMate AI** to solve a problem every student developer faces: finishing a project and getting stuck at Docker, CI/CD, and deployment errors. Instead of a generic chat box, I designed a modular **planner-executor agent pipeline** in Node.js: a Planner tracks step statuses in MongoDB, a Repository Analysis agent inspects public GitHub manifests and rejects library packages honestly, a DevOps Generation agent produces deterministic stack-accurate templates without inventing npm scripts, a Validation agent checks ports, YAML syntax, and secret leakage, and an Explanation agent simplifies everything into plain English — pausing at a human approval gate before ZIP export. I also built an evidence-based Troubleshooting agent that redacts credentials before storing logs, runs everything locally with non-root Docker images and unprivileged Nginx via Docker Compose, and guards every rule with Vitest unit and integration tests."
