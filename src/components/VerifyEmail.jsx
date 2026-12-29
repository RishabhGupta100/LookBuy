import { Mail } from 'lucide-react';
import { useState } from 'react';
import { useAccount } from '../lib/account.jsx';
import { post } from '../lib/api.js';
import { Button, CodeInput, Sheet, useToast } from './ui.jsx';

/** Reminder emails only go to confirmed addresses, so this stays visible until that is done. */
export default function VerifyEmail() {
  const { user, setUser } = useAccount();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const toast = useToast();

  const send = async () => {
    setBusy('send');
    setError('');
    try {
      await post('/auth/verify/send');
      toast('Code sent');
    } catch (failure) {
      setError(failure.message);
    }
    setBusy('');
  };
  const verify = async (value) => {
    setBusy('verify');
    setError('');
    try {
      const data = await post('/auth/verify', { code: value });
      toast('Email confirmed');
      setUser(data.user);
    } catch (failure) {
      setError(failure.message);
      setCode('');
      setBusy('');
    }
  };

  return (
    <>
      <div className="verify-bar">
        <Mail size={18} aria-hidden="true" />
        <span>Confirm your email to get reminders by email.</span>
        <button type="button" className="link-btn" onClick={() => setOpen(true)}>Enter code</button>
      </div>
      {open && (
        <Sheet title="Confirm your email" onClose={() => setOpen(false)}>
          <form className="stack" onSubmit={(event) => { event.preventDefault(); verify(code); }}>
            <p className="muted">Enter the 6-digit code sent to {user.email}.</p>
            <CodeInput value={code} error={error} onChange={(value) => { setCode(value); if (/^\d{6}$/.test(value) && !busy) verify(value); }} />
            <div className="row wrap">
              <Button type="submit" busy={busy === 'verify'} disabled={!/^\d{6}$/.test(code) || Boolean(busy)}>Confirm email</Button>
              <Button variant="quiet" busy={busy === 'send'} disabled={Boolean(busy)} onClick={send}>Send a new code</Button>
            </div>
          </form>
        </Sheet>
      )}
    </>
  );
}
