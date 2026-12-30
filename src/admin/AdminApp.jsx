import './admin.css';
import { LogOut } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router';
import { Button, Field, LoadError, Logo, Tabs, useToast } from '../components/ui.jsx';
import { api, post } from '../lib/api.js';
import { useCompactHeader, useTitle } from '../lib/hooks.js';
import { AuthShell, useForm } from '../pages/Auth.jsx';
import AuditLog from './AuditLog.jsx';
import Integrations from './Integrations.jsx';
import Overview from './Overview.jsx';
import Team from './Team.jsx';
import { AdminContext } from './shared.jsx';
import Users from './Users.jsx';

const SECTIONS = [
  { path: '', label: 'Overview', permission: 'overview.read', page: Overview },
  { path: 'users', label: 'Users', permission: 'users.read', page: Users },
  { path: 'integrations', label: 'Integrations', permission: 'integrations.read', page: Integrations },
  { path: 'team', label: 'Team', permission: 'team.manage', page: Team },
  { path: 'audit', label: 'Audit log', permission: 'audit.read', page: AuditLog },
];

function SignIn({ onDone }) {
  useTitle('Admin sign in');
  const { bind, busy, onSubmit, general } = useForm({ email: '', password: '' }, async (form) => onDone((await post('/admin/login', form)).admin));
  return (
    <AuthShell title="Admin sign in" suffix="Admin">
      <form className="stack" onSubmit={onSubmit}>
        <Field label="Email" type="email" required autoComplete="email" {...bind('email')} />
        <Field label="Password" type="password" required autoComplete="current-password" {...bind('password')} />
        {general}
        <Button type="submit" block busy={busy}>Sign in</Button>
      </form>
    </AuthShell>
  );
}

function ChoosePassword({ onDone }) {
  useTitle('Choose a password');
  const { bind, busy, onSubmit, general } = useForm({ current: '', password: '' }, async (form) => onDone((await post('/admin/password', form)).admin));
  return (
    <AuthShell title="Choose your own password" intro="The temporary password only works until you do this." suffix="Admin">
      <form className="stack" onSubmit={onSubmit}>
        <Field label="Temporary password" type="password" required autoComplete="current-password" {...bind('current')} />
        <Field label="New password" type="password" required minLength={10} maxLength={72} autoComplete="new-password" help="At least 10 characters" {...bind('password')} />
        {general}
        <Button type="submit" block busy={busy}>Save password</Button>
      </form>
    </AuthShell>
  );
}

export default function AdminApp() {
  const [admin, setAdmin] = useState(undefined);
  const [error, setError] = useState(null);
  const { pathname } = useLocation();
  const compact = useCompactHeader();
  const toast = useToast();

  const load = () => {
    setError(null);
    api('/admin/me').then((data) => setAdmin(data.admin), (failure) => (failure.status === 401 ? setAdmin(null) : setError(failure)));
  };
  useEffect(load, []);
  useEffect(() => {
    const onSignedOut = (event) => event.detail === 'admin' && setAdmin(null);
    window.addEventListener('signed-out', onSignedOut);
    return () => window.removeEventListener('signed-out', onSignedOut);
  }, []);
  const context = useMemo(() => ({ admin, can: (permission) => Boolean(admin?.permissions.includes(permission)) }), [admin]);

  if (error) return <main className="page narrow"><LoadError error={error} onRetry={load} /></main>;
  if (admin === undefined) return null;
  if (!admin) return <SignIn onDone={setAdmin} />;
  if (admin.mustChangePassword) return <ChoosePassword onDone={setAdmin} />;

  const sections = SECTIONS.filter((section) => context.can(section.permission));
  const signOut = () => post('/admin/logout').then(() => setAdmin(null), (failure) => toast(failure.message, 'bad'));
  return (
    <AdminContext value={context}>
      <header className={`topbar admin-bar ${compact ? 'compact' : ''}`}>
        <div className="topbar-inner">
          <Logo to="/admin" suffix="Admin" />
          <Tabs label="Admin" active={pathname}>
            {sections.map(({ path, label }) => <NavLink key={path} to={`/admin${path && `/${path}`}`} end={!path}>{label}</NavLink>)}
          </Tabs>
          <div className="topbar-end">
            <span className="signed-in"><strong>{admin.name}</strong><span className="muted small">{admin.roleLabel}</span></span>
            <button type="button" className="icon-btn" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={19} /></button>
          </div>
        </div>
      </header>
      <main className="page">
        <Routes>
          {sections.map(({ path, page: Page }) => <Route key={path} path={path} element={<Page />} />)}
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </AdminContext>
  );
}
