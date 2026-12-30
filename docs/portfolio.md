# DeployMate AI — Portfolio & Interview Pack

## Project Links & Stack
- **Project Title:** DeployMate AI — Agentic DevOps Assistant for Automated Dockerization, CI/CD Generation & Deployment Troubleshooting
- **Live Demo:** https://deploymate-ai.vercel.app
- **GitHub Repository:** https://github.com/Mayurii59/deploymate-ai
- **Backend Health:** https://deploymate-ai-api.onrender.com/api/health
- **Tech Stack:** React, Vite, Tailwind CSS, Node.js, Express, MongoDB, Mongoose, JWT, bcryptjs, GitHub REST API, Google Gemini REST API (optional, demo fallback active), Docker, Docker Compose, Nginx, GitHub Actions, Vitest, Vercel, Render, MongoDB Atlas

---

## Resume Bullets (4 Verified Bullets)
- Engineered **DeployMate AI**, a full-stack MERN + Agentic DevOps assistant deployed across **Vercel**, **Render**, and **MongoDB Atlas**, using a modular planner-executor pipeline to analyze public GitHub repositories (`React/Vite`, `Node.js/Express`, `MERN`, `Python/FastAPI`) and detect stacks, ports, scripts, and environment-variable names without storing secret values.
- Built deterministic DevOps generators and a validation engine (`Dockerfile`, `.dockerignore`, `docker-compose.yml`, `.env.example`, `.github/workflows/ci-cd.yml`) with real YAML parsing, inline editing/revalidation, a **human approval gate** that blocks approval on failed checks and locks ZIP export (`archiver`) until approved.
- Developed an evidence-based **Troubleshooting Agent** with 12 rule categories (including MongoDB auth/code `18`, `EADDRINUSE`, Docker `COPY`, CORS, and YAML errors), honest unknown-log fallback, safe log truncation, and automatic secret/credential redaction prior to storage or response.
- Containerized the platform with pinned non-root Docker images (`node:22-alpine`), unprivileged Nginx reverse proxy, Compose health checks, and a 4-job **GitHub Actions CI** pipeline (lint, Vitest, Docker/Compose validation, secret scan), verified with **70/70 server tests** and **6/6 client tests** passing.

---

## Short Resume Version (2 Lines)
- **DeployMate AI** (MERN, Docker, GitHub Actions, Vitest) — [Live](https://deploymate-ai.vercel.app) | [GitHub](https://github.com/Mayurii59/deploymate-ai)
- Built an agentic DevOps assistant that inspects public GitHub repos, generates and validates Docker/CI-CD configs with a human approval gate before ZIP export, redacts secrets in troubleshooting logs, and runs in production with 76 passing automated tests (70 server, 6 client).

---

## LinkedIn Project Description
I built **DeployMate AI** to help students, freshers, and small teams move smoothly from a working app to deployment. Instead of a generic chatbot, it uses a modular planner-executor agent workflow: it inspects a public GitHub repository, detects the stack (React/Vite, Node.js/Express, MERN, or Python/FastAPI), generates deterministic Docker, Compose, `.env.example` (names only), and GitHub Actions files without inventing missing npm scripts, validates every file, and pauses for human approval before unlocking ZIP export.

It also includes an evidence-based Troubleshooting Agent covering 12 common Docker/CI/deployment errors (with automatic credential redaction before saving logs), a one-click built-in MERN Demo Analysis, full History with search/filter/safe deletion, and its own containerised stack with non-root Dockerfiles, unprivileged Nginx, Docker Compose health checks, and a 4-job GitHub Actions CI pipeline.

Live demo (demo/template mode; optional Gemini fallback ready): https://deploymate-ai.vercel.app  
GitHub repository: https://github.com/Mayurii59/deploymate-ai  
Verified with 70 server tests + 6 client tests in Vitest and green GitHub Actions CI.

---

## One-Line HR Email Mention
I also built and deployed **DeployMate AI** (React, Node.js, MongoDB, Docker, GitHub Actions — [live demo](https://deploymate-ai.vercel.app), [source](https://github.com/Mayurii59/deploymate-ai)), an agentic DevOps assistant with validation gates, secret redaction, and 76 passing automated tests.

---

## 60-Second Interview Pitch
> "A lot of students and freshers can build a MERN or FastAPI app, then get completely stuck when it's time to write a Dockerfile, set up GitHub Actions, or debug a failed deploy log. I built **DeployMate AI** to solve that exact problem.
>
> Instead of wrapping a prompt in a chat box, I structured the backend as a modular **planner-executor workflow** in Node.js and Express. When you paste a public GitHub URL, the Repository Analysis agent reads the repo tree and manifests, detects the stack, port, scripts, and env-variable **names only**, and stops honestly if it's just a library package like `expressjs/express`. Next, deterministic generators create the Dockerfile, `.dockerignore`, Compose file for MERN, `.env.example`, and a valid GitHub Actions workflow — without inventing scripts that don't exist. A Validation agent checks ports, YAML syntax, and secret leakage, and an Explanation agent writes a plain-English summary — optionally enhanced by Gemini, though the app runs reliably in demo/template mode if no key is configured.
>
> The key safety feature is a **human-in-the-loop approval gate**: you can edit any generated file inline, validation re-runs immediately, approval is blocked in both the API and UI if any check fails, and ZIP export stays locked until you approve. I also built a Troubleshooting agent that redacts credentials before storing logs, containerized DeployMate itself with non-root Docker images and unprivileged Nginx, added a 4-job GitHub Actions CI pipeline, and wrote 76 automated Vitest tests before deploying to Vercel, Render, and MongoDB Atlas."

---

## Honest Limitations & Future Scope
**Current Limitations (MVP):**
- Supports **public GitHub repositories only** (no private-repo OAuth).
- Currently runs in **demo/template mode** in production (`aiMode: "demo"`); optional `GEMINI_API_KEY` integration has mocked fallback tests, while live Gemini API calls remain unverified.
- Backend uses Render's free tier (first request after idle may take ~30–60s).
- Does not generate Kubernetes manifests, run automatic cloud deployments, open pull requests, or include a password-change flow yet.

**Planned Future Scope:**
- Private repository OAuth and automatic PR creation
- Live Gemini API verification & optional LangGraph state-graph wrapper
- Secure password-change endpoint with current-password verification
- Kubernetes manifest generation and multi-cloud deployment presets
- Short recruiter demo GIF/video walkthrough
