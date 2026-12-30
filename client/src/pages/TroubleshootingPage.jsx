import {
  AlertTriangle,
  CheckSquare,
  FileSearch,
  ShieldAlert,
  Sparkles,
  Terminal,
  Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CodeBlock } from '../components/analysis/CodeBlock';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';
import { formatDateTime } from '../utils/formatters';

const SAMPLE_LOGS = [
  {
    label: 'Port EADDRINUSE',
    text: 'Error: listen EADDRINUSE: address already in use :::5000\n    at Server.setupListenHandle [as _listen2] (node:net:1940:16)',
  },
  {
    label: 'Docker COPY failed',
    text: 'Step 5/8 : COPY server/package*.json ./\nCOPY failed: file not found in build context or excluded by .dockerignore: stat server/package.json: file does not exist',
  },
  {
    label: 'MongoDB auth error',
    text: 'MongooseServerSelectionError: connection failed\nMongoServerError: bad auth : authentication failed\nECONNREFUSED 127.0.0.1:27017',
  },
  {
    label: 'Python ModuleNotFound',
    text: 'Traceback (most recent call last):\n  File "/app/main.py", line 2, in <module>\n    from fastapi import FastAPI\nModuleNotFoundError: No module named \'fastapi\'',
  },
];

const CONFIDENCE_TONES = {
  high: 'success',
  medium: 'warning',
  low: 'neutral',
};

