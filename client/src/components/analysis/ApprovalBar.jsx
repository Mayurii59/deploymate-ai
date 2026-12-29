import { AlertTriangle, CheckCircle2, Download, Lock, ShieldCheck } from 'lucide-react';
import { formatDateTime } from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

export function ApprovalBar({
  status,
  approvedAt,
  validationSummary,
  onApprove,
  onDownload,
  isApproving = false,
  isDownloading = false,
}) {
  const isApproved = status === 'approved';
  const failCount = validationSummary?.fail || 0;
  const warnCount = validationSummary?.warning || 0;
  const approvalBlocked = !isApproved && failCount > 0;

  return (
    <Card
      className={`flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between ${
        isApproved
          ? 'border-emerald-500/40 bg-emerald-500/5'
          : approvalBlocked
            ? 'border-rose-500/40 bg-rose-500/5'
            : 'border-amber-500/40 bg-amber-500/5'
      }`}
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          {isApproved ? (
            <>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <p className="text-sm font-semibold text-white">Approved for Export</p>
              <Badge tone="success">{formatDateTime(approvedAt)}</Badge>
            </>
          ) : approvalBlocked ? (
            <>
              <AlertTriangle className="h-4 w-4 text-rose-400" aria-hidden="true" />
              <p className="text-sm font-semibold text-white">Approval Blocked</p>
              <Badge tone="danger">{failCount} failed check(s)</Badge>
            </>
          ) : (
            <>
              <ShieldCheck className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <p className="text-sm font-semibold text-white">Human Approval Required</p>
              <Badge tone="warning">ZIP Locked</Badge>
            </>
          )}
        </div>

        <p className="text-xs text-slate-300">
          {isApproved
            ? 'Your approved generated files are ready to download as a ZIP archive preserving paths like .github/workflows/ci-cd.yml.'
            : approvalBlocked
              ? 'Fix the failed validation check(s) in the Generated Files tab and save to revalidate before approving.'
              : 'Review and edit the generated files above, then click Approve to unlock ZIP download.'}
        </p>

        {!isApproved && failCount === 0 && warnCount > 0 && (
          <p className="inline-flex items-center gap-1.5 text-xs text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {warnCount} warning(s) found — you may still approve after reviewing them.
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2.5">
        {!isApproved && (
          <Button
            variant={approvalBlocked ? 'secondary' : 'primary'}
            onClick={onApprove}
            disabled={approvalBlocked}
            isLoading={isApproving}
            title={
              approvalBlocked
                ? 'Fix failed validation checks before approving'
                : 'Approve generated files and unlock ZIP download'
            }
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Approve Files
          </Button>
        )}

        <Button
          variant={isApproved ? 'primary' : 'secondary'}
          onClick={onDownload}
          disabled={!isApproved}
          isLoading={isDownloading}
          title={isApproved ? 'Download approved ZIP archive' : 'Approve files first to unlock ZIP download'}
        >
          {isApproved ? (
            <Download className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Lock className="h-4 w-4" aria-hidden="true" />
          )}
          Download ZIP
        </Button>
      </div>
    </Card>
  );
}
