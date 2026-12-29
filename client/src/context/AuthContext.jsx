import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [aiMode, setAiMode] = useState('demo');
  const [isLoading, setIsLoading] = useState(true);

  const fetchHealthMode = useCallback(async () => {
    try {
      const health = await apiRequest('/health');
      if (health?.aiMode) {
        setAiMode(health.aiMode);
      }
    } catch {
      // Keep default demo indicator until backend is reachable.
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function hydrateSession() {
      const token = getStoredToken();
      if (!token) {
        await fetchHealthMode();
        if (active) setIsLoading(false);
        return;
      }

      try {
        const data = await apiRequest('/auth/me');
        if (!active) return;
        setUser(data.user);
        setAiMode(data.aiMode || 'demo');
      } catch {
        setStoredToken(null);
        if (active) setUser(null);
        await fetchHealthMode();
      } finally {
        if (active) setIsLoading(false);
      }
    }

    hydrateSession();
    return () => {
      active = false;
    };
  }, [fetchHealthMode]);

  const register = useCallback(async ({ name, email, password }) => {
    const data = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    setStoredToken(data.token);
    setUser(data.user);
    setAiMode(data.aiMode || 'demo');
    return data.user;
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(data.token);
    setUser(data.user);
    setAiMode(data.aiMode || 'demo');
    return data.user;
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        aiMode,
        isAuthenticated: Boolean(user),
        isLoading,
        register,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
