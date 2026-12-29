import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  GitBranch,
  KeyRound,
  RefreshCw,
  Server,
  Terminal,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AgentTimeline } from '../components/analysis/AgentTimeline';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Skeleton } from '../components/ui/Skeleton';
import { apiRequest } from '../services/api';
import { shouldPollAnalysis } from '../utils/analysisPolling';
import { formatDateTime, getStackLabel, getStatusMeta } from '../utils/formatters';

export function AnalysisResultPage() {
  const { id } = useParams();
  const [analysis, setAnalysis] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalysis = useCallback(async () => {
    try {
      const data = await apiRequest(`/analyses/${id}`);
      setAnalysis(data.analysis);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load this analysis.');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchAnalysis();
  }, [fetchAnalysis]);

  // Poll every 800ms while the planner-executor workflow is actively running.
  useEffect(() => {
    if (!analysis || !shouldPollAnalysis(analysis.status)) {
      return undefined;
    }

    const timer = setInterval(() => {
      fetchAnalysis();
    }, 800);

    return () => clearInterval(timer);
  }, [analysis, fetchAnalysis]);

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((idx) => (
            <Card key={idx}>
              <Skeleton className="h-4 w-20" />
              <Skeleton className="mt-2 h-6 w-28" />
            </Card>
          ))}
        </div>
        <Card className="space-y-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </Card>
      </div>
    );
  }

  if (error || !analysis) {
    return (
      <Card className="space-y-4">
        <div className="flex items-start gap-3 text-rose-300">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <h1 className="text-lg font-semibold text-white">Unable to load analysis</h1>
            <p className="mt-1 text-sm text-rose-200">{error || 'Analysis not found.'}</p>
          </div>
        </div>
        <Link to="/dashboard">
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Dashboard
          </Button>
        </Link>
      </Card>
    );
  }

  const statusMeta = getStatusMeta(analysis.status);
  const isRunning = shouldPollAnalysis(analysis.status);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Dashboard
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl font-bold tracking-tight text-white">
              {analysis.repoOwner}/{analysis.repoName}
            </h1>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            {analysis.isDemo && <Badge tone="accent">Sample MERN</Badge>}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
            <a
              href={analysis.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-accent hover:text-accent-hover"
            >
              {analysis.repoUrl}
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <span className="inline-flex items-center gap-1">
              <GitBranch className="h-3 w-3" aria-hidden="true" />
              {analysis.defaultBranch || 'main'}
            </span>
            <span>Started {formatDateTime(analysis.createdAt)}</span>
          </div>
        </div>

        {isRunning && (
          <div className="flex items-center gap-2.5">
            <Badge tone="accent">
              <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
              Live updating
            </Badge>
          </div>
        )}
      </div>

      {/* Failure Alert */}
      {analysis.status === 'failed' && analysis.errorMessage && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-100 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
            <div>
              <p className="font-semibold text-white">Workflow stopped at a failed step</p>
              <p className="mt-1 text-rose-200">{analysis.errorMessage}</p>
            </div>
          </div>
          <Link to="/analyses/new" className="shrink-0">
            <Button variant="secondary" size="sm">
              Try another repository
            </Button>
          </Link>
        </div>
      )}

      {/* Detected Stack Summary */}
      {analysis.detectedStack && analysis.detectedStack !== 'unsupported' && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <p className="text-xs uppercase tracking-wider text-slate-400">Detected Stack</p>
            <p className="mt-2 text-base font-semibold text-white">
              {getStackLabel(analysis.detectedStack)}
            </p>
          </Card>
          <Card>
            <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-slate-400">
              <Server className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Port
            </p>
            <p className="mt-2 font-mono text-base font-semibold text-white">
              {analysis.port ?? '—'}
            </p>
          </Card>
          <Card>
            <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-slate-400">
              <Terminal className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Build Command
            </p>
            <p className="mt-2 truncate font-mono text-xs text-slate-200" title={analysis.buildCommand}>
              {analysis.buildCommand || '—'}
            </p>
          </Card>
          <Card>
            <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-slate-400">
              <Terminal className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Start Command
            </p>
            <p className="mt-2 truncate font-mono text-xs text-slate-200" title={analysis.startCommand}>
              {analysis.startCommand || '—'}
            </p>
          </Card>
        </div>
      )}

      {/* Main Layout: Live Agent Timeline + Env Names */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <h2 className="mb-4 text-base font-semibold text-white">Agent Progress Timeline</h2>
          <AgentTimeline steps={analysis.agentSteps || []} />
        </Card>

        <div className="space-y-4 lg:col-span-4">
          <Card className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <KeyRound className="h-4 w-4 text-accent" aria-hidden="true" />
              Detected Env Variable Names
            </h2>
            <p className="text-xs text-slate-400">
              Only variable names are extracted — secret values are never read or stored.
            </p>
            {analysis.envVariableNames?.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {analysis.envVariableNames.map((name) => (
                  <span
                    key={name}
                    className="rounded-md border border-border-strong bg-canvas px-2.5 py-1 font-mono text-xs text-slate-200"
                  >
                    {name}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">None detected yet.</p>
            )}
          </Card>

          {analysis.status === 'analyzed' && (
            <Card className="border-accent/35 bg-accent-muted/30">
              <h3 className="text-sm font-semibold text-white">Ready for Phase 3</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Repository analysis succeeded. In Phase 3, the next agents will automatically
                generate your Dockerfile, .dockerignore, docker-compose.yml, .env.example, and
                CI/CD workflow, validate them, explain each file, and unlock ZIP export after
                approval.
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
