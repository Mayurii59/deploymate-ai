import { LogOut, UserCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { DemoModeBanner } from '../components/ui/DemoModeBanner';
import { useAuth } from '../context/AuthContext';

export function SettingsPage() {
  const { user, aiMode, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-400">
          View your account profile and active analysis engine.
        </p>
      </div>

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

        <div className="border-t border-border pt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            AI Engine Status
          </p>
          <DemoModeBanner aiMode={aiMode} />
          {aiMode !== 'gemini' && (
            <p className="mt-2 text-xs text-slate-400">
              Add <code className="font-mono text-slate-200">GEMINI_API_KEY</code> to{' '}
              <code className="font-mono text-slate-200">server/.env</code> and restart the backend
              to enable Gemini-enhanced explanations and troubleshooting.
            </p>
          )}
        </div>

        <div className="border-t border-border pt-4">
          <Button variant="danger" onClick={handleLogout}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Log out
          </Button>
        </div>
      </Card>
    </div>
  );
}
