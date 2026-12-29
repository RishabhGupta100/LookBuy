import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { Button, CodeInput, Field, Logo } from '../components/ui.jsx';
import { useAccount } from '../lib/account.jsx';
import { post } from '../lib/api.js';
import { useTitle } from '../lib/hooks.js';

/** Only paths inside the app are followed after sign-in, never an outside address. */
const safeNext = (next) => (next && /^\/app(?:[/?]|$)/.test(next) ? next : '/app');

export function AuthShell({ title, intro, children, footer, suffix }) {
  return (
    <main className="auth">
      <Logo suffix={suffix} />
      <div className="panel stack">
        <div>
          <h1>{title}</h1>
          {intro && <p className="muted" style={{ marginTop: 8 }}>{intro}</p>}
        </div>
        {children}
      </div>
      {footer && <p className="muted">{footer}</p>}
    </main>
  );
}

export function useForm(initial, submit) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const bind = (key) => ({
    value: form[key],
    onChange: (value) => { setForm((current) => ({ ...current, [key]: value })); setError(null); },
    error: error?.field === key ? error.message : undefined,
  });
  const onSubmit = async (event) => {
    event?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await submit(form);
    } catch (failure) {
      setError(failure);
    }
    setBusy(false);
  };
  const general = error && !(error.field in form) ? <p className="error-text" role="alert">{error.message}</p> : null;
  return { form, bind, busy, onSubmit, error, general };
}

export function Login() {
  useTitle('Sign in');
  const { user, setUser } = useAccount();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const { bind, busy, onSubmit, general } = useForm({ email: '', password: '' }, async (form) => setUser((await post('/auth/login', form)).user));
  if (user) return <Navigate to={next} replace />;
  return (
    <AuthShell title="Sign in" footer={<>New here? <Link to="/register">Create an account</Link></>}>
      <form className="stack" onSubmit={onSubmit}>
        <Field label="Email" type="email" required autoComplete="email" {...bind('email')} />
        <Field label="Password" type="password" required autoComplete="current-password" {...bind('password')} />
        {general}
        <Button type="submit" block busy={busy}>Sign in</Button>
        <Link to="/forgot" className="small">Forgot your password?</Link>
      </form>
    </AuthShell>
  );
}

export function Register() {
  useTitle('Create an account');
  const { user, setUser } = useAccount();
  const { bind, busy, onSubmit, general } = useForm({ name: '', businessName: '', email: '', password: '' }, async (form) =>
    setUser((await post('/auth/register', { ...form, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone })).user),
  );
  if (user) return <Navigate to="/app" replace />;
  return (
    <AuthShell title="Create an account" footer={<>Already have one? <Link to="/login">Sign in</Link></>}>
      <form className="stack" onSubmit={onSubmit}>
        <Field label="Your name" required maxLength={80} autoComplete="name" {...bind('name')} />
        <Field label="Clinic or shop name (optional)" maxLength={120} autoComplete="organization" {...bind('businessName')} />
        <Field label="Email" type="email" required autoComplete="email" help="Expiry reminders go here" {...bind('email')} />
        <Field label="Password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" help="At least 8 characters" {...bind('password')} />
        {general}
        <Button type="submit" block busy={busy}>Create account</Button>
      </form>
    </AuthShell>
  );
}

export function Forgot() {
  useTitle('Reset password');
  const { user, setUser } = useAccount();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const request = useForm({ email: '' }, async (form) => {
    await post('/auth/forgot', form);
    setEmail(form.email);
  });
  const reset = useForm({ password: '' }, async (form) => setUser((await post('/auth/reset', { email, code, ...form })).user));
  if (user) return <Navigate to="/app" replace />;
  if (!email) {
    return (
      <AuthShell title="Reset your password" intro="We will email you a 6-digit code." footer={<Link to="/login">Back to sign in</Link>}>
        <form className="stack" onSubmit={request.onSubmit}>
          <Field label="Email" type="email" required autoComplete="email" {...request.bind('email')} />
          {request.general}
          <Button type="submit" block busy={request.busy}>Send code</Button>
        </form>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="Check your email" intro={`If ${email} has an account, a code is on its way.`} footer={<button type="button" className="link-btn" onClick={() => { setEmail(''); setCode(''); }}>Use another email</button>}>
      <form className="stack" onSubmit={reset.onSubmit}>
        <CodeInput value={code} onChange={setCode} />
        <Field label="New password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" help="At least 8 characters" {...reset.bind('password')} />
        {reset.general}
        <Button type="submit" block busy={reset.busy} disabled={!/^\d{6}$/.test(code)}>Set new password</Button>
      </form>
    </AuthShell>
  );
}
