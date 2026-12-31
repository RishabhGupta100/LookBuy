import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router';
import { PhoneArt, ShelfArt } from '../components/AuthArt.jsx';
import { Button, CodeInput, Field, Logo, useToast } from '../components/ui.jsx';
import { useAccount } from '../lib/account.jsx';
import { post } from '../lib/api.js';
import { useTitle } from '../lib/hooks.js';

/** Admins return to the admin page they came from, never to an outside address. Everyone else lands on their shelf. */
const safeAdminNext = (next) => (next && /^\/admin(?:[/?]|$)/.test(next) ? next : '/admin');

/** Shared by sign in, sign up and reset. Signing up shows the first scan, the others show a full shelf. */
export function AuthLayout() {
  const joining = useLocation().pathname === '/register';
  return (
    <div className="auth-split">
      <aside key={joining ? 'phone' : 'shelf'} className={`auth-side ${joining ? 'phone' : 'shelf'}`} aria-label="About MedShelf">
        <p className="auth-line">{joining ? 'Point your phone at a pack. The dates fill themselves in.' : 'Nothing on your shelf expires unnoticed.'}</p>
        {joining ? <PhoneArt /> : <ShelfArt />}
      </aside>
      <Outlet />
    </div>
  );
}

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
      <Link to="/" className="small muted" style={{ textDecoration: 'none' }}>← Back to home</Link>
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

function useCooldown(initialSeconds = 0) {
  const [seconds, setSeconds] = useState(initialSeconds);
  useEffect(() => {
    if (seconds <= 0) return undefined;
    const timer = setTimeout(() => setSeconds((current) => Math.max(0, current - 1)), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  return [seconds, setSeconds];
}

function VerifyEmailStep({ email, initialWait = 45, onVerified, onChangeEmail }) {
  const toast = useToast();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [wait, setWait] = useCooldown(initialWait);

  const verify = async (value) => {
    setBusy('verify');
    setError('');
    try {
      const data = await post('/auth/verify-otp', { email, code: value });
      toast('Email verified');
      onVerified(data.user);
    } catch (failure) {
      setError(failure.message);
      setCode('');
      setBusy('');
    }
  };

  const resend = async () => {
    setBusy('resend');
    setError('');
    try {
      const data = await post('/auth/resend-otp', { email });
      setWait(data.retryAfterSeconds ?? 45);
      toast('New code sent');
    } catch (failure) {
      if (failure.retryAfterSeconds) setWait(failure.retryAfterSeconds);
      setError(failure.message);
    }
    setBusy('');
  };

  return (
    <AuthShell
      title="Verify your email"
      intro={`Enter the 6-digit code we sent to ${email}. It expires in 10 minutes.`}
      footer={<button type="button" className="link-btn" onClick={onChangeEmail}>Use another email</button>}
    >
      <form className="stack" onSubmit={(event) => { event.preventDefault(); verify(code); }}>
        <CodeInput
          value={code}
          error={error}
          onChange={(value) => {
            setCode(value);
            setError('');
            if (/^\d{6}$/.test(value) && !busy) verify(value);
          }}
        />
        <Button type="submit" block busy={busy === 'verify'} disabled={!/^\d{6}$/.test(code) || Boolean(busy)}>
          Verify &amp; continue
        </Button>
        <div className="row between wrap">
          <span className="small muted">Didn&apos;t get the email?</span>
          <Button type="button" variant="quiet" busy={busy === 'resend'} disabled={wait > 0 || Boolean(busy)} onClick={resend}>
            {wait > 0 ? `Resend in ${wait}s` : 'Resend code'}
          </Button>
        </div>
      </form>
    </AuthShell>
  );
}

export function Login() {
  useTitle('Sign in');
  const { user, setUser } = useAccount();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [verify, setVerify] = useState(null);
  const { bind, busy, onSubmit, general } = useForm({ email: '', password: '' }, async (form) => {
    try {
      const data = await post('/auth/login', form);
      if (data.role === 'admin') {
        navigate(safeAdminNext(params.get('next')), { replace: true });
        return;
      }
      setUser(data.user);
    } catch (failure) {
      if (failure.code === 'unverified') {
        setVerify({ email: failure.email || form.email, wait: failure.retryAfterSeconds ?? 45 });
        return;
      }
      throw failure;
    }
  });
  if (user) return <Navigate to="/shelf" replace />;
  if (verify) {
    return (
      <VerifyEmailStep
        email={verify.email}
        initialWait={verify.wait}
        onVerified={setUser}
        onChangeEmail={() => setVerify(null)}
      />
    );
  }
  return (
    <AuthShell title="Welcome back" intro="Sign in to see what to use first." footer={<>New here? <Link to="/register">Create an account</Link></>}>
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
  const [verify, setVerify] = useState(null);
  const { bind, busy, onSubmit, general } = useForm({ name: '', businessName: '', email: '', password: '' }, async (form) => {
    const data = await post('/auth/register', { ...form, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
    if (data.requiresVerification) {
      setVerify({ email: data.email || form.email, wait: data.retryAfterSeconds ?? 45 });
      return;
    }
    setUser(data.user);
  });
  if (user) return <Navigate to="/shelf" replace />;
  if (verify) {
    return (
      <VerifyEmailStep
        email={verify.email}
        initialWait={verify.wait}
        onVerified={setUser}
        onChangeEmail={() => setVerify(null)}
      />
    );
  }
  return (
    <AuthShell title="Create your account" intro="Start with one pack. Add the rest when you like." footer={<>Already have one? <Link to="/login">Sign in</Link></>}>
      <form className="stack" onSubmit={onSubmit}>
        <Field label="Your name" required maxLength={80} autoComplete="name" {...bind('name')} />
        <Field label="Clinic or shop name (optional)" maxLength={120} autoComplete="organization" {...bind('businessName')} />
        <Field label="Email" type="email" required autoComplete="email" help="A verification code and expiry reminders go here" {...bind('email')} />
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
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [wait, setWait] = useCooldown(0);
  const [resending, setResending] = useState(false);
  const request = useForm({ email: '' }, async (form) => {
    const data = await post('/auth/forgot', form);
    setEmail(form.email);
    setWait(data.retryAfterSeconds ?? 45);
  });
  const reset = useForm({ password: '' }, async (form) => setUser((await post('/auth/reset', { email, code, ...form })).user));
  const resend = async () => {
    setResending(true);
    try {
      const data = await post('/auth/forgot', { email });
      setWait(data.retryAfterSeconds ?? 45);
      toast('Code sent');
    } catch (failure) {
      toast(failure.message, 'bad');
    }
    setResending(false);
  };
  if (user) return <Navigate to="/shelf" replace />;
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
    <AuthShell title="Check your email" intro={`We sent a 6-digit code to ${email}. It expires in 10 minutes.`} footer={<button type="button" className="link-btn" onClick={() => { setEmail(''); setCode(''); setWait(0); }}>Use another email</button>}>
      <form className="stack" onSubmit={reset.onSubmit}>
        <CodeInput value={code} onChange={setCode} />
        <Field label="New password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" help="At least 8 characters" {...reset.bind('password')} />
        {reset.general}
        <Button type="submit" block busy={reset.busy} disabled={!/^\d{6}$/.test(code)}>Set new password</Button>
        <div className="row between wrap">
          <span className="small muted">Didn&apos;t get the code?</span>
          <Button type="button" variant="quiet" busy={resending} disabled={wait > 0 || resending} onClick={resend}>
            {wait > 0 ? `Resend in ${wait}s` : 'Resend code'}
          </Button>
        </div>
      </form>
    </AuthShell>
  );
}
