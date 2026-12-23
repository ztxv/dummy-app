import type { Me } from '../../../shared/types.js';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api';
import { useAuth } from '../auth';
import { ErrorText } from '../components/ErrorText';
import { Field } from '../components/Field';
import { useAction } from '../hooks';

function AuthSlip({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="auth">
      <div className="auth-intro">
        <p className="wordmark large">
          <img src="/favicon.svg" alt="" width="40" height="40" />
          TabSplit
        </p>
        <p className="tagline">Split bills with your roommates, down to the cent.</p>
      </div>
      <div className="slip">
        <div className="slip-paper">
          <h1>{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}

export function LogIn() {
  const { setMe } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const login = useAction(async () => {
    const me = await api<Me>('POST', '/auth/login', { email, password });
    navigate('/', { replace: true });
    setMe(me);
  });

  return (
    <AuthSlip title="Log in">
      <form onSubmit={login.run}>
        <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <ErrorText message={login.error} />
        <button className="button block" disabled={login.busy}>Log in</button>
      </form>
      <p className="switch">New here? <Link to="/signup">Create an account</Link></p>
    </AuthSlip>
  );
}

export function SignUp() {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const signup = useAction(async () => {
    await api('POST', '/auth/signup', { name, email, password });
    navigate('/', { replace: true });
    await refresh();
  });

  return (
    <AuthSlip title="Create your account">
      <form onSubmit={signup.run}>
        <Field label="Your name" autoComplete="name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" type="password" autoComplete="new-password" required minLength={8} hint="At least 8 characters." value={password} onChange={(e) => setPassword(e.target.value)} />
        <ErrorText message={signup.error} />
        <button className="button block" disabled={signup.busy}>Create account</button>
      </form>
      <p className="switch">Already have one? <Link to="/login">Log in</Link></p>
    </AuthSlip>
  );
}
