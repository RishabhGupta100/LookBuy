import { Home, LayoutGrid, Plus, Settings as SettingsIcon, User } from 'lucide-react';
import { NavLink, useLocation } from 'react-router';

const ITEMS = [
  { to: '/', label: 'Home', Icon: Home, end: true },
  { to: '/shelf', label: 'Shelf', Icon: LayoutGrid, end: true },
  { to: '/add', label: 'Add', Icon: Plus },
  { to: '/settings', label: 'Settings', Icon: SettingsIcon },
  { to: '/profile', label: 'Profile', Icon: User },
];

function getActiveIndex(pathname) {
  // Medicine search is reached from Home and has no tab of its own.
  if (pathname === '/' || pathname.startsWith('/find')) return 0;
  if (pathname.startsWith('/shelf')) return 1;
  if (pathname.startsWith('/add')) return 2;
  if (pathname.startsWith('/settings')) return 3;
  if (pathname.startsWith('/profile') || pathname.startsWith('/plans')) return 4; // Plans are reached from Profile.
  return 1;
}

/** Sliding wave-notch mobile bottom nav: the curve and raised emerald bubble glide to the active tab. */
export default function BottomNav() {
  const { pathname } = useLocation();
  const activeIndex = getActiveIndex(pathname);
  const notchLeft = `${activeIndex * 20 + 10}%`;

  return (
    <nav className="bottom-nav" aria-label="Main">
      <div className="nav-wave-clip" aria-hidden="true">
        <div className="nav-wave-mover" style={{ left: notchLeft }}>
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

      <div className="nav-items">
        {ITEMS.map(({ to, label, Icon, end }, index) => {
          const active = index === activeIndex;
          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={active ? 'active' : ''}
              aria-label={label}
            >
              <span className="nav-icon-wrap">
                <Icon size={active ? 22 : 20} strokeWidth={active ? 2.2 : 1.9} />
              </span>
              <span className="nav-label">{label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
