import { BookOpen, CheckSquare, FileText } from 'lucide-react';
import { Card } from '../ui/Card';

export function ExplanationPanel({ explanation }) {
  if (!explanation || !explanation.summary) {
    return (
      <Card>
        <p className="text-sm text-slate-400">
          Plain-English explanation will appear once the Explanation step completes.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
          <BookOpen className="h-4 w-4 text-accent" aria-hidden="true" />
          Summary
        </h3>
        <p className="text-sm leading-relaxed text-slate-200">{explanation.summary}</p>
      </Card>

      {explanation.fileSummaries?.length > 0 && (
        <Card className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <FileText className="h-4 w-4 text-accent" aria-hidden="true" />
            What Each File Does
          </h3>
          <div className="divide-y divide-border/80">
            {explanation.fileSummaries.map((item) => (
              <div key={item.path} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                <span className="font-mono text-xs font-semibold text-accent">{item.path}</span>
                <p className="text-sm text-slate-300">{item.summary}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {explanation.nextSteps?.length > 0 && (
        <Card className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <CheckSquare className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Recommended Next Steps
          </h3>
          <ol className="space-y-2">
            {explanation.nextSteps.map((step, idx) => (
              <li key={`${idx}-${step.slice(0, 12)}`} className="flex items-start gap-2.5 text-sm text-slate-300">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-elevated font-mono text-[11px] text-accent">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  );
}
