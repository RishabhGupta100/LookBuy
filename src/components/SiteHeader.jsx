import { Bell, Plus, User } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router';
import { useAccount } from '../lib/account.jsx';
import { useCompactHeader } from '../lib/hooks.js';
import InstallButton from './InstallButton.jsx';
import { FindLink, Logo } from './ui.jsx';

/** The header of the public pages. */
export default function SiteHeader() {
  const { user } = useAccount();
  const compact = useCompactHeader();
  const home = useLocation().pathname === '/';
  // On the front page a plain link scrolls again even when the address already ends in the same #part.
  const section = (id, label) => (home ? <a href={`#${id}`}>{label}</a> : <Link to={`/#${id}`}>{label}</Link>);
  return (
    <header className={`topbar landing-topbar ${home ? '' : 'plain'} ${compact ? 'compact' : ''}`}>
      <div className="topbar-inner">
        <Logo />
        {user === undefined ? (
          <nav className="landing-nav" aria-hidden="true" />
        ) : user ? (
          <nav className="landing-nav" aria-label="App navigation">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/shelf">Shelf</NavLink>
            <NavLink to="/reminders">Reminders</NavLink>
            <NavLink to="/settings">Settings</NavLink>
            <NavLink to="/profile">Profile</NavLink>
          </nav>
        ) : (
          <nav className="landing-nav" aria-label="About PingPharma">
            {section('how', 'How it works')}
            {section('reminders', 'Reminders')}
            {section('who', 'Who it is for')}
            {section('faq', 'Questions')}
          </nav>
        )}
        <div className="topbar-end">
          <InstallButton />
          <FindLink />
          {user === undefined ? null : user ? (
            <>
              <Link className="btn btn-primary desktop-only" to="/add"><Plus size={18} /> Add medicine</Link>
              <Link to="/reminders" className="icon-btn bell-btn" aria-label="Reminders" title="Reminders">
                <Bell size={19} strokeWidth={2.2} />
              </Link>
            </>
          ) : (
            <Link className="btn login-pill" to="/login"><User size={18} strokeWidth={2.2} aria-hidden="true" /> Login</Link>
          )}
        </div>
      </div>
    </header>
  );
}
