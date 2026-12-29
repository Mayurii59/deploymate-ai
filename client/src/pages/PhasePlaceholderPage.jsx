import { Clock } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';

export function PhasePlaceholderPage({ title, phase, description }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
        <p className="mt-1 text-sm text-slate-400">{description}</p>
      </div>
      <EmptyState
        icon={Clock}
        title={`Scheduled for ${phase}`}
        description="This workspace route is wired into the protected sidebar and will be implemented in its upcoming build phase."
      />
    </div>
  );
}
