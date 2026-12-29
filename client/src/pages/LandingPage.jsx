import {
  AlertCircle,
  ArrowRight,
  Bot,
  CheckCircle2,
  FileCode2,
  GitBranch,
  Layers,
  ShieldCheck,
  Terminal,
  Wrench,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { DemoModeBanner } from '../components/ui/DemoModeBanner';
import { useAuth } from '../context/AuthContext';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Paste a public GitHub repo',
    description:
      'Submit any public GitHub URL. DeployMate AI validates the address and inspects only what it needs via the GitHub REST API.',
  },
  {
    step: '02',
    title: 'Agents plan, generate & validate',
    description:
      'Specialized planner-executor agents detect the stack, create deployment files, and run deterministic safety checks.',
  },
  {
    step: '03',
    title: 'Review, edit & approve',
    description:
      'Read plain-English explanations for every file, tweak commands or ports inline, and approve before exporting.',
  },
  {
    step: '04',
    title: 'Ship & troubleshoot safely',
    description:
      'Download a clean ZIP archive ready for commit, or paste any failed build/deploy log to get a root-cause fix.',
  },
];

const AGENTS = [
  {
    name: 'PlannerAgent',
    role: 'Builds the execution plan and updates every step status in real time.',
  },
  {
    name: 'RepositoryAnalysisAgent',
    role: 'Reads the repo tree and manifests to detect stack, scripts, port, and env-var names.',
  },
  {
    name: 'DevOpsGenerationAgent',
    role: 'Generates Dockerfile, .dockerignore, docker-compose.yml, .env.example, and CI/CD workflow.',
  },
  {
    name: 'ValidationAgent',
    role: 'Checks ports, start commands, base images, COPY paths, .env handling, and secret leaks.',
  },
  {
    name: 'ExplanationAgent',
    role: 'Turns every generated artifact into clear, beginner-friendly language and next steps.',
  },
  {
    name: 'TroubleshootingAgent',
    role: 'Matches known build/runtime errors first, then refines fixes with Gemini when configured.',
  },
];

const FEATURES = [
  {
    icon: GitBranch,
    title: 'Multi-Stack Detection',
    description: 'Supports React/Vite, Node.js/Express, MERN (client + server), and Python/FastAPI repositories.',
  },
  {
    icon: FileCode2,
    title: 'Complete Starter Bundle',
    description: 'Produces clean Dockerfile, .dockerignore, Compose setup, .env.example, and GitHub Actions workflow.',
  },
  {
    icon: ShieldCheck,
    title: 'Deterministic Validation',
    description: 'Catches mismatched ports, missing start commands, unsafe env practices, and hardcoded secrets.',
  },
  {
    icon: Bot,
    title: 'Live Agent Timeline',
    description: 'Tracks pending, running, completed, and failed states with a human approval gate before export.',
  },
  {
    icon: Wrench,
    title: 'Error-Log Troubleshooter',
    description: 'Explains failed build logs with likely root cause, exact fix snippet, and verification step.',
  },
  {
    icon: Layers,
    title: 'Works With or Without AI Key',
    description: 'Runs reliably on deterministic templates in demo mode, and enriches insights with Gemini when set.',
  },
];

const STACK = [
  'React + Vite',
  'Tailwind CSS',
  'Node.js + Express',
  'MongoDB + Mongoose',
  'JWT + bcrypt',
  'Google Gemini API',
  'GitHub REST API',
  'Docker + Compose',
  'GitHub Actions',
  'Vitest',
];

const PREVIEW_STEPS = [
  { label: 'Repository Analysis', status: 'Completed', detail: 'Detected MERN (client + server)' },
  { label: 'DevOps Generation', status: 'Completed', detail: '5 deployment files created' },
  { label: 'Validation', status: 'Completed', detail: '8 passed · 1 warning · 0 failed' },
  { label: 'Explanation', status: 'Completed', detail: 'Plain-English summary ready' },
  { label: 'Waiting for Approval', status: 'Paused', detail: 'Review files before ZIP export' },
];

