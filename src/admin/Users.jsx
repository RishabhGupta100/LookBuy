import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Field, LoadError, Sheet, useToast } from '../components/ui.jsx';
import { api, patch, remove } from '../lib/api.js';
import { dateTime, timeAgo } from '../lib/dates.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { Pager, Status, useAdmin } from './shared.jsx';

const TYPES = { clinic: 'Clinic', pharmacy: 'Pharmacy', nursing_home: 'Nursing home', lab: 'Lab', home: 'Home', other: 'Other' };

function UserSheet({ user, onClose, onSaved }) {
  const { can } = useAdmin();
  const toast = useToast();
  const [confirming, setConfirming] = useState('');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const suspended = user.status === 'suspended';
  const run = async (request, message, after) => {
    setBusy(true);
    try {
      const data = await request();
      toast(message);
      setConfirming('');
      onSaved(data?.user);
      after?.();
    } catch (error) {
      toast(error.message, 'bad');
    }
    setBusy(false);
  };
  const setStatus = (status) => run(() => patch(`/admin/users/${user.id}`, { status }), status === 'suspended' ? 'User suspended' : 'User reactivated');
  const facts = [
    ['Email', `${user.email}${user.emailVerified ? '' : ' (not confirmed)'}`],
    ['Business', [user.businessName, TYPES[user.businessType]].filter(Boolean).join(', ')],
    ['Phone', user.phone || 'Not given'],
    ['In stock', `${user.medicines} medicines`],
    ['Scans', `${user.scansThisMonth} this month`],
    ['Reminders', `${user.reminders.daysBefore.join(', ')} days before${user.reminders.email ? ', by email' : ', in the app only'}`],
    ['Time zone', user.timezone.replaceAll('_', ' ')],
    ['Last active', timeAgo(user.lastSeenAt)],
    ['Joined', dateTime(user.createdAt)],
  ];
  return (
    <Sheet title={user.name} onClose={onClose}>
      {(close) => (
        <div className="stack">
          <Status status={user.status} />
          <dl className="facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd className="num">{value}</dd></div>)}</dl>
          {confirming === 'suspend' ? (
            <div className="stack">
              <p>{user.name} is signed out at once, cannot sign in, and gets no reminders until reactivated. Their data is kept.</p>
              <div className="row wrap"><Button variant="danger" busy={busy} onClick={() => setStatus('suspended')}>Suspend user</Button><Button variant="plain" onClick={() => setConfirming('')}>Cancel</Button></div>
            </div>
          ) : confirming === 'delete' ? (
            <form className="stack" onSubmit={(event) => { event.preventDefault(); run(() => remove(`/admin/users/${user.id}`, { confirmEmail: typed }), 'User deleted', close); }}>
              <p>This deletes the account with all its medicines and photos. It cannot be undone. Type <strong>{user.email}</strong> to confirm.</p>
              <Field label="User’s email" value={typed} onChange={setTyped} autoComplete="off" />
              <div className="row wrap"><Button type="submit" variant="danger" busy={busy} disabled={typed.trim().toLowerCase() !== user.email}>Delete for good</Button><Button variant="plain" onClick={() => setConfirming('')}>Cancel</Button></div>
            </form>
          ) : (
            <div className="row wrap">
              {can('users.manage') && (suspended ? <Button busy={busy} onClick={() => setStatus('active')}>Reactivate user</Button> : <Button variant="plain" onClick={() => setConfirming('suspend')}>Suspend user</Button>)}
              {can('users.delete') && <Button variant="quiet" onClick={() => setConfirming('delete')}>Delete user</Button>}
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}

export default function Users() {
  useTitle('Users');
  const [typed, setTyped] = useState('');
  const [query, setQuery] = useState({ search: '', status: '', page: 1 });
  const [opened, setOpened] = useState(null);
  const { data, error, loading, reload } = useLoad(() => api(`/admin/users?${new URLSearchParams(query)}`), [query]);
  useEffect(() => {
    const timer = setTimeout(() => setQuery((current) => (current.search === typed.trim() ? current : { ...current, search: typed.trim(), page: 1 })), 300);
    return () => clearTimeout(timer);
  }, [typed]);

  return (
    <>
      <div className="page-head wrap" style={{ flexWrap: 'wrap' }}>
        <h1>Users</h1>
        <div className="row admin-tools">
          <label className="search"><Search size={18} aria-hidden="true" /><input type="search" aria-label="Search users" placeholder="Name, email or business" value={typed} onChange={(event) => setTyped(event.target.value)} /></label>
          <select className="plain-select" aria-label="Status" value={query.status} onChange={(event) => setQuery({ ...query, status: event.target.value, page: 1 })}>
            <option value="">All users</option><option value="active">Active</option><option value="suspended">Suspended</option>
          </select>
        </div>
      </div>
      {error ? <LoadError error={error} onRetry={reload} /> : !data ? <div className="skeleton" style={{ height: 320 }} aria-busy="true" /> : data.users.length ? (
        <>
          <div className="panel table-wrap" aria-busy={loading}>
            <table className="table">
              <thead><tr><th>User</th><th>Business</th><th className="right">In stock</th><th className="right">Scans this month</th><th>Last active</th><th>Status</th></tr></thead>
              <tbody>
                {data.users.map((user) => (
                  <tr key={user.id}>
                    <td data-label="User"><button type="button" className="cell-link" onClick={() => setOpened(user)}>{user.name}</button><span className="muted small">{user.email}</span></td>
                    <td data-label="Business">{user.businessName || <span className="muted">Not given</span>}</td>
                    <td data-label="In stock" className="right num">{user.medicines}</td>
                    <td data-label="Scans this month" className="right num">{user.scansThisMonth}</td>
                    <td data-label="Last active">{timeAgo(user.lastSeenAt)}</td>
                    <td data-label="Status"><Status status={user.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager {...data} noun="user" onPage={(page) => setQuery({ ...query, page })} />
        </>
      ) : (
        <div className="empty panel"><h2>{query.search || query.status ? 'No users match' : 'No users yet'}</h2><p>{query.search || query.status ? 'Try another search or status.' : 'People appear here when they create an account.'}</p></div>
      )}
      {opened && <UserSheet user={opened} onClose={() => setOpened(null)} onSaved={(user) => { if (user) setOpened(user); reload(); }} />}
    </>
  );
}
