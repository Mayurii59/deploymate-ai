import { CheckCircle2, Github, Play } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { DemoModeBanner } from '../components/ui/DemoModeBanner';
import { Input } from '../components/ui/Input';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';
import { validateGithubUrl } from '../utils/validateGithubUrl';

const SUPPORTED_STACKS = [
  { name: 'React + Vite', detail: 'Detects vite build script, dist output, and VITE_* env names.' },
  { name: 'Node.js / Express', detail: 'Reads start scripts, main entry, port, and process.env names.' },
  { name: 'MERN (Client + Server)', detail: 'Supports client/frontend + server/backend monorepos.' },
  { name: 'Python / FastAPI', detail: 'Reads requirements.txt or pyproject.toml and uvicorn entry.' },
];

export function NewAnalysisPage() {
  const { aiMode } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [repoUrl, setRepoUrl] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validateGithubUrl(repoUrl);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      const data = await apiRequest('/analyses', {
        method: 'POST',
        body: JSON.stringify({ repoUrl: repoUrl.trim() }),
      });
      showToast('Planner started repository analysis.', 'success');
      navigate(`/analyses/${data.analysis._id}`);
    } catch (err) {
      setError(err.message || 'Could not start repository analysis.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">New Analysis</h1>
          <p className="mt-1 text-sm text-slate-400">
            Paste a public GitHub repository URL. DeployMate AI will detect the stack, commands,
            port, and environment-variable names.
          </p>
        </div>
        <DemoModeBanner aiMode={aiMode} compact />
      </div>

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label="Public GitHub Repository URL"
            id="repo-url"
            name="repoUrl"
            type="url"
            placeholder="https://github.com/owner/repository"
            helperText="Only public github.com repositories are supported. Secret values are never read or stored."
            value={repoUrl}
            onChange={(e) => {
              setRepoUrl(e.target.value);
              if (error) setError('');
            }}
            error={error}
            required
          />

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button type="submit" isLoading={isSubmitting}>
              <Play className="h-4 w-4" aria-hidden="true" />
              Analyse Repository
            </Button>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
              <Github className="h-3.5 w-3.5" aria-hidden="true" />
              Read-only via GitHub REST API
            </span>
          </div>
        </form>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
          Supported MVP Stacks
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {SUPPORTED_STACKS.map((stack) => (
            <div
              key={stack.name}
              className="flex items-start gap-2.5 rounded-lg border border-border bg-canvas/70 p-3.5"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-white">{stack.name}</p>
                <p className="mt-0.5 text-xs text-slate-400">{stack.detail}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-400">
          If a repository uses an unsupported stack, DeployMate AI stops clearly and explains why
          instead of generating incorrect files.
        </p>
      </Card>
    </div>
  );
}
