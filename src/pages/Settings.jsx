import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, CodeInput, Field, Sheet, Switch, useToast } from '../components/ui.jsx';
import { useAccount } from '../lib/account.jsx';
import { api, post } from '../lib/api.js';
import { useTitle } from '../lib/hooks.js';

const DAY_CHOICES = [90, 60, 30, 15, 7];
const MAX_REMINDERS = 3;

// Reminder changes on their way to the server: one request at a time, always the newest choice next.
let saving = null;

/** The screen changes at once and the server is told in the background. If that fails, the last saved choice returns. */
function useReminders() {
  const { user, setUser } = useAccount();
  const toast = useToast();
  const show = (reminders) => setUser((current) => current && { ...current, reminders });

  const update = async (change) => {
    const { daysBefore, email } = user.reminders;
    const wanted = { daysBefore, email, ...change };
    show(wanted);
    if (saving) {
      saving.wanted = wanted;
      return;
    }
    saving = { saved: user.reminders, wanted };
    let failure = null;
    while (saving.wanted) {
      const next = saving.wanted;
      saving.wanted = null;
      try {
        // keepalive: still sent if the person closes the page straight after the tap.
        await api('/account', { method: 'PATCH', body: { reminders: next }, keepalive: true });
        saving.saved = next;
        failure = null;
      } catch (error) {
        failure = error;
      }
    }
    const { saved } = saving;
    saving = null;
    show(saved);
    if (failure) toast(`Your change was not saved. ${failure.message}`, 'bad');
  };
  return [user, update];
}

/** Seconds left before another code can be sent. */
function useCountdown() {
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  return [wait, setWait];
}

