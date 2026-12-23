import type { Me } from '../../../shared/types.js';
import { useState } from 'react';
import { api } from '../api';
import { useAuth, useMe } from '../auth';
import { ErrorText } from '../components/ErrorText';
import { Field } from '../components/Field';
import { firstName } from '../format';
import { useAction } from '../hooks';

export function HouseholdSetup() {
  const { user } = useMe();
  const { setMe } = useAuth();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const create = useAction(async () => setMe(await api<Me>('POST', '/households', { name })));
  const join = useAction(async () => setMe(await api<Me>('POST', '/households/join', { code })));

  return (
    <main className="page">
      <h1>Hi {firstName(user.name)}. Where do you live?</h1>
      <p className="lead">Join your roommates’ household, or start one and invite them.</p>
      <div className="two-up">
        <form className="panel" onSubmit={join.run}>
          <h2>Join with a code</h2>
          <Field label="Invite code" required autoCapitalize="characters" autoComplete="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} hint="Ask a roommate. It’s on their home screen." />
          <ErrorText message={join.error} />
          <button className="button block" disabled={join.busy}>Join household</button>
        </form>
        <form className="panel" onSubmit={create.run}>
          <h2>Start a household</h2>
          <Field label="Household name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} hint="Your street or a nickname works." />
          <ErrorText message={create.error} />
          <button className="button secondary block" disabled={create.busy}>Create household</button>
        </form>
      </div>
    </main>
  );
}
