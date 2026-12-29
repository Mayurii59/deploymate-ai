import { Cpu, Sparkles } from 'lucide-react';

export function DemoModeBanner({ aiMode = 'demo', compact = false }) {
  if (aiMode === 'gemini') {
    return (
      <div
        className={`inline-flex items-center gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-emerald-200 ${
          compact ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-2 text-xs sm:text-sm'
        }`}
      >
        <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
        <span className="font-medium">Gemini AI enabled</span>
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-lg border border-accent/35 bg-accent-muted text-sky-200 ${
        compact ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-2 text-xs sm:text-sm'
      }`}
    >
      <Cpu className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
      <span className="font-medium">Demo mode: template engine</span>
      {!compact && (
        <span className="hidden text-sky-200/75 sm:inline">
          — deterministic templates &amp; rule-based analysis active
        </span>
      )}
    </div>
  );
}