function ReminderSettings() {
  const [user, update] = useReminders();
  const toast = useToast();
  const { daysBefore, email } = user.reminders;

  const selected = daysBefore.filter((day) => DAY_CHOICES.includes(day)).sort((a, b) => b - a).slice(0, MAX_REMINDERS);
  const available = DAY_CHOICES.filter((day) => !selected.includes(day));
  const full = selected.length >= MAX_REMINDERS;

  const addDay = (raw) => {
    const day = Number(raw);
    if (!day || full || selected.includes(day)) return;
    update({ daysBefore: [...selected, day].sort((a, b) => b - a) });
  };
  const removeDay = (day) => {
    if (selected.length <= 1) {
      toast('Keep at least one reminder');
      return;
    }
    update({ daysBefore: selected.filter((value) => value !== day) });
  };

  return (
    <section className="panel stack">
      <div>
        <h2>Reminders</h2>
        <p className="muted small" style={{ marginTop: 4 }}>
          Multiple choice — select up to {MAX_REMINDERS} reminders ({selected.length}/{MAX_REMINDERS} selected).
        </p>
      </div>

      <div className="reminder-slots" aria-label="Selected reminders">
        {Array.from({ length: MAX_REMINDERS }, (_, index) => (
          <div key={`empty-${index}`} className="reminder-slot empty-slot" style={{ gridColumn: index + 1, visibility: index < selected.length ? 'hidden' : undefined }} aria-hidden="true">
            Slot {index + 1}
          </div>
        ))}
        {selected.map((day, index) => (
          <div key={day} className="reminder-slot filled num" style={{ '--slot': index }}>
            <span>{day} days</span>
            <button
              type="button"
              className="slot-remove"
              aria-label={`Remove ${day} days reminder`}
              aria-disabled={selected.length <= 1}
              onClick={() => removeDay(day)}
            >
              <X size={14} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      <Field
        as="select"
        label={full ? 'Maximum 3 reminders selected' : 'Add a reminder'}
        value=""
        disabled={full || available.length === 0}
        onChange={addDay}
        help={full ? 'Remove one above to choose a different day.' : 'Pick how many days before expiry to be reminded.'}
      >
        <option value="" disabled>
          {full ? 'All 3 slots filled' : 'Choose days before expiry'}
        </option>
        {available.map((day) => (
          <option key={day} value={day}>{day} days before expiry</option>
        ))}
      </Field>

      <div className="setting-list">
        <Switch label="In the app" help="Always on" checked disabled onChange={() => {}} />
        <Switch label="By email" help={user.emailVerified ? user.email : `${user.email}, not confirmed yet`} checked={email} onChange={(value) => update({ email: value })} />
        <Switch label="On WhatsApp" help="Coming later" checked={false} disabled onChange={() => {}} />
      </div>
    </section>
  );
}

function EmailForm() {
  const { user, setUser } = useAccount();
  const toast = useToast();
  const [step, setStep] = useState('input');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [wait, setWait] = useCountdown();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState('');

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
          <Button type="submit" block busy={busy === 'send'} disabled={!email || !password || Boolean(busy)}>Send OTP to new email</Button>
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
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [wait, setWait] = useCountdown();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const toast = useToast();

  const sendOtp = async (event) => {
    event?.preventDefault();
    setBusy('send');
    setError('');
    try {
      const data = await post('/account/password/send-otp', { password: form.current });
      setSentTo(data.email);
      setCode('');
      setWait(data.retryAfterSeconds ?? 45);
      toast(`OTP sent to ${data.email}`);
    } catch (failure) {
      if (failure.retryAfterSeconds) setWait(failure.retryAfterSeconds);
      setError(failure.message);
    }
    setBusy('');
  };

  const change = async (event) => {
    event.preventDefault();
    setBusy('change');
    setError('');
    try {
      await post('/account/password', { ...form, code });
      setForm(empty);
      setSentTo('');
      setCode('');
      setWait(0);
      toast('Password changed. Other devices are signed out');
    } catch (failure) {
      setError(failure.message);
      if (failure.code === 'bad_code' || failure.code === 'otp_locked') setCode('');
    }
    setBusy('');
  };

  if (sentTo) {
    return (
      <form className="panel stack" onSubmit={change}>
        <h2>Password</h2>
        <p className="small">Enter the 6-digit OTP sent to <strong>{sentTo}</strong> to change your password.</p>
        <CodeInput value={code} error={error} onChange={(value) => { setCode(value); setError(''); }} />
        <div className="row wrap between">
          <Button type="submit" busy={busy === 'change'} disabled={!/^\d{6}$/.test(code) || Boolean(busy)}>Verify &amp; change password</Button>
          <Button type="button" variant="quiet" busy={busy === 'send'} disabled={wait > 0 || Boolean(busy)} onClick={() => sendOtp()}>
            {wait > 0 ? `Resend in ${wait}s` : 'Resend OTP'}
          </Button>
        </div>
        <div><button type="button" className="link-btn small" onClick={() => { setSentTo(''); setCode(''); setError(''); }}>Back</button></div>
      </form>
    );
  }
  return (
    <form className="panel stack" onSubmit={sendOtp}>
      <h2>Password</h2>
      <div className="form-grid">
        <Field label="Current password" type="password" required autoComplete="current-password" value={form.current} onChange={(current) => setForm({ ...form, current })} />
        <Field label="New password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" help="At least 8 characters" value={form.password} onChange={(password) => setForm({ ...form, password })} />
      </div>
      {error && <p className="error-text" role="alert">{error}</p>}
      <Button type="submit" block busy={busy === 'send'} disabled={!form.current || !form.password || wait > 0 || Boolean(busy)}>{wait > 0 ? `Send again in ${wait}s` : 'Send OTP to change password'}</Button>
    </form>
  );
}

function DeleteAccount({ onClose }) {
  const { user, setUser } = useAccount();
  const toast = useToast();
  const [step, setStep] = useState('password');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [wait, setWait] = useCountdown();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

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
  const [deleting, setDeleting] = useState(false);
  return (
    <main className="page narrow">
      <h1 className="sr-only">Settings</h1>
      <div className="stack" style={{ gap: 24 }}>
        <ReminderSettings />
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
