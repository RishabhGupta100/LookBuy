import { Bell, CreditCard, LayoutGrid, Plus, Search, Settings as SettingsIcon, User } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router';
import BottomNav from '../components/BottomNav.jsx';
import { Button, FindLink, Tabs } from '../components/ui.jsx';
import { useAccount } from '../lib/account.jsx';
import { api } from '../lib/api.js';
import { useCompactHeader } from '../lib/hooks.js';
import VerifyEmail from '../components/VerifyEmail.jsx';

const PAGE_META = [
  ['/shelf', 'Shelf', LayoutGrid],
  ['/add', 'Add Medicine', Plus],
  ['/reminders', 'Reminders', Bell],
  ['/settings', 'Settings', SettingsIcon],
  ['/profile', 'Profile', User],
  ['/plans', 'Plans', CreditCard],
  ['/find', 'Find medicine', Search],
];

function getPageMeta(pathname) {
  return PAGE_META.find(([prefix]) => pathname.startsWith(prefix)) ?? PAGE_META[0];
}

export default function AppLayout() {
  const { user, check } = useAccount();
  const { pathname } = useLocation();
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
        <h1>DawaLok is not responding</h1>
        <p>Check your connection. Your shelf is safe.</p>
        <Button onClick={check}>Try again</Button>
      </main>
    );
  }
  if (!user) return <Navigate to="/login" replace />;

  const unread = inbox?.unread ?? 0;
  const [, pageTitle, PageIcon] = getPageMeta(pathname);
  return (
    <div className="user-app">
      <header className={`topbar ${compact ? 'compact' : ''}`}>
        <div className="topbar-inner">
          <div key={pageTitle} className="header-title">
            <span className="header-title-icon" aria-hidden="true">
              <PageIcon size={18} strokeWidth={2.2} />
            </span>
            <span className="header-title-text">{pageTitle}</span>
          </div>
          <Tabs label="Main" active={pathname} className="desktop-only">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/shelf" end>Shelf</NavLink>
            <NavLink to="/reminders">Reminders</NavLink>
            <NavLink to="/settings">Settings</NavLink>
            <NavLink to="/profile">Profile</NavLink>
          </Tabs>
          <div className="topbar-end">
            <FindLink />
            <Link to="/add" className="btn btn-primary desktop-only"><Plus size={18} /> Add medicine</Link>
            <Link to="/reminders" className="icon-btn bell-btn" aria-label={unread ? `Reminders, ${unread} unread` : 'Reminders'} title="Reminders">
              <Bell size={19} strokeWidth={2.2} />
              {unread > 0 && <span key={unread} className="badge num" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
            </Link>
          </div>
        </div>
      </header>
      {!user.emailVerified && pathname !== '/add' && <VerifyEmail />}
      <Outlet context={context} />
      <BottomNav />
    </div>
  );
}
