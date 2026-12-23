import { formatCents } from '../../../shared/money.js';
import type { Dashboard, Debt, Expense, Household, Payment } from '../../../shared/types.js';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api';
import { useMe } from '../auth';
import { ConfirmButton } from '../components/ConfirmButton';
import { ErrorText } from '../components/ErrorText';
import { capitalize, formatDate, namer } from '../format';
import { useAction, useLoad } from '../hooks';

type Name = (userId: number) => string;

export function Home() {
  const { user, household } = useMe();
  const { data, error, reload } = useLoad<Dashboard>('/dashboard');

  if (!data) {
    return (
      <main className="page">
        {error ? <ErrorText message={error} /> : <p className="loading">Loading your tab…</p>}
      </main>
    );
  }

  const name = namer(data.members, user.id);

  return (
    <main className="page home">
      <Tab household={household!} data={data} name={name} myId={user.id} reload={reload} />
      <section className="expenses" aria-labelledby="expenses-heading">
        <div className="section-head">
          <h2 id="expenses-heading">Expenses</h2>
          <Link to="/expenses/new" className="button">Add expense</Link>
        </div>
        <ErrorText message={error} />
        {data.expenses.length === 0 ? (
          <p className="empty">Nothing on the tab yet. Add the first thing someone paid for.</p>
        ) : (
          <ul className="expense-list">
            {data.expenses.map((e) => <ExpenseRow key={e.id} expense={e} name={name} myId={user.id} />)}
          </ul>
        )}
      </section>
    </main>
  );
}

/** What the expense means for you: money you are due back, or your part of it. */
function yourStake(expense: Expense, myId: number) {
  const mine = expense.shares.find((s) => s.userId === myId)?.shareCents ?? 0;
  if (expense.paidBy === myId) {
    const lent = expense.amountCents - mine;
    return lent ? { text: `you lent ${formatCents(lent)}`, tone: 'owed' } : { text: 'just yours', tone: 'quiet' };
  }
  return mine ? { text: `your share ${formatCents(mine)}`, tone: 'owe' } : { text: 'not yours', tone: 'quiet' };
}

function ExpenseRow({ expense, name, myId }: { expense: Expense; name: Name; myId: number }) {
  const stake = yourStake(expense, myId);
  const ways = expense.shares.length === 1 ? `for ${name(expense.shares[0]!.userId)}` : `split ${expense.shares.length} ways`;

  return (
    <li>
      <Link to={`/expenses/${expense.id}`} className="expense-row">
        <span className="expense-what">
          <strong>{expense.description}</strong>
          <span className="meta">
            {capitalize(name(expense.paidBy))} paid on {formatDate(expense.createdAt)}, {ways}
          </span>
          {expense.noteCount > 0 && (
            <span className="notes-count">{expense.noteCount === 1 ? '1 note' : `${expense.noteCount} notes`}</span>
          )}
        </span>
        <span className="expense-money">
          <span className="amount">{formatCents(expense.amountCents)}</span>
          <span className={`meta ${stake.tone}`}>{stake.text}</span>
        </span>
      </Link>
    </li>
  );
}

interface TabProps {
  household: Household;
  data: Dashboard;
  name: Name;
  myId: number;
  reload: () => Promise<void>;
}

