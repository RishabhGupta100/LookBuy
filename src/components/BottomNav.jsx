import { Home, LayoutGrid, Plus, Settings as SettingsIcon, User } from 'lucide-react';
import { NavLink, useLocation } from 'react-router';
import { useAccount } from '../lib/account.jsx';

const ITEMS = [
  { to: '/', label: 'Home', Icon: Home, end: true },
  { to: '/shelf', label: 'Shelf', Icon: LayoutGrid, end: true },
  { to: '/add', label: 'Add', Icon: Plus },
  { to: '/settings', label: 'Settings', Icon: SettingsIcon },
  { to: '/profile', label: 'Profile', Icon: User },
];

const HIDDEN = /^\/(admin|login|register|forgot)(\/|$)/;

function getActiveIndex(pathname) {
  // Medicine search is reached from Home and has no tab of its own.
  if (pathname === '/' || pathname.startsWith('/find')) return 0;
  if (pathname.startsWith('/shelf')) return 1;
  if (pathname.startsWith('/add')) return 2;
  if (pathname.startsWith('/settings')) return 3;
  if (pathname.startsWith('/profile') || pathname.startsWith('/plans')) return 4; // Plans are reached from Profile.
  return 1;
}

/** Persistent sliding wave-notch mobile bottom nav: the curve and raised emerald bubble glide smoothly between tabs. */
export default function BottomNav() {
  const { user } = useAccount();
  const { pathname } = useLocation();
  if (!user || HIDDEN.test(pathname)) return null;
  const activeIndex = getActiveIndex(pathname);
  const slideStyle = { '--idx': activeIndex };

  return (
    <nav className="bottom-nav" aria-label="Main" style={slideStyle}>
      <div className="nav-wave-clip" aria-hidden="true">
        <div className="nav-wave-slider">
          <div className="nav-wave-mover">
            <span className="nav-wave-wing left" />
            <svg className="nav-wave-notch" viewBox="0 0 112 66" preserveAspectRatio="none">
              <path
                d="M0 0 C22 0 26 36 56 36 C86 36 90 0 112 0 L112 66 L0 66 Z"
                fill="var(--surface)"
              />
              <path
                d="M0 0.5 C22 0.5 26 36 56 36 C86 36 90 0.5 112 0.5"
                fill="none"
                stroke="var(--line)"
                strokeWidth="1"
              />
            </svg>
            <span className="nav-wave-wing right" />
          </div>
        </div>
      </div>

      <div className="nav-bubble-track" aria-hidden="true">
        <span className="nav-bubble" />
      </div>

      <div className="nav-items">
        {ITEMS.map(({ to, label, Icon, end }, index) => {
          const active = index === activeIndex;
          const isAdd = to === '/add';
          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={`${active ? 'active' : ''}${isAdd ? ' nav-add' : ''}`.trim()}
              aria-label={label}
            >
              <span className="nav-icon-wrap">
                <Icon size={isAdd ? 23 : 21} strokeWidth={isAdd ? 2.5 : active ? 2.2 : 1.9} />
              </span>
              <span className="nav-label">{label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
