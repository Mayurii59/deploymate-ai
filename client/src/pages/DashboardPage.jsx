import { CheckCircle2, FileCode2, FolderGit2, FolderPlus, PlayCircle, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { RecentAnalysesTable } from '../components/dashboard/RecentAnalysesTable';
import { StatCard } from '../components/dashboard/StatCard';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { DemoModeBanner } from '../components/ui/DemoModeBanner';
import { Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';

export function DashboardPage() {
  const { user, aiMode } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalAnalyses: 0,
    successfulAnalyses: 0,
    filesGenerated: 0,
    demoCount: 0,
  });
  const [recentAnalyses, setRecentAnalyses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isStartingDemo, setIsStartingDemo] = useState(false);
  const [error, setError] = useState('');

  const handleTryDemo = async () => {
    setIsStartingDemo(true);
    try {
      const data = await apiRequest('/analyses/demo', { method: 'POST' });
      showToast(
        data.reused
          ? 'Opened your existing built-in MERN demo analysis.'
          : 'Created built-in MERN demo analysis ready for review.',
        'info'
      );
      navigate(`/analyses/${data.analysis._id}`);
    } catch (err) {
      showToast(err.message || 'Could not launch demo analysis.', 'error');
    } finally {
      setIsStartingDemo(false);
    }
  };

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const data = await apiRequest('/analyses');
        if (!active) return;
        setStats(data.stats || { totalAnalyses: 0, successfulAnalyses: 0, filesGenerated: 0 });
        setRecentAnalyses((data.analyses || []).slice(0, 5));
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Could not load dashboard metrics.');
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Welcome back, {user?.name || 'Developer'}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track repository analyses and launch new DevOps workflows.
          </p>
        </div>
        <DemoModeBanner aiMode={aiMode} compact />
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      {/* Summary metrics */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((idx) => (
            <Card key={idx} className="space-y-3">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-8 w-16" />
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Total Analyses"
            value={stats.totalAnalyses}
            icon={FolderGit2}
            helper="Public GitHub repos inspected"
          />
          <StatCard
            label="Successful Analyses"
            value={stats.successfulAnalyses}
            icon={CheckCircle2}
            helper="Ready/approved (excludes demo)"
          />
          <StatCard
            label="Files Generated"
            value={stats.filesGenerated}
            icon={FileCode2}
            helper="Docker, Compose, env & CI/CD (excludes demo)"
          />
        </div>
      )}

      {/* Quick actions */}
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white">Quick Actions</h2>
          <p className="mt-0.5 text-sm text-slate-400">
            Start a live GitHub repository analysis or diagnose a deployment error.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/analyses/new">
            <Button>
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
              New Analysis
            </Button>
          </Link>
          <Button variant="secondary" onClick={handleTryDemo} isLoading={isStartingDemo}>
            <PlayCircle className="h-4 w-4" aria-hidden="true" />
            Try Demo Analysis
          </Button>
          <Link to="/troubleshoot">
            <Button variant="secondary">
              <Wrench className="h-4 w-4" aria-hidden="true" />
              Troubleshoot Log
            </Button>
          </Link>
        </div>
      </Card>

      {/* Recent analyses */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Recent Analyses</h2>
          <Link to="/history" className="text-xs font-medium text-accent hover:text-accent-hover">
            View all history
          </Link>
        </div>
        {isLoading ? (
          <Card className="space-y-3">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-2/3" />
          </Card>
        ) : (
          <RecentAnalysesTable analyses={recentAnalyses} />
        )}
      </section>
    </div>
  );
}