/** The running tab: your bottom line, then every debt in the house. */
function Tab({ household, data, name, myId, reload }: TabProps) {
  const mine = data.debts.filter((d) => d.fromUserId === myId || d.toUserId === myId);
  const others = data.debts.filter((d) => !mine.includes(d));
  const net = mine.reduce((sum, d) => sum + (d.toUserId === myId ? d.amountCents : -d.amountCents), 0);

  // Both directions can cancel out while there are still debts to clear.
  const headline =
    net > 0 ? 'You’re owed' : net < 0 ? 'You owe' : mine.length ? 'You break even' : 'You’re all square';

  return (
    <aside className="slip tab" aria-label="Who owes who">
      <div className="slip-paper">
        <h1 className="tab-title">{household.name}</h1>
        <p className="meta">{data.members.map((m) => name(m.id)).map(capitalize).join(', ')}</p>

        <p className={`bottom-line ${net > 0 ? 'owed' : net < 0 ? 'owe' : ''}`}>
          <span>{headline}</span>
          {net !== 0 && <span className="big"><mark>{formatCents(Math.abs(net))}</mark></span>}
        </p>

        {mine.length > 0 && (
          <ul className="lines">
            {mine.map((d) => <DebtLine key={`${d.fromUserId}-${d.toUserId}`} debt={d} name={name} myId={myId} reload={reload} />)}
          </ul>
        )}

        {others.length > 0 && (
          <>
            <h2 className="slip-heading">Between your roommates</h2>
            <ul className="lines">
              {others.map((d) => <DebtLine key={`${d.fromUserId}-${d.toUserId}`} debt={d} name={name} myId={myId} reload={reload} />)}
            </ul>
          </>
        )}

        {data.payments.length > 0 && <PaymentHistory payments={data.payments} name={name} myId={myId} reload={reload} />}

        <InviteCode code={household.inviteCode} />
      </div>
    </aside>
  );
}

function DebtLine({ debt, name, myId, reload }: { debt: Debt; name: Name; myId: number; reload: () => Promise<void> }) {
  const involved = debt.fromUserId === myId || debt.toUserId === myId;
  const pay = useAction(async () => {
    try {
      await api('POST', '/payments', debt);
    } finally {
      await reload();
    }
  });
  const verb = debt.fromUserId === myId ? 'owe' : 'owes';

  return (
    <li>
      <div className="line">
        <span>{capitalize(name(debt.fromUserId))} {verb} {name(debt.toUserId)}</span>
        <span className="amount">{formatCents(debt.amountCents)}</span>
      </div>
      {involved && (
        <ConfirmButton
          className="button small secondary"
          label="Mark as paid"
          confirmLabel={`Yes, ${formatCents(debt.amountCents)} was paid`}
          disabled={pay.busy}
          onConfirm={() => void pay.run()}
        />
      )}
      <ErrorText message={pay.error} />
    </li>
  );
}

function PaymentHistory({ payments, name, myId, reload }: { payments: Payment[]; name: Name; myId: number; reload: () => Promise<void> }) {
  return (
    <details className="history">
      <summary>Payments made ({payments.length})</summary>
      <ul className="lines">
        {payments.map((p) => <PaymentLine key={p.id} payment={p} name={name} myId={myId} reload={reload} />)}
      </ul>
    </details>
  );
}

function PaymentLine({ payment, name, myId, reload }: { payment: Payment; name: Name; myId: number; reload: () => Promise<void> }) {
  const undo = useAction(async () => {
    await api('DELETE', `/payments/${payment.id}`);
    await reload();
  });

  return (
    <li>
      <div className="line">
        <span>
          {capitalize(name(payment.fromUserId))} paid {name(payment.toUserId)}
          <span className="meta"> on {formatDate(payment.createdAt)}</span>
        </span>
        <span className="amount">{formatCents(payment.amountCents)}</span>
      </div>
      {(payment.fromUserId === myId || payment.toUserId === myId) && (
        <ConfirmButton className="link" label="Undo" confirmLabel="Yes, undo this payment" disabled={undo.busy} onConfirm={() => void undo.run()} />
      )}
      <ErrorText message={undo.error} />
    </li>
  );
}

function InviteCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = useAction(async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
  });

  return (
    <div className="invite">
      <h2 className="slip-heading">Invite a roommate</h2>
      <p>They sign up, then enter this code.</p>
      <div className="line">
        <code>{code}</code>
        <button type="button" className="button small secondary" onClick={() => void copy.run()}>
          {copied ? 'Copied' : 'Copy code'}
        </button>
      </div>
      <ErrorText message={copy.error && 'Couldn’t copy. Select the code and copy it yourself.'} />
    </div>
  );
}
