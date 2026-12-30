import { Link, useOutletContext } from 'react-router';
import { Button, useToast } from '../components/ui.jsx';
import { useAccount } from '../lib/account.jsx';
import { post } from '../lib/api.js';
import { bucketOf, daysLeftText, fullDate, timeAgo } from '../lib/dates.js';
import { useTitle } from '../lib/hooks.js';

export default function Reminders() {
  useTitle('Reminders');
  const { inbox, refreshInbox } = useOutletContext();
  const { user } = useAccount();
  const toast = useToast();
  const markRead = (id) => post('/notifications/read', id ? { id } : {}).then(refreshInbox, (error) => toast(error.message, 'bad'));
  const days = user.reminders.daysBefore;

  return (
    <main className="page narrow">
      <h1 className="sr-only">Reminders</h1>
      <div className="row wrap between" style={{ marginBottom: 24 }}>
        <p className="muted">
          You are reminded {days.join(', ')} day{days.length === 1 && days[0] === 1 ? '' : 's'} before expiry. <Link to="/settings">Change this</Link>
        </p>
        {inbox?.unread > 0 && <Button variant="plain" onClick={() => markRead()}>Mark all as read</Button>}
      </div>
      {!inbox ? (
        <div className="stack" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 76 }} />)}</div>
      ) : inbox.notifications.length ? (
        <ul className="panel inbox">
          {inbox.notifications.map((item) => (
            <li key={item.id}>
              <Link to={`/shelf?medicine=${item.medicine}`} className={item.readAt ? '' : 'unread'} onClick={() => !item.readAt && markRead(item.id)}>
                <span className={`dot ${bucketOf(item.daysLeft)}`} aria-hidden="true" />
                <span>
                  <strong>{item.medicineName}</strong>
                  <span className="muted small">{item.kind === 'expired' ? `Expired on ${fullDate(item.expiryDate)}` : `${daysLeftText(item.daysLeft)} when sent. Expires ${fullDate(item.expiryDate)}`}</span>
                </span>
                <time className="muted small" dateTime={item.createdAt}>{timeAgo(item.createdAt)}</time>
                {!item.readAt && <span className="sr-only">Unread</span>}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty panel">
          <h2>No reminders yet</h2>
          <p>When a medicine gets close to its expiry date, it shows up here.</p>
        </div>
      )}
    </main>
  );
}
