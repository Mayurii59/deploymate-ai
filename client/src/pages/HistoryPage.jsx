import { ArrowUpRight, FolderGit2, Search, Trash2, Wrench } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';
import { formatDateTime, getStackLabel, getStatusMeta } from '../utils/formatters';
import { filterAnalyses } from '../utils/historyFilters';

const CONFIDENCE_TONES = {
  high: 'success',
  medium: 'warning',
  low: 'neutral',
};

export function HistoryPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('analyses');
  const [analyses, setAnalyses] = useState([]);
  const [reports, setReports] = useState([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadHistory = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [analysesData, reportsData] = await Promise.all([
        apiRequest('/analyses'),
        apiRequest('/troubleshoot'),
      ]);
      setAnalyses(analysesData.analyses || []);
      setReports(reportsData.reports || []);
    } catch (err) {
      setError(err.message || 'Could not load history.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const filteredAnalyses = useMemo(
    () => filterAnalyses(analyses, { query, status: statusFilter }),
    [analyses, query, statusFilter]
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.type === 'analysis') {
        await apiRequest(`/analyses/${deleteTarget.id}`, { method: 'DELETE' });
        setAnalyses((prev) => prev.filter((item) => item._id !== deleteTarget.id));
        // Mirror backend unlink so UI immediately clears removed analysis references.
        setReports((prev) =>
          prev.map((rep) =>
            rep.analysisId &&
            (rep.analysisId._id === deleteTarget.id || rep.analysisId === deleteTarget.id)
              ? { ...rep, analysisId: null }
              : rep
          )
        );
        showToast('Analysis deleted. Linked troubleshooting sessions were kept unlinked.', 'success');
      } else {
        await apiRequest(`/troubleshoot/${deleteTarget.id}`, { method: 'DELETE' });
        setReports((prev) => prev.filter((item) => item._id !== deleteTarget.id));
        showToast('Troubleshooting session deleted.', 'success');
      }
      setDeleteTarget(null);
    } catch (err) {
      showToast(err.message || 'Could not delete record.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">History</h1>
        <p className="mt-1 text-sm text-slate-400">
          Reopen, filter, or delete your saved repository analyses and troubleshooting sessions.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-border pb-3" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'analyses'}
          onClick={() => setTab('analyses')}
          className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
            tab === 'analyses'
              ? 'border border-accent/30 bg-accent-muted text-accent'
              : 'border border-transparent text-slate-300 hover:bg-elevated hover:text-white'
          }`}
        >
          Analyses ({analyses.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'troubleshooting'}
          onClick={() => setTab('troubleshooting')}
          className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
            tab === 'troubleshooting'
              ? 'border border-accent/30 bg-accent-muted text-accent'
              : 'border border-transparent text-slate-300 hover:bg-elevated hover:text-white'
          }`}
        >
          Troubleshooting Sessions ({reports.length})
        </button>
      </div>

      {isLoading ? (
        <Card className="space-y-3">
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-2/3" />
        </Card>
      ) : tab === 'analyses' ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by repository name..."
                aria-label="Search analyses by repository name"
                className="w-full rounded-lg border border-border-strong bg-canvas py-2 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 focus:border-accent"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter analyses by status"
              className="rounded-lg border border-border-strong bg-canvas px-3 py-2 text-sm text-slate-100 focus:border-accent"
            >
              <option value="all">All statuses</option>
              <option value="analyzed">Analyzed</option>
              <option value="waiting_for_approval">Waiting for Approval</option>
              <option value="approved">Approved</option>
              <option value="failed">Failed</option>
              <option value="running">Running</option>
            </select>
          </div>

          {filteredAnalyses.length === 0 ? (
            <EmptyState
              icon={FolderGit2}
              title={analyses.length === 0 ? 'No saved analyses yet' : 'No matching analyses'}
              description={
                analyses.length === 0
                  ? 'Run your first public GitHub analysis or try the built-in MERN demo from the Dashboard.'
                  : 'Try clearing your search or status filter.'
              }
              action={
                analyses.length === 0 ? (
                  <Link to="/analyses/new">
                    <Button>New Analysis</Button>
                  </Link>
                ) : (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setQuery('');
                      setStatusFilter('all');
                    }}
                  >
                    Clear Filters
                  </Button>
                )
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-surface/90">
              <table className="w-full min-w-[740px] border-collapse text-left text-sm">
                <thead className="border-b border-border bg-elevated/60 text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Repository</th>
                    <th className="px-4 py-3 font-medium">Stack</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Files</th>
                    <th className="px-4 py-3 font-medium">Updated</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {filteredAnalyses.map((item) => {
                    const status = getStatusMeta(item.status);
                    return (
                      <tr key={item._id} className="transition hover:bg-elevated/35">
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-medium text-white">
                              {item.repoOwner}/{item.repoName}
                            </span>
                            {item.isDemo && <Badge tone="accent">Demo</Badge>}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-slate-300">
                          {getStackLabel(item.detectedStack)}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge tone={status.tone}>{status.label}</Badge>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-300">
                          {item.generatedFiles?.length || 0}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-400">
                          {formatDateTime(item.updatedAt || item.createdAt)}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-3">
                            <Link
                              to={`/analyses/${item._id}`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-accent-hover"
                            >
                              Open
                              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  type: 'analysis',
                                  id: item._id,
                                  label: `${item.repoOwner}/${item.repoName}`,
                                })
                              }
                              className="rounded p-1 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300"
                              aria-label={`Delete analysis ${item.repoOwner}/${item.repoName}`}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : reports.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title="No troubleshooting sessions yet"
          description="Paste a Docker, CI/CD, or deployment error log to save and revisit its diagnosis here."
          action={
            <Link to="/troubleshoot">
              <Button>Open Troubleshooting</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {reports.map((rep) => (
            <Card key={rep._id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-white">{rep.title}</p>
                  <Badge tone="neutral">{rep.category}</Badge>
                  <Badge tone={CONFIDENCE_TONES[rep.confidence] || 'neutral'}>
                    {rep.confidence} confidence
                  </Badge>
                </div>
                <p className="text-xs text-slate-400">
                  {formatDateTime(rep.createdAt)}
                  {rep.analysisId && typeof rep.analysisId === 'object'
                    ? ` · Linked: ${rep.analysisId.repoOwner}/${rep.analysisId.repoName}`
                    : ' · Unlinked'}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <Link
                  to={`/troubleshoot?reportId=${rep._id}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-accent-hover"
                >
                  Open
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({
                      type: 'report',
                      id: rep._id,
                      label: rep.title,
                    })
                  }
                  className="rounded p-1 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300"
                  aria-label={`Delete troubleshooting session ${rep.title}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={deleteTarget?.type === 'analysis' ? 'Delete analysis?' : 'Delete troubleshooting session?'}
        description={
          deleteTarget?.type === 'analysis'
            ? `Permanently delete "${deleteTarget.label}"? Any linked troubleshooting sessions will remain saved and become unlinked.`
            : `Permanently delete "${deleteTarget?.label}"? This cannot be undone.`
        }
        confirmLabel="Delete"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
