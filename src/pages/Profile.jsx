import { useState } from 'react';
import StoreVisibility from '../components/StoreVisibility.jsx';
import { Button, Field, userInitials, useToast } from '../components/ui.jsx';
import { useAccount } from '../lib/account.jsx';
import { patch } from '../lib/api.js';
import { useTitle } from '../lib/hooks.js';

const TYPES = [
  ['clinic', 'Clinic'],
  ['pharmacy', 'Pharmacy'],
  ['nursing_home', 'Nursing home'],
  ['lab', 'Lab'],
  ['home', 'Home'],
  ['other', 'Other'],
];

export default function Profile() {
  useTitle('Profile');
  const { user, setUser, signOut } = useAccount();
  const toast = useToast();
  const [form, setForm] = useState({
    name: user.name,
    businessName: user.businessName,
    businessType: user.businessType,
    phone: user.phone,
    timezone: user.timezone,
  });
  const [busy, setBusy] = useState(false);

  const dirty =
    form.name !== user.name ||
    form.businessName !== user.businessName ||
    form.businessType !== user.businessType ||
    form.phone !== user.phone ||
    form.timezone !== user.timezone;

  const bind = (key) => ({ value: form[key], onChange: (value) => setForm({ ...form, [key]: value }) });
  const zones = Intl.supportedValuesOf?.('timeZone') ?? [];

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await patch('/profile', form);
      setUser(data.user);
      toast('Profile saved');
    } catch (error) {
      toast(error.message, 'bad');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page narrow">
      <h1 className="sr-only">Profile</h1>
      <div className="stack" style={{ gap: 24 }}>
        <form className="panel stack" onSubmit={submit}>
        <div className="row" style={{ gap: 16 }}>
          <span className="profile-avatar large" aria-hidden="true">{userInitials(form.name || user.name)}</span>
          <div style={{ minWidth: 0 }}>
            <strong style={{ display: 'block', fontSize: 18 }}>{form.name || user.name}</strong>
            <span className="muted small" style={{ overflowWrap: 'anywhere' }}>{user.businessName || 'Add your clinic or shop details below'}</span>
          </div>
        </div>
        <div className="form-grid">
          <Field label="Your name" required maxLength={80} autoComplete="name" {...bind('name')} />
          <Field label="Phone" type="tel" maxLength={20} autoComplete="tel" {...bind('phone')} />
          <Field label="Clinic or shop name" maxLength={120} autoComplete="organization" {...bind('businessName')} />
          <Field label="Type" as="select" {...bind('businessType')}>
            {TYPES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </Field>
        </div>
        <Field label="Time zone" as="select" {...bind('timezone')}>
          {[...new Set([form.timezone, ...zones])].map((zone) => (
            <option key={zone} value={zone}>{zone.replaceAll('_', ' ')}</option>
          ))}
        </Field>
          <Button type="submit" block busy={busy} disabled={!dirty || busy}>Save profile</Button>
        </form>
        <StoreVisibility />
        <section className="panel row wrap between">
          <div>
            <h2>Logout</h2>
            <p className="muted small">Sign out from this device.</p>
          </div>
          <Button type="button" variant="plain" onClick={() => signOut().catch((error) => toast(error.message, 'bad'))}>Logout</Button>
        </section>
      </div>
    </main>
  );
}
