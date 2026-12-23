import type { Me } from '../../shared/types.js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiError, setSessionLostHandler } from './api';

interface Auth {
  /** `undefined` while we are still asking the server, `null` when logged out. */
  me: Me | null | undefined;
  setMe: (me: Me | null) => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setError('');
    try {
      setMe(await api<Me>('GET', '/me'));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setMe(null);
      else setError(e instanceof Error ? e.message : 'Something went wrong.');
    }
  }, []);

  useEffect(() => {
    setSessionLostHandler(() => setMe(null));
    void refresh();
  }, [refresh]);

  const value = useMemo(() => ({ me, setMe, refresh }), [me, refresh]);

  if (error) {
    return (
      <main className="narrow">
        <p className="error" role="alert">{error}</p>
        <button className="button" onClick={() => void refresh()}>Try again</button>
      </main>
    );
  }
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth needs an AuthProvider');
  return auth;
}

/** For pages that are only ever shown to someone who is logged in. */
export function useMe(): Me {
  const { me } = useAuth();
  if (!me) throw new Error('useMe needs a logged-in user');
  return me;
}
