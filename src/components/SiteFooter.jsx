import { Link } from 'react-router';
import { useAccount } from '../lib/account.jsx';
import { Logo } from './ui.jsx';

/** The footer of the front page. The app's own pages have none. */
export default function SiteFooter() {
  const { user } = useAccount();
  const groups = [
    ['MedShelf', [['#how', 'How it works'], ['#reminders', 'Reminders'], ['#who', 'Who it is for'], ['#faq', 'Questions']]],
    ['Medicines', [['/find', 'Find a medicine'], [user ? '/profile' : '/register', 'List your medical store']]],
    ['Account', user ? [['/shelf', 'My shelf'], ['/settings', 'Settings'], ['/profile', 'Profile']] : [['/login', 'Login'], ['/register', 'Create account']]],
  ];
  return (
    <footer className={`footer ${user ? 'above-nav' : ''}`}>
      <div className="landing-wrap">
        <div className="footer-top">
          <div className="footer-about">
            <Logo />
            <p>Keeps track of medicine expiry dates, and helps people find medicines at stores nearby.</p>
          </div>
          {groups.map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <h2>{title}</h2>
              <ul>
                {links.map(([to, label]) => <li key={label}>{to.startsWith('#') ? <a href={to}>{label}</a> : <Link to={to}>{label}</Link>}</li>)}
              </ul>
            </nav>
          ))}
        </div>
        <div className="footer-end">
          <p>© {new Date().getFullYear()} MedShelf</p>
          <p>MedShelf helps you track stock. It does not give medical advice. Always check the pack before use.</p>
        </div>
      </div>
    </footer>
  );
}