export function TroubleshootingPage() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryAnalysisId = searchParams.get('analysisId') || '';
  const queryReportId = searchParams.get('reportId') || '';

  const [analyses, setAnalyses] = useState([]);
  const [selectedAnalysisId, setSelectedAnalysisId] = useState(queryAnalysisId);
  const [logText, setLogText] = useState('');
  const [report, setReport] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingReport, setIsLoadingReport] = useState(Boolean(queryReportId));
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadAnalyses() {
      try {
        const data = await apiRequest('/analyses');
        if (active) setAnalyses(data.analyses || []);
      } catch {
        // Optional link dropdown can remain empty if analyses fail to load.
      }
    }
    loadAnalyses();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!queryReportId) return undefined;
    let active = true;
    setIsLoadingReport(true);
    apiRequest(`/troubleshoot/${queryReportId}`)
      .then((data) => {
        if (!active) return;
        setReport(data.report);
        setLogText(data.report.logText || '');
        setSelectedAnalysisId(data.report.analysisId?._id || data.report.analysisId || '');
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load saved troubleshooting report.');
      })
      .finally(() => {
        if (active) setIsLoadingReport(false);
      });
    return () => {
      active = false;
    };
  }, [queryReportId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (logText.trim().length < 10) {
      setError('Please paste an error log (at least 10 characters).');
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await apiRequest('/troubleshoot', {
        method: 'POST',
        body: JSON.stringify({
          logText: logText.trim(),
          analysisId: selectedAnalysisId || null,
        }),
      });
      setReport(data.report);
      setSearchParams({ reportId: data.report._id });
      showToast('Log diagnosed and saved to History.', 'success');
    } catch (err) {
      setError(err.message || 'Could not diagnose this log.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Troubleshooting</h1>
        <p className="mt-1 text-sm text-slate-400">
          Paste a Docker, CI/CD, build, or deployment error log for an evidence-based root cause and
          exact fix. Secrets and credentials are redacted before storage or display.
        </p>
      </div>

      <Card className="p-5 sm:p-6">
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="error-log-input" className="text-sm font-medium text-slate-200">
              Error Log
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-400">Try sample:</span>
              {SAMPLE_LOGS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setLogText(sample.text);
                    setError('');
                  }}
                  className="rounded-md border border-border-strong bg-canvas px-2 py-1 text-xs text-slate-300 transition hover:border-accent hover:text-white"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            id="error-log-input"
            rows={8}
            value={logText}
            onChange={(e) => {
              setLogText(e.target.value);
              if (error) setError('');
            }}
            placeholder="Paste your failed build, Docker, GitHub Actions, or deployment log here..."
            spellCheck="false"
            className="w-full rounded-lg border border-border-strong bg-[#080b10] p-3.5 font-mono text-xs leading-6 text-slate-100 placeholder-slate-500 focus:border-accent sm:text-[13px]"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ShieldAlert className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Diagnosis only — commands are never executed. Secrets auto-redacted.</span>
            </div>
            <span className="font-mono text-xs text-slate-400">{logText.length} chars</span>
          </div>

          {analyses.length > 0 && (
            <div className="max-w-md space-y-1.5">
              <label htmlFor="link-analysis" className="block text-xs font-medium text-slate-300">
                Link to an analysis (optional)
              </label>
              <select
                id="link-analysis"
                value={selectedAnalysisId}
                onChange={(e) => setSelectedAnalysisId(e.target.value)}
                className="w-full rounded-lg border border-border-strong bg-canvas px-3 py-2 text-sm text-slate-100 focus:border-accent"
              >
                <option value="">No linked analysis</option>
                {analyses.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.repoOwner}/{a.repoName} {a.isDemo ? '(Demo)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button type="submit" isLoading={isSubmitting}>
              <Wrench className="h-4 w-4" aria-hidden="true" />
              Diagnose Error Log
            </Button>
            {report && (
              <Link to="/history" className="text-xs font-medium text-accent hover:text-accent-hover">
                View all saved sessions in History
              </Link>
            )}
          </div>
        </form>
      </Card>

      {isLoadingReport && (
        <Card>
          <p className="text-sm text-slate-400">Loading saved troubleshooting report...</p>
        </Card>
      )}

      {!isLoadingReport && !report && (
        <EmptyState
          icon={FileSearch}
          title="No diagnosis yet"
          description="Paste an error log above (or click one of the sample buttons) to see the root cause, evidence lines, exact fix, and verification step."
        />
      )}

      {!isLoadingReport && report && (
        <div className="space-y-4">
          <Card className="space-y-4 border-accent/35">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-white">{report.title}</h2>
                  <Badge tone={CONFIDENCE_TONES[report.confidence] || 'neutral'}>
                    {report.confidence} confidence
                  </Badge>
                  <Badge tone="neutral">{report.category}</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Saved {formatDateTime(report.createdAt)}
                  {report.analysisId && typeof report.analysisId === 'object'
                    ? ` · Linked to ${report.analysisId.repoOwner}/${report.analysisId.repoName}`
                    : ''}
                </p>
              </div>
              <Badge tone={report.aiMode === 'gemini' ? 'success' : 'accent'}>
                {report.aiMode === 'gemini' ? 'Gemini note included' : 'Deterministic rule diagnosis'}
              </Badge>
            </div>

            {(report.redactedCount > 0 || report.wasTruncated) && (
              <div className="flex flex-wrap gap-2 text-xs">
                {report.redactedCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-amber-200">
                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    {report.redactedCount} sensitive value(s) automatically redacted before storage.
                  </span>
                )}
                {report.wasTruncated && (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-elevated px-2.5 py-1 text-slate-300">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                    Long log was safely truncated for storage.
                  </span>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Likely Root Cause
              </h3>
              <p className="text-sm font-medium text-white">{report.rootCause}</p>
              {report.explanation && (
                <p className="text-sm leading-relaxed text-slate-300">{report.explanation}</p>
              )}
            </div>

            {report.evidenceLines?.length > 0 && (
              <div className="space-y-2">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <Terminal className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  Evidence Lines (Redacted)
                </h3>
                <div className="rounded-lg border border-border bg-[#080b10] p-3 font-mono text-xs text-rose-200">
                  {report.evidenceLines.map((line, i) => (
                    <div key={`${i}-${line.slice(0, 10)}`} className="whitespace-pre-wrap break-all">
                      {line}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Step-by-Step Fix
              </h3>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-200">
                {report.suggestedFix}
              </p>
            </div>

            {report.correctedSnippet && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Suggested Command / Snippet
                </h3>
                <CodeBlock content={report.correctedSnippet} filename="suggested-fix" />
              </div>
            )}

            {report.verificationStep && (
              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3.5 text-sm text-emerald-100">
                <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <div>
                  <span className="font-semibold">Verify the fix: </span>
                  {report.verificationStep}
                </div>
              </div>
            )}

            {report.aiNote && (
              <div className="flex items-start gap-2.5 rounded-lg border border-accent/30 bg-accent-muted/40 p-3.5 text-xs text-sky-100">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>{report.aiNote}</span>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