export function LandingPage() {
  const { aiMode, isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />

      {/* Hero */}
      <section className="code-grid relative overflow-hidden border-b border-border/80">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-12 lg:items-center">
          <div className="space-y-6 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge tone="accent">Agentic DevOps Assistant</Badge>
              <DemoModeBanner aiMode={aiMode} compact />
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
              DeployMate <span className="text-accent">AI</span>
            </h1>

            <p className="max-w-xl text-lg leading-relaxed text-slate-300">
              Paste your GitHub repo. DeployMate AI prepares it for deployment, explains errors, and
              helps you ship safely.
            </p>

            <p className="max-w-xl text-sm leading-relaxed text-slate-400">
              An agentic workflow that inspects public repositories, generates Docker &amp; CI/CD
              configs, validates common mistakes, and pauses for human approval before you export.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to={isAuthenticated ? '/analyses/new' : '/register'}>
                <Button size="lg">
                  {isAuthenticated ? 'Analyse a Repository' : 'Start Free'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <Link to={isAuthenticated ? '/dashboard' : '/login'}>
                <Button variant="secondary" size="lg">
                  {isAuthenticated ? 'Go to Dashboard' : 'Log in'}
                </Button>
              </Link>
            </div>
          </div>

          {/* Workflow Preview Card */}
          <div className="lg:col-span-5">
            <Card className="border-border-strong bg-surface/95 p-0 overflow-hidden">
              <div className="flex items-center justify-between border-b border-border bg-elevated/70 px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                  <Terminal className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span className="font-mono">workflow / mern-starter-app</span>
                </div>
                <Badge tone="warning">Approval Gate</Badge>
              </div>
              <div className="space-y-3 p-4">
                {PREVIEW_STEPS.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-start justify-between gap-3 rounded-lg border border-border bg-canvas/80 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-100">{item.label}</p>
                      <p className="text-xs text-slate-400">{item.detail}</p>
                    </div>
                    {item.status === 'Completed' ? (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-400"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Problem */}
      <section id="problem" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-accent">The Problem</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Building the app is fun. Shipping it shouldn&apos;t stop you.
            </h2>
          </div>
          <div className="lg:col-span-7">
            <Card className="bg-surface/80">
              <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
                Students, freshers, freelancers, and small teams frequently finish a working React,
                Node, MERN, or FastAPI project — then get blocked at deployment. Writing a working
                Dockerfile, wiring a GitHub Actions pipeline, keeping environment variables safe,
                and decoding cryptic build errors shouldn&apos;t require guessing from outdated blog
                posts.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-border/70 bg-surface/35">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-accent">How It Works</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              A transparent, human-in-the-loop DevOps workflow
            </h2>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((item) => (
              <Card key={item.step} className="flex flex-col gap-3">
                <span className="font-mono text-xs font-semibold text-accent">STEP {item.step}</span>
                <h3 className="text-base font-semibold text-white">{item.title}</h3>
                <p className="text-sm leading-relaxed text-slate-400">{item.description}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Agents */}
      <section id="agents" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">
            Agent Architecture
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Six modular agents — not a generic chat box
          </h2>
          <p className="mt-3 text-sm text-slate-400">
            Each step is an isolated planner-executor module returning structured JSON, ready to be
            inspected, tested, and extended into LangGraph later.
          </p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {AGENTS.map((agent) => (
            <Card key={agent.name} className="border-border hover:border-border-strong transition">
              <p className="font-mono text-sm font-semibold text-accent">{agent.name}</p>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{agent.role}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-y border-border/70 bg-surface/35">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-accent">MVP Features</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Everything you need to go from repo to deployment-ready
            </h2>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon, title, description }) => {
              const Icon = icon;
              return (
                <Card key={title}>
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-accent-muted text-accent">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold text-white">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{description}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Tech Stack */}
      <section id="stack" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">Tech Stack</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Built on a practical, production-friendly MERN + DevOps stack
          </h2>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
            {STACK.map((item) => (
              <span
                key={item}
                className="rounded-lg border border-border-strong bg-surface px-3.5 py-2 font-mono text-xs text-slate-200"
              >
                {item}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-surface/60">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-xs text-slate-400 sm:flex-row sm:px-6">
          <p>DeployMate AI — Built by Mayuri Patidar (B.Tech CSE 2026)</p>
          <p>Public GitHub repositories only · Never stores secret values</p>
        </div>
      </footer>
    </div>
  );
}
