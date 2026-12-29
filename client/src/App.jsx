import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AnalysisResultPage } from './pages/AnalysisResultPage';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { NewAnalysisPage } from './pages/NewAnalysisPage';
import { PhasePlaceholderPage } from './pages/PhasePlaceholderPage';
import { RegisterPage } from './pages/RegisterPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route
              element={
                <ProtectedRoute>
                  <AppShell />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/analyses/new" element={<NewAnalysisPage />} />
              <Route path="/analyses/:id" element={<AnalysisResultPage />} />
              <Route
                path="/troubleshoot"
                element={
                  <PhasePlaceholderPage
                    title="Troubleshooting"
                    phase="Phase 4"
                    description="Paste a failed build or deployment log to get the root cause and fix."
                  />
                }
              />
              <Route
                path="/history"
                element={
                  <PhasePlaceholderPage
                    title="History"
                    phase="Phase 4"
                    description="Browse and reopen your previous repository analyses."
                  />
                }
              />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
