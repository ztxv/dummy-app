import { formatCents, parseAmount, splitEvenly } from '../../../shared/money.js';
import type { Dashboard, Member } from '../../../shared/types.js';
import { useId, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api';
import { useMe } from '../auth';
import { ErrorText } from '../components/ErrorText';
import { Field } from '../components/Field';
import { useAction, useLoad } from '../hooks';

export function AddExpense() {
  const { data, error } = useLoad<Dashboard>('/dashboard');

  return (
    <main className="narrow">
      <Link to="/" className="back">Back to home</Link>
      <h1>Add an expense</h1>
      {data ? <ExpenseForm members={data.members} /> : <ErrorText message={error} />}
    </main>
  );
}

function ExpenseForm({ members }: { members: Member[] }) {
  const { user } = useMe();
  const navigate = useNavigate();
  const paidById = useId();
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState(user.id);
  const [splitBetween, setSplitBetween] = useState(() => members.map((m) => m.id));

  const save = useAction(async () => {
    await api('POST', '/expenses', { description, amount, paidBy, splitBetween });
    navigate('/');
  });

  const cents = parseAmount(amount);
  const shares = cents && splitBetween.length ? splitEvenly(cents, splitBetween.length) : null;
  const preview = !shares
    ? ''
    : shares[0] === shares.at(-1)
      ? `${formatCents(shares[0]!)} each`
      : `${formatCents(shares.at(-1)!)} or ${formatCents(shares[0]!)} each, so it adds up exactly`;

  const toggle = (id: number) =>
    setSplitBetween((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const label = (m: Member) => (m.id === user.id ? `${m.name} (you)` : m.name);

  return (
    <form className="panel" onSubmit={save.run}>
      <Field label="What was it?" required maxLength={100} placeholder="Groceries" value={description} onChange={(e) => setDescription(e.target.value)} />
      <Field label="How much? (USD)" required inputMode="decimal" autoComplete="off" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <div className="field">
        <label htmlFor={paidById}>Who paid?</label>
        <select id={paidById} value={paidBy} onChange={(e) => setPaidBy(Number(e.target.value))}>
          {members.map((m) => <option key={m.id} value={m.id}>{label(m)}</option>)}
        </select>
      </div>
      <fieldset className="field">
        <legend>Split between</legend>
        <div className="choices">
          {members.map((m) => (
            <label key={m.id} className="choice">
              <input type="checkbox" checked={splitBetween.includes(m.id)} onChange={() => toggle(m.id)} />
              {label(m)}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="preview" aria-live="polite">{preview}</p>
      <ErrorText message={save.error} />
      <button className="button block" disabled={save.busy}>Save expense</button>
    </form>
  );
}
