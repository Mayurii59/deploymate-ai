const TONES = {
  neutral: 'bg-elevated text-slate-300 border-border',
  accent: 'bg-accent-muted text-accent border-accent/35',
  success: 'bg-emerald-500/12 text-emerald-300 border-emerald-500/35',
  warning: 'bg-amber-500/12 text-amber-300 border-amber-500/35',
  danger: 'bg-rose-500/12 text-rose-300 border-rose-500/35',
};

export function Badge({ children, tone = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONES[tone] || TONES.neutral} ${className}`}
    >
      {children}
    </span>
  );
}
