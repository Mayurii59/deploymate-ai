import { CheckCircle2, Circle, Loader2, MinusCircle, XCircle } from 'lucide-react';
import { Badge } from '../ui/Badge';

const STEP_UI = {
  pending: {
    icon: Circle,
    iconClass: 'text-slate-500',
    badgeTone: 'neutral',
    label: 'Pending',
  },
  running: {
    icon: Loader2,
    iconClass: 'text-accent animate-spin',
    badgeTone: 'accent',
    label: 'Running',
  },
  completed: {
    icon: CheckCircle2,
    iconClass: 'text-emerald-400',
    badgeTone: 'success',
    label: 'Completed',
  },
  failed: {
    icon: XCircle,
    iconClass: 'text-rose-400',
    badgeTone: 'danger',
    label: 'Failed',
  },
  skipped: {
    icon: MinusCircle,
    iconClass: 'text-slate-500',
    badgeTone: 'neutral',
    label: 'Skipped',
  },
};

export function AgentTimeline({ steps = [] }) {
  return (
    <ol className="space-y-3" aria-label="Agent workflow timeline">
      {steps.map((step, index) => {
        const ui = STEP_UI[step.status] || STEP_UI.pending;
        const Icon = ui.icon;
        const isLast = index === steps.length - 1;

        return (
          <li key={step.key} className="relative flex gap-3.5">
            {!isLast && (
              <span
                aria-hidden="true"
                className="absolute left-[13px] top-7 h-[calc(100%-0.5rem)] w-px bg-border"
              />
            )}

            <div className="relative z-10 mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-canvas">
              <Icon className={`h-4 w-4 ${ui.iconClass}`} aria-hidden="true" />
            </div>

            <div
              className={`flex-1 rounded-xl border px-4 py-3 transition ${
                step.status === 'running'
                  ? 'border-accent/45 bg-accent-muted/40'
                  : step.status === 'failed'
                    ? 'border-rose-500/40 bg-rose-500/5'
                    : 'border-border bg-canvas/70'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-white">{step.label}</p>
                <Badge tone={ui.badgeTone}>{ui.label}</Badge>
              </div>
              {step.message && <p className="mt-1 text-xs leading-relaxed text-slate-300">{step.message}</p>}
              {step.error && (
                <p role="alert" className="mt-1.5 text-xs leading-relaxed text-rose-300">
                  {step.error}
                </p>
              )}
              {step.status === 'pending' && !step.message && (
                <p className="mt-1 text-xs text-slate-500">Queued in planner workflow.</p>
              )}
              {step.status === 'skipped' && !step.message && (
                <p className="mt-1 text-xs text-slate-500">Skipped because an earlier step failed.</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
