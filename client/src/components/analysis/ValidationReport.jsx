import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';

const STATUS_UI = {
  pass: {
    icon: CheckCircle2,
    color: 'text-emerald-400',
    tone: 'success',
    label: 'Pass',
  },
  warning: {
    icon: AlertTriangle,
    color: 'text-amber-400',
    tone: 'warning',
    label: 'Warning',
  },
  fail: {
    icon: XCircle,
    color: 'text-rose-400',
    tone: 'danger',
    label: 'Fail',
  },
};

export function ValidationReport({ report }) {
  const summary = report?.summary || { pass: 0, warning: 0, fail: 0 };
  const items = report?.items || [];

  if (items.length === 0) {
    return (
      <Card>
        <p className="text-sm text-slate-400">Validation has not run for this analysis yet.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="flex items-center justify-between py-4">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Passed</span>
          <span className="text-2xl font-bold text-emerald-400">{summary.pass}</span>
        </Card>
        <Card className="flex items-center justify-between py-4">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Warnings</span>
          <span className="text-2xl font-bold text-amber-400">{summary.warning}</span>
        </Card>
        <Card className="flex items-center justify-between py-4">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Failed</span>
          <span className="text-2xl font-bold text-rose-400">{summary.fail}</span>
        </Card>
      </div>

      <div className="space-y-3">
        {items.map((item, idx) => {
          const ui = STATUS_UI[item.status] || STATUS_UI.warning;
          const Icon = ui.icon;
          return (
            <Card
              key={`${item.rule}-${idx}`}
              className={
                item.status === 'fail'
                  ? 'border-rose-500/40 bg-rose-500/5'
                  : item.status === 'warning'
                    ? 'border-amber-500/35 bg-amber-500/5'
                    : ''
              }
            >
              <div className="flex items-start gap-3">
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${ui.color}`} aria-hidden="true" />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-white">{item.rule}</p>
                    <div className="flex items-center gap-2">
                      {item.file && (
                        <span className="rounded bg-canvas px-2 py-0.5 font-mono text-[11px] text-slate-300">
                          {item.file}
                        </span>
                      )}
                      <Badge tone={ui.tone}>{ui.label}</Badge>
                    </div>
                  </div>
                  <p className="text-sm text-slate-200">{item.message}</p>
                  {item.explanation && (
                    <p className="text-xs leading-relaxed text-slate-400">{item.explanation}</p>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
