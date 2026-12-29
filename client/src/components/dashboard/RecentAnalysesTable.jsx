import { ArrowUpRight, FolderGit2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDate, getStackLabel, getStatusMeta } from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';

export function RecentAnalysesTable({ analyses = [] }) {
  if (analyses.length === 0) {
    return (
      <EmptyState
        icon={FolderGit2}
        title="No analyses yet"
        description="Paste a public GitHub repository URL to inspect its stack, commands, port, and environment variables."
        action={
          <Link to="/analyses/new">
            <Button>Run Your First Analysis</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-surface/90">
      <table className="w-full min-w-[600px] border-collapse text-left text-sm">
        <thead className="border-b border-border bg-elevated/60 text-xs uppercase tracking-wider text-slate-400">
          <tr>
            <th className="px-4 py-3 font-medium">Repository</th>
            <th className="px-4 py-3 font-medium">Stack</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Date</th>
            <th className="px-4 py-3 text-right font-medium">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/80">
          {analyses.map((item) => {
            const status = getStatusMeta(item.status);
            return (
              <tr key={item._id} className="transition hover:bg-elevated/35">
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-medium text-white">
                      {item.repoOwner}/{item.repoName}
                    </span>
                    {item.isDemo && <Badge tone="accent">Demo</Badge>}
                  </div>
                </td>
                <td className="px-4 py-3.5 text-slate-300">{getStackLabel(item.detectedStack)}</td>
                <td className="px-4 py-3.5">
                  <Badge tone={status.tone}>{status.label}</Badge>
                </td>
                <td className="px-4 py-3.5 text-slate-400">{formatDate(item.createdAt)}</td>
                <td className="px-4 py-3.5 text-right">
                  <Link
                    to={`/analyses/${item._id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-accent-hover"
                  >
                    Open
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
