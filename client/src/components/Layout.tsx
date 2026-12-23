import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { api } from '../api';
import { useAuth, useMe } from '../auth';
import { useAction } from '../hooks';
import { ErrorText } from './ErrorText';

export function Layout({ children }: { children: ReactNode }) {
  const { user, household } = useMe();
  const { setMe } = useAuth();
  const navigate = useNavigate();
  const logout = useAction(async () => {
    await api('POST', '/auth/logout');
    navigate('/login');
    setMe(null);
  });

  return (
    <>
      <header className="topbar">
        <Link to="/" className="wordmark">
          <img src="/favicon.svg" alt="" width="26" height="26" />
          TabSplit
        </Link>
        <nav aria-label="Main">
          {(household || !user.isAdmin) && <NavLink to="/" end>Home</NavLink>}
          <NavLink to="/settings">Settings</NavLink>
          {user.isAdmin && <NavLink to="/admin">Admin</NavLink>}
          <button type="button" className="link" onClick={() => void logout.run()} disabled={logout.busy}>
            Log out
          </button>
        </nav>
      </header>
      <ErrorText message={logout.error} />
      {children}
    </>
  );
}
