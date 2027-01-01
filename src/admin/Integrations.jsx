import { ExternalLink } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Field, LoadError, Notice, Switch, useToast } from '../components/ui.jsx';
import { api, post, put, remove } from '../lib/api.js';
import { timeAgo } from '../lib/dates.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { useAdmin } from './shared.jsx';

function state(item) {
  if (item.id === 'gemini' && !(item.hasSecret && item.enabled)) return ['safe', 'PingPharma agent is reading photos'];
  if (item.planned) return ['', item.hasSecret ? 'Saved for later' : 'Coming later'];
  if (!item.hasSecret) return ['watch', 'Not connected'];
  if (!item.enabled) return ['', 'Turned off'];
  if (item.lastCheck && !item.lastCheck.ok) return ['expired', 'Check failed'];
  return item.lastCheck ? ['safe', 'Working'] : ['', 'Not checked yet'];
}

/** Model names for a drop-down. The saved one always stays in the list. */
function ModelOptions({ field, value, models }) {
  const options = models ?? field.options;
  return (
    <>
      {field.optional && <option value="">None</option>}
      {value && !options.some((option) => option.value === value) && <option value={value}>{value}</option>}
      {options.map((option) => <option key={option.value} value={option.value}>{option.label} ({option.value})</option>)}
    </>
  );
}

function Integration({ item, editable, onSaved, onChecked }) {
  const [settings, setSettings] = useState(item.settings);
  const [secret, setSecret] = useState('');
  const [password, setPassword] = useState('');
  const [testTo, setTestTo] = useState('');
  const [removing, setRemoving] = useState(false);
  const wasEnabled = item.hasSecret ? item.enabled : !item.optional;
  const [enabled, setEnabled] = useState(wasEnabled);
  const [models, setModels] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const toast = useToast();
  const [tone, label] = state(item);
  const dirty = secret || enabled !== wasEnabled || item.fields.some(({ key }) => String(settings[key]) !== String(item.settings[key]));

  // Optional ones start with the switch, and the key and settings only matter while it is on.
  const open = !item.optional || enabled;
  const loadsModels = item.liveModels && item.hasSecret && editable && open;

  useEffect(() => {
    if (!loadsModels) return undefined;
    let current = true;
    api(`/admin/integrations/${item.id}/models`)
      .then((data) => current && data.models.length && setModels(data.models))
      .catch(() => {}); // The built-in list stays.
    return () => { current = false; };
  }, [item.id, loadsModels]);

  const turn = (on) => {
    setEnabled(on);
    setError('');
    if (!on && item.optional) {
      setSettings(item.settings);
      setSecret('');
    }
  };
  const check = async () => {
    setBusy('check');
    try {
      const data = await post(`/admin/integrations/${item.id}/check`);
      onChecked(item.id, data.check);
    } catch (failure) {
      setError(failure.message);
    }
    setBusy('');
  };
  const save = async (event) => {
    event.preventDefault();
    setBusy('save');
    setError('');
    try {
      const data = await put(`/admin/integrations/${item.id}`, {
        settings,
        enabled,
        ...(secret && { secret }),
        ...(password && { password }),
      });
      setSecret('');
      setPassword('');
      onSaved(data.integrations);
      toast(`${item.name} saved`);
      if (enabled) await check();
    } catch (failure) {
      setError(failure.message);
    }
    setBusy('');
  };
  const drop = async () => {
    setBusy('remove');
    setError('');
    try {
      const data = await remove(`/admin/integrations/${item.id}`, { password });
      setPassword('');
      setSecret('');
      setRemoving(false);
      onSaved(data.integrations);
      toast(`${item.name} key removed`);
    } catch (failure) {
      setError(failure.message);
    }
    setBusy('');
  };
  const sendTest = async () => {
    setBusy('test');
    setError('');
    try {
      const data = await post('/admin/integrations/brevo/test-email', { email: testTo });
      toast(data.message);
      setTestTo('');
    } catch (failure) {
      setError(failure.message);
    }
    setBusy('');
  };

  const toggle = <Switch label={item.switchLabel} help={item.switchHelp} checked={enabled} onChange={turn} disabled={!editable} />;
  return (
    <form className="panel integration" onSubmit={save}>
      <div>
        <h2>{item.name}</h2>
        <p className="muted">{item.purpose}.</p>
        <span className={`tag ${tone}`}>{label}</span>
        {item.lastCheck && open && <p className="small muted">{item.lastCheck.message} Checked {timeAgo(item.lastCheck.at).toLowerCase()}.</p>}
        <a className="small ext" href={item.keyUrl} target="_blank" rel="noreferrer">Where to get the key <ExternalLink size={14} aria-hidden="true" /></a>
      </div>
      <fieldset className="stack plain-fieldset" disabled={!editable}>
        {item.optional && toggle}
        {open && (
          <>
            <Field label={item.hasSecret ? `${item.secretLabel}: saved, ends in ${item.secretHint.slice(-4)}` : item.secretLabel} type="password" autoComplete="new-password" spellCheck="false" value={secret} onChange={setSecret} help={item.hasSecret ? 'Leave empty to keep the saved key.' : 'Stored encrypted. It is never shown again after saving.'} />
            {item.fields.map((field) => (
              <Field key={field.key} as={field.type === 'select' ? 'select' : 'input'} label={field.optional ? `${field.label} (optional)` : field.label} type={field.type ?? 'text'} min={field.min} max={field.max} help={field.help} autoComplete="off" value={settings[field.key]} onChange={(value) => setSettings({ ...settings, [field.key]: value })}>
                {field.type === 'select' ? <ModelOptions field={field} value={settings[field.key]} models={models} /> : undefined}
              </Field>
            ))}
          </>
        )}
        {!item.planned && !item.optional && toggle}
        {editable && (secret || removing) && (
          <Field
            label="Your admin password"
            type="password"
            autoComplete="current-password"
            help={removing ? 'Confirm your password to remove the saved key.' : 'Confirm your password to save a new key.'}
            value={password}
            onChange={setPassword}
          />
        )}
        {error && <p className="error-text" role="alert">{error}</p>}
        {editable && !removing && (
          <div className="row wrap">
            <Button type="submit" busy={busy === 'save'} disabled={!dirty || Boolean(busy) || (Boolean(secret) && !password)}>Save</Button>
            {item.hasSecret && item.enabled && enabled && <Button variant="plain" busy={busy === 'check'} disabled={Boolean(busy) || Boolean(dirty)} onClick={check}>Check connection</Button>}
            {item.hasSecret && <Button variant="quiet" disabled={Boolean(busy)} onClick={() => { setRemoving(true); setError(''); }}>Remove key</Button>}
          </div>
        )}
        {editable && removing && (
          <div className="row wrap">
            <Button variant="danger" busy={busy === 'remove'} disabled={!password || Boolean(busy)} onClick={drop}>Confirm remove key</Button>
            <Button variant="plain" disabled={Boolean(busy)} onClick={() => { setRemoving(false); setPassword(''); setError(''); }}>Cancel</Button>
          </div>
        )}
        {editable && item.id === 'brevo' && item.hasSecret && item.enabled && enabled && !dirty && !removing && (
          <div className="row wrap" style={{ paddingTop: 12, borderTop: '1px solid var(--line)' }}>
            <div style={{ flex: '1 1 220px' }}>
              <Field label="Send a test email to" type="email" autoComplete="off" value={testTo} onChange={setTestTo} />
            </div>
            <Button variant="plain" busy={busy === 'test'} disabled={!testTo.trim() || Boolean(busy)} onClick={sendTest}>Send test email</Button>
          </div>
        )}
      </fieldset>
    </form>
  );
}

