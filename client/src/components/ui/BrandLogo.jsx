import { Terminal } from 'lucide-react';
import { Link } from 'react-router-dom';

export function BrandLogo({ to = '/', compact = false }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-2.5 rounded-md focus-visible:ring-offset-surface"
      aria-label="DeployMate AI home"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-accent/40 bg-accent-muted text-accent">
        <Terminal className="h-4 w-4" aria-hidden="true" />
      </span>
      {!compact && (
        <span className="text-base font-semibold tracking-tight text-white">
          DeployMate <span className="text-accent">AI</span>
        </span>
      )}
    </Link>
  );
}
