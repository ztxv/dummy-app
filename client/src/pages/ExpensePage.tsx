import { formatCents } from '../../../shared/money.js';
import type { ExpenseDetail } from '../../../shared/types.js';
import { useId, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api';
import { useMe } from '../auth';
import { ConfirmButton } from '../components/ConfirmButton';
import { ErrorText } from '../components/ErrorText';
import { capitalize, formatDate, namer } from '../format';
import { useAction, useLoad } from '../hooks';

export function ExpensePage() {
  const { id } = useParams();
  const { user } = useMe();
  const navigate = useNavigate();
  const noteId = useId();
  const [note, setNote] = useState('');
  const path = `/expenses/${encodeURIComponent(id!)}`;
  const { data, error, reload } = useLoad<ExpenseDetail>(path);

  const addNote = useAction(async () => {
    await api('POST', `${path}/notes`, { body: note });
    setNote('');
    await reload();
  });
  const remove = useAction(async () => {
    await api('DELETE', path);
    navigate('/');
  });

  if (!data) {
    return (
      <main className="narrow">
        <Link to="/" className="back">Back to home</Link>
        {error ? <ErrorText message={error} /> : <p className="loading">Loading…</p>}
      </main>
    );
  }

  const { expense, notes, members } = data;
  const name = namer(members, user.id);
  const canDelete = expense.paidBy === user.id || expense.createdBy === user.id;

  return (
    <main className="narrow">
      <Link to="/" className="back">Back to home</Link>
      <div className="panel">
        <h1>{expense.description}</h1>
        <p className="big">{formatCents(expense.amountCents)}</p>
        <p className="meta">{capitalize(name(expense.paidBy))} paid on {formatDate(expense.createdAt)}</p>
        <h2>Split</h2>
        <ul className="lines">
          {expense.shares.map((s) => (
            <li key={s.userId} className="line">
              <span>{capitalize(name(s.userId))}</span>
              <span className="amount">{formatCents(s.shareCents)}</span>
            </li>
          ))}
        </ul>
      </div>

      <section className="panel" aria-labelledby="notes-heading">
        <h2 id="notes-heading">Notes</h2>
        {notes.length === 0 ? (
          <p className="meta">No notes yet.</p>
        ) : (
          <ul className="note-list">
            {notes.map((n) => (
              <li key={n.id}>
                <p className="meta">{n.userId === user.id ? 'You' : n.authorName}, {formatDate(n.createdAt)}</p>
                <p className="note-body">{n.body}</p>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={addNote.run}>
          <div className="field">
            <label htmlFor={noteId}>Add a note</label>
            <textarea id={noteId} required maxLength={500} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <ErrorText message={addNote.error} />
          <button className="button" disabled={addNote.busy}>Save note</button>
        </form>
      </section>

      {canDelete && (
        <>
          <ConfirmButton className="link danger" label="Delete expense" confirmLabel="Yes, delete it and its notes" disabled={remove.busy} onConfirm={() => void remove.run()} />
          <ErrorText message={remove.error} />
        </>
      )}
    </main>
  );
}
