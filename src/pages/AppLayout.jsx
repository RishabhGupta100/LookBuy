import { Bell, LayoutGrid, Plus, Settings as SettingsIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { Button, Logo, Tabs } from '../components/ui.jsx';
import { useAccount } from '../lib/account.jsx';
import { api } from '../lib/api.js';
import { useCompactHeader } from '../lib/hooks.js';
import VerifyEmail from '../components/VerifyEmail.jsx';

export default function AppLayout() {
  const { user, check } = useAccount();
  const { pathname, search } = useLocation();
  const compact = useCompactHeader();
  const [inbox, setInbox] = useState(null);
  const userId = user?.id;

  const refresh = useCallback(() => api('/notifications').then(setInbox, () => {}), []);
  useEffect(() => {
    if (!userId) return;
    refresh();
    const onFocus = () => document.visibilityState === 'visible' && refresh();
    const timer = setInterval(onFocus, 120_000);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [userId, refresh]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);
  const context = useMemo(() => ({ inbox, refreshInbox: refresh }), [inbox, refresh]);

  if (user === undefined) return null;
  if (user === false) {
    return (
      <main className="empty" style={{ minHeight: '80svh', alignContent: 'center' }}>
        <h1>MedShelf is not responding</h1>
        <p>Check your connection. Your shelf is safe.</p>
        <Button onClick={check}>Try again</Button>
      </main>
    );
  }
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;

  const unread = inbox?.unread ?? 0;
  return (
    <div className="user-app">
      <header className={`topbar ${compact ? 'compact' : ''}`}>
        <div className="topbar-inner">
          <Logo to="/shelf" />
          <Tabs label="Main" active={pathname} className="desktop-only">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/shelf" end>Shelf</NavLink>
            <NavLink to="/reminders">Reminders</NavLink>
            <NavLink to="/settings">Settings</NavLink>
          </Tabs>
          <div className="topbar-end">
            <Link to="/reminders" className="icon-btn" aria-label={unread ? `Reminders, ${unread} unread` : 'Reminders'}>
              <Bell size={21} />
              {unread > 0 && <span key={unread} className="badge num" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
            </Link>
            <Link to="/add" className="btn btn-primary desktop-only"><Plus size={18} /> Add medicine</Link>
          </div>
        </div>
      </header>
      {!user.emailVerified && pathname !== '/add' && <VerifyEmail />}
      <Outlet context={context} />
      <nav className="bottom-nav" aria-label="Main">
        <NavLink to="/shelf" end><LayoutGrid size={21} /> Shelf</NavLink>
        <NavLink to="/add" className="add"><Plus size={20} /> Add medicine</NavLink>
        <NavLink to="/settings"><SettingsIcon size={21} /> Settings</NavLink>
      </nav>
    </div>
  );
}
