import { Navigate, Route, Routes } from 'react-router';
import { useAuth } from './auth';
import { Layout } from './components/Layout';
import { AddExpense } from './pages/AddExpense';
import { Admin } from './pages/Admin';
import { LogIn, SignUp } from './pages/AuthPages';
import { ExpensePage } from './pages/ExpensePage';
import { Home } from './pages/Home';
import { HouseholdSetup } from './pages/HouseholdSetup';
import { Settings } from './pages/Settings';

export function App() {
  const { me } = useAuth();

  if (me === undefined) return <p className="loading">Loading…</p>;

  if (me === null) {
    return (
      <Routes>
        <Route path="/login" element={<LogIn />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  const { user, household } = me;
  // Without a household there is nothing to show but the way into one. Admins go to their page instead.
  const noHousehold = user.isAdmin ? <Navigate to="/admin" replace /> : <HouseholdSetup />;

  return (
    <Layout>
      <Routes>
        <Route path="/" element={household ? <Home /> : noHousehold} />
        <Route path="/expenses/new" element={household ? <AddExpense /> : <Navigate to="/" replace />} />
        <Route path="/expenses/:id" element={household ? <ExpensePage /> : <Navigate to="/" replace />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/admin" element={user.isAdmin ? <Admin /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