export default function Integrations() {
  useTitle('Integrations');
  const { can } = useAdmin();
  const { data, error, reload, setData } = useLoad(() => api('/admin/integrations'));
  const [running, setRunning] = useState(false);
  const toast = useToast();
  const editable = can('integrations.manage');
  if (error) return <LoadError error={error} onRetry={reload} />;
  if (!data) return <div className="skeleton" style={{ height: 420 }} aria-busy="true" />;

  const runNow = async () => {
    setRunning(true);
    try {
      const { summary } = await post('/admin/reminders/run');
      toast(`Checked ${summary.users} users: ${summary.notifications} new reminders, ${summary.emails} emails and ${summary.whatsapp} WhatsApp messages sent`);
    } catch (failure) {
      toast(failure.message, 'bad');
    }
    setRunning(false);
  };
  return (
    <div className="stack" style={{ gap: 24 }}>
      <h1>Integrations</h1>
      {!editable && <Notice>Only an admin can change these settings.</Notice>}
      {data.integrations.map((item) => (
        <Integration
          key={`${item.id}${item.updatedAt}`}
          item={item}
          editable={editable}
          onSaved={(integrations) => setData({ integrations })}
          onChecked={(id, check) => setData((current) => ({ integrations: current.integrations.map((entry) => (entry.id === id ? { ...entry, lastCheck: check } : entry)) }))}
        />
      ))}
      {editable && (
        <section className="panel row wrap between">
          <div><h2>Daily reminders</h2><p className="muted">Reminders are found at midnight and sent in the morning by themselves, by email and WhatsApp. Run now sends everything waiting at once, and never sends the same reminder twice.</p></div>
          <Button variant="plain" busy={running} onClick={runNow}>Run now</Button>
        </section>
      )}
    </div>
  );
}
