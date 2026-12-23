import type { Me } from '../../../shared/types.js';
import { useState } from 'react';
import { api } from '../api';
import { useAuth, useMe } from '../auth';
import { ErrorText } from '../components/ErrorText';
import { Field } from '../components/Field';
import { useAction } from '../hooks';

export function Settings() {
  const { user } = useMe();
  const { setMe } = useAuth();
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [saved, setSaved] = useState(false);
  const save = useAction(async () => {
    setSaved(false);
    const me = await api<Me>('PATCH', '/me', { name, email });
    setMe(me);
    setName(me.user.name);
    setEmail(me.user.email);
    setSaved(true);
  });

  return (
    <main className="narrow">
      <h1>Settings</h1>
      <form className="panel" onSubmit={save.run}>
        <Field label="Your name" required maxLength={60} autoComplete="name" value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} />
        <Field label="Email" type="email" required autoComplete="email" hint="You log in with this." value={email} onChange={(e) => { setEmail(e.target.value); setSaved(false); }} />
        <ErrorText message={save.error} />
        <button className="button" disabled={save.busy}>Save changes</button>
        <p className="saved" role="status">{saved ? 'Changes saved.' : ''}</p>
      </form>
    </main>
  );
}
