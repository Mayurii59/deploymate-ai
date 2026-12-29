import { CheckCircle2, Info, LogOut, Save, UserCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { DemoModeBanner } from '../components/ui/DemoModeBanner';
import { Input } from '../components/ui/Input';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const SUPPORTED_STACKS = [
  'React + Vite',
  'Node.js / Express',
  'MERN (Client + Server)',
  'Python / FastAPI',
];

export function SettingsPage() {
  const { user, aiMode, aiConfigured, updateProfileName, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(user?.name || '');
  const [nameError, setNameError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setDisplayName(user?.name || '');
  }, [user?.name]);

  const handleSaveName = async (e) => {
    e.preventDefault();
    const trimmed = displayName.trim();
    if (trimmed.length < 2 || trimmed.length > 80) {
      setNameError('Display name must be between 2 and 80 characters.');
      return;
    }

    setNameError('');
    setIsSaving(true);
    try {
      await updateProfileName(trimmed);
      showToast('Display name updated.', 'success');
    } catch (err) {
      setNameError(err.message || 'Could not update display name.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage your account profile and review the active engine and MVP limitations.
        </p>
      </div>

      {/* Account */}
      <Card className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-muted text-accent">
            <UserCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-base font-semibold text-white">{user?.name}</p>
            <p className="text-sm text-slate-400">{user?.email}</p>
          </div>
        </div>

        <form onSubmit={handleSaveName} className="space-y-3 border-t border-border pt-4" noValidate>
          <Input
            label="Display name"
            id="settings-name"
            name="name"
            type="text"
            value={displayName}
            onChange={(e) => {
              setDisplayName(e.target.value);
              if (nameError) setNameError('');
            }}
            error={nameError}
            helperText="Email changes and password updates are planned as future work."
          />
          <Button type="submit" size="sm" isLoading={isSaving}>
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Save Name
          </Button>
        </form>
      </Card>

      {/* AI Engine Status */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">AI Engine Status</h2>
          <Badge tone={aiConfigured ? 'success' : 'accent'}>
            {aiConfigured ? 'Gemini configured' : 'Demo / template mode'}
          </Badge>
        </div>
        <DemoModeBanner aiMode={aiMode} />
        <p className="text-xs leading-relaxed text-slate-400">
          API keys are never requested, displayed, or stored in the browser or database. To enable
          Gemini-enhanced wording, set <code className="font-mono text-slate-200">GEMINI_API_KEY</code>{' '}
          inside <code className="font-mono text-slate-200">server/.env</code> and restart the backend.
        </p>
      </Card>

      {/* Supported stacks & MVP limits */}
      <Card className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
          <Info className="h-4 w-4 text-accent" aria-hidden="true" />
          Supported Stacks &amp; MVP Scope
        </h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {SUPPORTED_STACKS.map((stack) => (
            <div key={stack} className="flex items-center gap-2 text-sm text-slate-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>{stack}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-400">
          Only <strong className="text-slate-200">public GitHub repositories</strong> are supported
          in the MVP. Private repository OAuth, Kubernetes, and automatic cloud deployment are out of
          scope for this version.
        </p>
      </Card>

      {/* Session */}
      <Card>
        <Button variant="danger" onClick={handleLogout}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Log out
        </Button>
      </Card>
    </div>
  );
}
