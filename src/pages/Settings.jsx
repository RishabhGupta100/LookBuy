import { useEffect, useState } from 'react';
import { Button, CodeInput, Field, Sheet, Switch, useToast } from '../components/ui.jsx';
import { useAccount } from '../lib/account.jsx';
import { patch, post } from '../lib/api.js';
import { useTitle } from '../lib/hooks.js';

const DAY_CHOICES = [90, 60, 30, 15];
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
  const toggle = (day) => {
    const allowed = daysBefore.filter((value) => DAY_CHOICES.includes(value));
    update({ daysBefore: allowed.includes(day) ? allowed.filter((value) => value !== day) : [...allowed, day] });
  };
  const choices = DAY_CHOICES;
  return (
    <section className="panel stack">
      <h2>Reminders</h2>
      <fieldset className="chips" disabled={busy}>
        <legend>How many days before expiry</legend>
        {choices.map((day) => {
          const on = daysBefore.includes(day);
          const selectedAllowed = daysBefore.filter((value) => DAY_CHOICES.includes(value));
          return <button key={day} type="button" className="chip num" aria-pressed={on} disabled={on && selectedAllowed.length === 1} onClick={() => toggle(day)}>{day} days</button>;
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

function EmailForm() {
  const { user, setUser } = useAccount();
  const toast = useToast();
  const [step, setStep] = useState('input');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait((current) => Math.max(0, current - 1)), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const sendOtp = async (event) => {
    event?.preventDefault();
    setBusy('send');
    setError(null);
    try {
      const data = await post('/account/email/send-otp', { email, password });
      setEmail(data.email);
      setStep('otp');
      setWait(data.retryAfterSeconds ?? 45);
      toast(`OTP sent to ${data.email}`);
    } catch (failure) {
      if (failure.retryAfterSeconds) setWait(failure.retryAfterSeconds);
      setError(failure);
    }
    setBusy('');
  };

  const verify = async (event) => {
    event.preventDefault();
    setBusy('verify');
    setError(null);
    try {
      const data = await post('/account/email/verify', { code });
      setUser(data.user);
      setStep('input');
      setEmail('');
      setPassword('');
      setCode('');
      setWait(0);
      toast('Email updated and verified');
    } catch (failure) {
      setError(failure);
      if (failure.code === 'bad_code' || failure.code === 'otp_locked') setCode('');
    }
    setBusy('');
  };

  return (
    <section className="panel stack">
      <div className="row wrap between">
        <h2>Email</h2>
        <span className={`tag ${user.emailVerified ? 'safe' : 'watch'}`}>{user.emailVerified ? 'Verified' : 'Not verified'}</span>
      </div>
      <p className="muted small">Current email: <strong>{user.email}</strong></p>
      {step === 'input' ? (
        <form className="stack" onSubmit={sendOtp}>
          <div className="form-grid">
            <Field label="New email" type="email" required autoComplete="email" value={email} onChange={(value) => { setEmail(value); setError(null); }} error={error?.field === 'email' ? error.message : undefined} />
            <Field label="Current password" type="password" required autoComplete="current-password" value={password} onChange={(value) => { setPassword(value); setError(null); }} error={error?.field === 'password' ? error.message : undefined} />
          </div>
          {error && !['email', 'password'].includes(error.field) && <p className="error-text" role="alert">{error.message}</p>}
          <div><Button type="submit" variant="plain" busy={busy === 'send'} disabled={!email || !password || Boolean(busy)}>Send OTP to new email</Button></div>
        </form>
      ) : (
        <form className="stack" onSubmit={verify}>
          <p className="small">Enter the 6-digit OTP sent to <strong>{email}</strong> to verify and switch immediately.</p>
          <CodeInput value={code} error={error?.message} onChange={(value) => { setCode(value); setError(null); }} />
          <div className="row wrap between">
            <Button type="submit" busy={busy === 'verify'} disabled={!/^\d{6}$/.test(code) || Boolean(busy)}>Verify &amp; update email</Button>
            <Button type="button" variant="quiet" busy={busy === 'send'} disabled={wait > 0 || Boolean(busy)} onClick={() => sendOtp()}>
              {wait > 0 ? `Resend in ${wait}s` : 'Resend OTP'}
            </Button>
          </div>
          <div><button type="button" className="link-btn small" onClick={() => { setStep('input'); setCode(''); setError(null); }}>Use another email</button></div>
        </form>
      )}
    </section>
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
  const { user, setUser } = useAccount();
  const toast = useToast();
  const [step, setStep] = useState('password');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait((current) => Math.max(0, current - 1)), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const sendOtp = async (event) => {
    event?.preventDefault();
    setBusy('send');
    setError('');
    try {
      const data = await post('/account/delete/send-otp', { password });
      setStep('otp');
      setWait(data.retryAfterSeconds ?? 45);
      toast(`OTP sent to ${data.email}`);
    } catch (failure) {
      if (failure.retryAfterSeconds) setWait(failure.retryAfterSeconds);
      setError(failure.message);
    }
    setBusy('');
  };

  const confirmDelete = async (event) => {
    event.preventDefault();
    setBusy('delete');
    setError('');
    try {
      await post('/account/delete', { password, code });
      setUser(null);
    } catch (failure) {
      setError(failure.message);
      if (failure.code === 'bad_code' || failure.code === 'otp_locked') setCode('');
      setBusy('');
    }
  };

  return (
    <Sheet title="Delete your account?" onClose={onClose}>
      {step === 'password' ? (
        <form className="stack" onSubmit={sendOtp}>
          <p>Your medicines, photos and reminders are deleted for good. Enter your password to receive a 6-digit OTP on <strong>{user.email}</strong>.</p>
          <Field label="Your password" type="password" required autoComplete="current-password" value={password} onChange={(value) => { setPassword(value); setError(''); }} error={error} />
          <div><Button type="submit" variant="danger" busy={busy === 'send'} disabled={!password || Boolean(busy)}>Send OTP to delete</Button></div>
        </form>
      ) : (
        <form className="stack" onSubmit={confirmDelete}>
          <p>Enter the 6-digit OTP sent to <strong>{user.email}</strong> to permanently delete your account.</p>
          <CodeInput value={code} error={error} onChange={(value) => { setCode(value); setError(''); }} />
          <div className="row wrap between">
            <Button type="submit" variant="danger" busy={busy === 'delete'} disabled={!/^\d{6}$/.test(code) || Boolean(busy)}>Delete my account</Button>
            <Button type="button" variant="quiet" busy={busy === 'send'} disabled={wait > 0 || Boolean(busy)} onClick={() => sendOtp()}>
              {wait > 0 ? `Resend in ${wait}s` : 'Resend OTP'}
            </Button>
          </div>
          <button type="button" className="link-btn small" onClick={() => { setStep('password'); setCode(''); setError(''); }}>Back to password</button>
        </form>
      )}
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
        <Button variant="plain" onClick={() => signOut().catch((error) => toast(error.message, 'bad'))}>Logout</Button>
      </div>
      <div className="stack" style={{ gap: 24 }}>
        <ReminderSettings />
        <Profile />
        <EmailForm />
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
