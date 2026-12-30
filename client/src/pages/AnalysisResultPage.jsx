import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  GitBranch,
  KeyRound,
  RefreshCw,
  Server,
  Sparkles,
  Terminal,
  Wrench,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AgentTimeline } from '../components/analysis/AgentTimeline';
import { ApprovalBar } from '../components/analysis/ApprovalBar';
import { ExplanationPanel } from '../components/analysis/ExplanationPanel';
import { FileViewer } from '../components/analysis/FileViewer';
import { ValidationReport } from '../components/analysis/ValidationReport';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Skeleton } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import { apiRequest, downloadProtectedFile } from '../services/api';
import { shouldPollAnalysis } from '../utils/analysisPolling';
import { formatDateTime, getStackLabel, getStatusMeta } from '../utils/formatters';

export function AnalysisResultPage() {
  const { id } = useParams();
  const { showToast } = useToast();
  const [analysis, setAnalysis] = useState(null);
  const [activeTab, setActiveTab] = useState('files');
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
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

  // Poll every 800ms while queued/running; stop at analyzed, waiting_for_approval, approved, or failed.
  useEffect(() => {
    if (!analysis || !shouldPollAnalysis(analysis.status)) {
      return undefined;
    }

    const timer = setInterval(() => {
      fetchAnalysis();
    }, 800);

    return () => clearInterval(timer);
  }, [analysis, fetchAnalysis]);

  const handleGenerateFiles = async () => {
    setIsGenerating(true);
    try {
      const data = await apiRequest(`/analyses/${id}/generate`, {
        method: 'POST',
      });
      setAnalysis(data.analysis);
      showToast(
        data.started ? 'Generating deployment files...' : 'Deployment files are already ready or in progress.',
        'info'
      );
    } catch (err) {
      showToast(err.message || 'Could not start file generation.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveFile = async (path, content) => {
    setIsSaving(true);
    try {
      const data = await apiRequest(`/analyses/${id}/files`, {
        method: 'PATCH',
        body: JSON.stringify({ files: [{ path, content }] }),
      });
      setAnalysis(data.analysis);
      showToast(`Saved ${path} and re-ran validation.`, 'success');
      return true;
    } catch (err) {
      showToast(err.message || 'Failed to save changes.', 'error');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleApprove = async () => {
    setIsApproving(true);
    try {
      const data = await apiRequest(`/analyses/${id}/approve`, {
        method: 'POST',
      });
      setAnalysis(data.analysis);
      showToast('Files approved! ZIP download is now unlocked.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not approve files.', 'error');
    } finally {
      setIsApproving(false);
    }
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const filename = await downloadProtectedFile(
        `/analyses/${id}/download`,
        `${analysis?.repoName || 'deploymate'}-deploymate.zip`
      );
      showToast(`Downloaded ${filename}.`, 'success');
    } catch (err) {
      showToast(err.message || 'Could not download ZIP archive.', 'error');
    } finally {
      setIsDownloading(false);
    }
  };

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
  const hasGeneratedFiles = Array.isArray(analysis.generatedFiles) && analysis.generatedFiles.length > 0;
  const canReviewOrApprove = ['waiting_for_approval', 'approved'].includes(analysis.status);
  const failCount = analysis.validationReport?.summary?.fail || 0;
  const warnCount = analysis.validationReport?.summary?.warning || 0;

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
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h1 className="break-all font-mono text-xl font-bold tracking-tight text-white sm:text-2xl">
              {analysis.repoOwner}/{analysis.repoName}
            </h1>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            {analysis.isDemo && <Badge tone="accent">Sample MERN</Badge>}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
            {analysis.isDemo ? (
              <span className="rounded-md border border-accent/35 bg-accent-muted px-2 py-0.5 font-medium text-accent">
                Built-in sample MERN fixture (not from GitHub)
              </span>
            ) : (
              <a
                href={analysis.repoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-w-0 items-center gap-1 break-all text-accent hover:text-accent-hover"
              >
                {analysis.repoUrl}
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
            )}
            <span className="inline-flex items-center gap-1">
              <GitBranch className="h-3 w-3" aria-hidden="true" />
              {analysis.defaultBranch || 'main'}
            </span>
            <span>Started {formatDateTime(analysis.createdAt)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isRunning && (
            <Badge tone="accent">
              <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
              Live updating
            </Badge>
          )}
          <Link to={`/troubleshoot?analysisId=${analysis._id}`}>
            <Button variant="secondary" size="sm">
              <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
              Troubleshoot Log
            </Button>
          </Link>
        </div>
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

      {/* Resume action for Phase 2 "analyzed" records */}
      {analysis.status === 'analyzed' && (
        <Card className="flex flex-col gap-3 border-accent/40 bg-accent-muted/35 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-white">Repository analysis complete — files not generated yet</p>
            <p className="mt-0.5 text-xs text-slate-300">
              Resume this analysis to generate Dockerfile, .dockerignore, Compose (when needed),
              .env.example, and GitHub Actions CI/CD workflow with validation and explanations.
            </p>
          </div>
          <Button onClick={handleGenerateFiles} isLoading={isGenerating} className="shrink-0">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Generate Deployment Files
          </Button>
        </Card>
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
            <p
              className="mt-2 truncate font-mono text-xs text-slate-200"
              title={analysis.buildCommand || 'None (no build script in repo)'}
            >
              {analysis.buildCommand || 'None'}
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

      {/* Timeline + Env Names */}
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
        </div>
      </div>

      {/* Approval Bar + Tabs for Generated Files / Validation / Explanation */}
      {hasGeneratedFiles && (
        <section className="space-y-5">
          {canReviewOrApprove && (
            <ApprovalBar
              status={analysis.status}
              approvedAt={analysis.approvedAt}
              validationSummary={analysis.validationReport?.summary}
              onApprove={handleApprove}
              onDownload={handleDownload}
              isApproving={isApproving}
              isDownloading={isDownloading}
            />
          )}

          <div
            className="flex flex-wrap gap-2 border-b border-border pb-3"
            role="tablist"
            aria-label="Analysis output sections"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'files'}
              onClick={() => setActiveTab('files')}
              className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                activeTab === 'files'
                  ? 'bg-accent-muted text-accent border border-accent/30'
                  : 'border border-transparent text-slate-300 hover:bg-elevated hover:text-white'
              }`}
            >
              Generated Files ({analysis.generatedFiles.length})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'validation'}
              onClick={() => setActiveTab('validation')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                activeTab === 'validation'
                  ? 'bg-accent-muted text-accent border border-accent/30'
                  : 'border border-transparent text-slate-300 hover:bg-elevated hover:text-white'
              }`}
            >
              <span>Validation Report</span>
              {failCount > 0 && <Badge tone="danger">{failCount} fail</Badge>}
              {failCount === 0 && warnCount > 0 && <Badge tone="warning">{warnCount} warn</Badge>}
              {failCount === 0 && warnCount === 0 && analysis.validationReport?.items?.length > 0 && (
                <Badge tone="success">All pass</Badge>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'explanation'}
              onClick={() => setActiveTab('explanation')}
              className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                activeTab === 'explanation'
                  ? 'bg-accent-muted text-accent border border-accent/30'
                  : 'border border-transparent text-slate-300 hover:bg-elevated hover:text-white'
              }`}
            >
              Explanation
            </button>
          </div>

          {activeTab === 'files' && (
            <FileViewer
              files={analysis.generatedFiles}
              onSaveFile={handleSaveFile}
              isSaving={isSaving}
              canEdit={canReviewOrApprove}
            />
          )}

          {activeTab === 'validation' && <ValidationReport report={analysis.validationReport} />}

          {activeTab === 'explanation' && <ExplanationPanel explanation={analysis.explanation} />}
        </section>
      )}
    </div>
  );
}
