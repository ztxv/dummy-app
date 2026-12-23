import type { AdminOverview } from '../../../shared/types.js';
import { ErrorText } from '../components/ErrorText';
import { formatDate } from '../format';
import { useLoad } from '../hooks';

export function Admin() {
  const { data, error } = useLoad<AdminOverview>('/admin');

  if (!data) {
    return (
      <main className="page">
        {error ? <ErrorText message={error} /> : <p className="loading">Loading…</p>}
      </main>
    );
  }

  return (
    <main className="page">
      <h1>Admin</h1>
      <section className="panel">
        <h2>Users ({data.users.length})</h2>
        <table>
          <thead>
            <tr><th>Name</th><th>Email</th><th>Household</th><th>Role</th><th>Joined</th></tr>
          </thead>
          <tbody>
            {data.users.map((u) => (
              <tr key={u.id}>
                <td data-label="Name">{u.name}</td>
                <td data-label="Email">{u.email}</td>
                <td data-label="Household">{u.householdName ?? 'None'}</td>
                <td data-label="Role">{u.isAdmin ? 'Admin' : 'Member'}</td>
                <td data-label="Joined">{formatDate(u.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="panel">
        <h2>Households ({data.households.length})</h2>
        <table>
          <thead>
            <tr><th>Name</th><th>Members</th><th>Expenses</th><th>Invite code</th><th>Created</th></tr>
          </thead>
          <tbody>
            {data.households.map((h) => (
              <tr key={h.id}>
                <td data-label="Name">{h.name}</td>
                <td data-label="Members">{h.memberNames.join(', ') || 'Nobody'}</td>
                <td data-label="Expenses">{h.expenseCount}</td>
                <td data-label="Invite code"><code>{h.inviteCode}</code></td>
                <td data-label="Created">{formatDate(h.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
