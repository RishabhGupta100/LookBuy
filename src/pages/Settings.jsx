import { useState } from 'react';
import { Button, Field, Sheet, Switch, useToast } from '../components/ui.jsx';
import { useAccount } from '../lib/account.jsx';
import { patch, post } from '../lib/api.js';
import { useTitle } from '../lib/hooks.js';

const DAY_CHOICES = [90, 60, 30, 15, 7, 3, 1];
const TYPES = [['clinic', 'Clinic'], ['pharmacy', 'Pharmacy'], ['nursing_home', 'Nursing home'], ['lab', 'Lab'], ['home', 'Home'], ['other', 'Other']];

function useSave() {
  const { setUser } = useAccount();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const save = async (body, message) => {
    setBusy(true);
    try {
      setUser((await patch('/account', body)).user);
      toast(message);
      return true;
    } catch (error) {
      toast(error.message, 'bad');
      return false;
    } finally {
      setBusy(false);
    }
  };
  return [save, busy];
}

function ReminderSettings() {
  const { user } = useAccount();
  const { daysBefore, email } = user.reminders;
  const [save, busy] = useSave();
  const update = (change) => save({ reminders: { daysBefore, email, ...change } }, 'Reminder settings saved');
  const toggle = (day) => update({ daysBefore: daysBefore.includes(day) ? daysBefore.filter((value) => value !== day) : [...daysBefore, day] });
  const choices = [...new Set([...DAY_CHOICES, ...daysBefore])].sort((a, b) => b - a);
  return (
    <section className="panel stack">
      <h2>Reminders</h2>
      <fieldset className="chips" disabled={busy}>
        <legend>How many days before expiry</legend>
        {choices.map((day) => {
          const on = daysBefore.includes(day);
          return <button key={day} type="button" className="chip num" aria-pressed={on} disabled={(on && daysBefore.length === 1) || (!on && daysBefore.length >= 6)} onClick={() => toggle(day)}>{day} {day === 1 ? 'day' : 'days'}</button>;
        })}
      </fieldset>
      <div className="setting-list">
        <Switch label="In the app" help="Always on" checked disabled onChange={() => {}} />
        <Switch label="By email" help={user.emailVerified ? user.email : `${user.email}, not confirmed yet`} checked={email} disabled={busy} onChange={(value) => update({ email: value })} />
        <Switch label="On WhatsApp" help="Coming later" checked={false} disabled onChange={() => {}} />
      </div>
    </section>
  );
}

function Profile() {
  const { user } = useAccount();
  const [form, setForm] = useState({ name: user.name, businessName: user.businessName, businessType: user.businessType, phone: user.phone, timezone: user.timezone });
  const [save, busy] = useSave();
  const bind = (key) => ({ value: form[key], onChange: (value) => setForm({ ...form, [key]: value }) });
  const zones = Intl.supportedValuesOf?.('timeZone') ?? [];
  return (
    <form className="panel stack" onSubmit={(event) => { event.preventDefault(); save(form, 'Profile saved'); }}>
      <h2>Profile</h2>
      <div className="form-grid">
        <Field label="Your name" required maxLength={80} autoComplete="name" {...bind('name')} />
        <Field label="Phone" type="tel" maxLength={20} autoComplete="tel" {...bind('phone')} />
        <Field label="Clinic or shop name" maxLength={120} autoComplete="organization" {...bind('businessName')} />
        <Field label="Type" as="select" {...bind('businessType')}>{TYPES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Field>
      </div>
      <Field label="Time zone" as="select" {...bind('timezone')}>{[...new Set([form.timezone, ...zones])].map((zone) => <option key={zone} value={zone}>{zone.replaceAll('_', ' ')}</option>)}</Field>
      <div><Button type="submit" busy={busy}>Save profile</Button></div>
    </form>
  );
}

function PasswordForm() {
  const empty = { current: '', password: '' };
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await post('/account/password', form);
      setForm(empty);
      toast('Password changed. Other devices are signed out');
    } catch (failure) {
      setError(failure.message);
    }
    setBusy(false);
  };
  return (
    <form className="panel stack" onSubmit={submit}>
      <h2>Password</h2>
      <div className="form-grid">
        <Field label="Current password" type="password" required autoComplete="current-password" value={form.current} onChange={(current) => setForm({ ...form, current })} />
        <Field label="New password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" help="At least 8 characters" value={form.password} onChange={(password) => setForm({ ...form, password })} />
      </div>
      {error && <p className="error-text" role="alert">{error}</p>}
      <div><Button type="submit" variant="plain" busy={busy}>Change password</Button></div>
    </form>
  );
}

function DeleteAccount({ onClose }) {
  const { setUser } = useAccount();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await post('/account/delete', { password });
      setUser(null);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };
  return (
    <Sheet title="Delete your account?" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <p>Your medicines, photos and reminders are deleted for good.</p>
        <Field label="Your password" type="password" required autoComplete="current-password" value={password} onChange={setPassword} error={error} />
        <div><Button type="submit" variant="danger" busy={busy}>Delete my account</Button></div>
      </form>
    </Sheet>
  );
}

export default function Settings() {
  useTitle('Settings');
  const { signOut } = useAccount();
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);
  return (
    <main className="page narrow">
      <div className="page-head">
        <h1>Settings</h1>
        <Button variant="plain" onClick={() => signOut().catch((error) => toast(error.message, 'bad'))}>Sign out</Button>
      </div>
      <div className="stack" style={{ gap: 24 }}>
        <ReminderSettings />
        <Profile />
        <PasswordForm />
        <div className="row wrap between">
          <p className="muted small">Deleting your account removes all your data.</p>
          <Button variant="quiet" onClick={() => setDeleting(true)}>Delete account</Button>
        </div>
      </div>
      {deleting && <DeleteAccount onClose={() => setDeleting(false)} />}
    </main>
  );
}
