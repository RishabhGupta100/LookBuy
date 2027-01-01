import { Check, Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button, Field, LoadError, Sheet, Switch, useToast } from '../components/ui.jsx';
import { api, post, put, remove } from '../lib/api.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { MONTHS, monthsText, planLimits, rupees } from '../lib/plans.js';
import Coupons from './Coupons.jsx';

const AMOUNT = /^\d{1,7}(\.\d{1,2})?$/;

const limitsToForm = (limits) => ({
  shelfLimit: String(limits?.shelfLimit ?? ''),
  reminderEmails: String(limits?.reminderEmails ?? 1),
  whatsapp: limits?.whatsapp ?? false,
});

function readLimits(form, errors) {
  const whole = (key, max) => {
    const value = form[key].trim();
    if (!/^[1-9]\d{0,3}$/.test(value) || Number(value) > max) errors[key] = `Enter a number from 1 to ${max}.`;
    return Number(value);
  };
  return { shelfLimit: whole('shelfLimit', 2000), reminderEmails: whole('reminderEmails', 20), whatsapp: form.whatsapp };
}

/** The same three limits for a plan and for people without one. */
const LimitFields = ({ bind }) => {
  const whatsapp = bind('whatsapp');
  return (
    <>
      <div className="form-grid">
        <Field label="Shelf capacity" required inputMode="numeric" maxLength={4} autoComplete="off" help="Medicines at one time, up to 2000" {...bind('shelfLimit')} />
        <Field label="Reminder emails" required inputMode="numeric" maxLength={2} autoComplete="off" help="Addresses, counting the user's own" {...bind('reminderEmails')} />
      </div>
      <Switch label="WhatsApp reminders" help="Needs WhatsApp set up in Integrations." checked={whatsapp.value} onChange={whatsapp.onChange} />
    </>
  );
};

const toForm = (plan) => ({
  ...limitsToForm(plan),
  name: plan?.name ?? '',
  description: plan?.description ?? '',
  features: plan?.features.join('\n') ?? '',
  badge: plan?.badge ?? '',
  position: String(plan?.position ?? 1),
  active: plan?.active ?? true,
  ...Object.fromEntries(MONTHS.flatMap((months) => {
    const saved = plan?.prices.find((entry) => entry.months === months);
    return [[`price${months}`, String(saved?.price ?? '')], [`old${months}`, String(saved?.oldPrice ?? '')]];
  })),
});

/** Checks the form, and turns it into what the server expects. */
function read(form) {
  const errors = {};
  const prices = [];
  if (!form.name.trim()) errors.name = 'Enter the plan name.';
  for (const months of MONTHS) {
    const price = form[`price${months}`].trim();
    const old = form[`old${months}`].trim();
    if (price && !AMOUNT.test(price)) errors[`price${months}`] = 'Enter an amount, such as 499.';
    else if (!price && old) errors[`price${months}`] = 'Enter the price too.';
    if (old && !AMOUNT.test(old)) errors[`old${months}`] = 'Enter an amount, such as 999.';
    else if (old && price && Number(old) <= Number(price)) errors[`old${months}`] = 'Must be more than the price.';
    if (price) prices.push({ months, price: Number(price), oldPrice: old ? Number(old) : null });
  }
  if (!prices.length && !Object.keys(errors).some((key) => key.startsWith('price'))) errors.price1 = 'Enter a price for at least one duration.';
  if (!/^[1-9]\d{0,2}$/.test(form.position.trim())) errors.position = 'Enter a number from 1 to 999.';
  const limits = readLimits(form, errors);
  const features = form.features.split('\n').map((line) => line.trim()).filter(Boolean);
  if (features.length > 20) errors.features = 'Add up to 20 features.';
  else if (features.some((line) => line.length > 120)) errors.features = 'Keep each feature under 120 characters.';
  return { errors, body: { ...limits, name: form.name, description: form.description, badge: form.badge, features, prices, active: form.active, position: Number(form.position) } };
}

function PlanSheet({ plan, onClose, onSaved }) {
  const [form, setForm] = useState(() => toForm(plan));
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState('');
  const [deleting, setDeleting] = useState(false);
  const box = useRef(null);
  const toast = useToast();
  const bind = (key) => ({
    name: key,
    value: form[key],
    error: errors[key],
    onChange: (value) => {
      setForm({ ...form, [key]: value });
      setErrors({ ...errors, [key]: undefined });
      setProblem('');
    },
  });
  const showErrors = (found) => {
    setErrors(found);
    [...box.current.elements].find(({ name }) => found[name])?.focus();
  };
  const run = async (name, request, message, close) => {
    setBusy(name);
    setProblem('');
    try {
      await request();
      toast(message);
      onSaved();
      close();
    } catch (error) {
      if (error.field in form) showErrors({ [error.field]: error.message });
      else setProblem(error.message);
      setBusy('');
    }
  };
  const save = (event, close) => {
    event.preventDefault();
    const { errors: found, body } = read(form);
    if (Object.keys(found).length) return showErrors(found);
    return run('save', () => (plan ? put(`/admin/plans/${plan.id}`, body) : post('/admin/plans', body)), plan ? 'Plan saved' : 'Plan created', close);
  };
  return (
    <Sheet title={plan ? `Edit ${plan.name}` : 'Create a plan'} onClose={onClose}>
      {(close) => deleting ? (
        <div className="stack">
          <p>This deletes <strong>{plan.name}</strong> and its prices. It cannot be undone. To keep it for later, turn it off instead.</p>
          {problem && <p className="error-text" role="alert">{problem}</p>}
          <div className="row wrap">
            <Button variant="danger" busy={busy === 'delete'} onClick={() => run('delete', () => remove(`/admin/plans/${plan.id}`), 'Plan deleted', close)}>Delete plan</Button>
            <Button variant="plain" disabled={Boolean(busy)} onClick={() => setDeleting(false)}>Cancel</Button>
          </div>
        </div>
      ) : (
        <form ref={box} className="stack" noValidate onSubmit={(event) => save(event, close)}>
          <Field label="Plan name" required maxLength={60} autoComplete="off" {...bind('name')} />
          <Field label="Short description (optional)" as="textarea" maxLength={300} {...bind('description')} />
          <fieldset className="plain-fieldset price-rows">
            <legend>Prices in ₹</legend>
            <p className="help">Enter the total for the whole period. Leave a duration empty if you do not offer it. The old price is shown crossed out.</p>
            {MONTHS.map((months) => (
              <div key={months} className="price-row" role="group" aria-label={monthsText(months)}>
                <span>{monthsText(months)}</span>
                <Field label="Price" inputMode="decimal" maxLength={10} autoComplete="off" {...bind(`price${months}`)} />
                <Field label="Old price" inputMode="decimal" maxLength={10} autoComplete="off" {...bind(`old${months}`)} />
              </div>
            ))}
          </fieldset>
          <fieldset className="plain-fieldset stack">
            <legend className="legend-title">Limits</legend>
            <LimitFields bind={bind} />
            {plan && <p className="muted small">A change here also applies to people already on this plan.</p>}
          </fieldset>
          <Field label="More features (optional)" as="textarea" style={{ height: 132 }} help="One on each line. The limits above are listed by themselves." {...bind('features')} />
          <div className="form-grid">
            <Field label="Badge (optional)" maxLength={24} autoComplete="off" help="Such as Most popular" {...bind('badge')} />
            <Field label="Position in the list" inputMode="numeric" maxLength={3} autoComplete="off" help="1 comes first" {...bind('position')} />
          </div>
          <Switch label="Plan is active" help="Users can see and buy it. Turn off to hide it. People already on it keep it." checked={form.active} onChange={(active) => setForm({ ...form, active })} />
          {problem && <p className="error-text" role="alert">{problem}</p>}
          <div className="row wrap">
            <Button type="submit" busy={busy === 'save'}>{plan ? 'Save plan' : 'Create plan'}</Button>
            {plan && <Button variant="quiet" disabled={Boolean(busy)} onClick={() => { setDeleting(true); setProblem(''); }}>Delete</Button>}
          </div>
        </form>
      )}
    </Sheet>
  );
}

/** What people without a plan get. */
function FreeSheet({ free, onClose, onSaved }) {
  const [form, setForm] = useState(() => limitsToForm(free));
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const bind = (key) => ({ name: key, value: form[key], error: errors[key], onChange: (value) => { setForm({ ...form, [key]: value }); setErrors({ ...errors, [key]: undefined }); setProblem(''); } });
  const save = async (event, close) => {
    event.preventDefault();
    const found = {};
    const body = readLimits(form, found);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await put('/admin/free-plan', body);
      toast('Free limits saved');
      onSaved();
      close();
    } catch (error) {
      setProblem(error.message);
      setBusy(false);
    }
  };
  return (
    <Sheet title="Without a plan" onClose={onClose}>
      {(close) => (
        <form className="stack" noValidate onSubmit={(event) => save(event, close)}>
          <p className="muted">This is what every user gets for free. If you lower the capacity, nothing is deleted: people over it just cannot add more.</p>
          <LimitFields bind={bind} />
          {problem && <p className="error-text" role="alert">{problem}</p>}
          <div><Button type="submit" busy={busy}>Save limits</Button></div>
        </form>
      )}
    </Sheet>
  );
}

function PlanCard({ plan, onEdit }) {
  return (
    <li className="panel plan-card">
      <div>
        <div className="plan-tags">
          <span className={`tag ${plan.active ? 'safe' : ''}`}>{plan.active ? 'Active' : 'Off'}</span>
          {plan.badge && <span className="tag watch">{plan.badge}</span>}
        </div>
        <h2>{plan.name}</h2>
        {plan.description && <p className="muted">{plan.description}</p>}
      </div>
      <dl className="plan-prices">
        {plan.prices.map(({ months, price, oldPrice }) => (
          <div key={months}>
            <dt>{monthsText(months)}</dt>
            <dd>
              {oldPrice !== null && <><span className="sr-only">Old price </span><s className="muted small">{rupees(oldPrice)}</s> </>}
              <strong>{price ? rupees(price) : 'Free'}</strong>
              {months > 1 && price > 0 && <span className="muted small">{rupees(Math.round(price / months))} a month</span>}
            </dd>
          </div>
        ))}
      </dl>
      <ul className="plan-features">{[...planLimits(plan), ...plan.features].map((feature, i) => <li key={i}><Check size={18} aria-hidden="true" /><span>{feature}</span></li>)}</ul>
      <Button variant="plain" onClick={onEdit} aria-label={`Edit ${plan.name}`}>Edit plan</Button>
    </li>
  );
}

export default function Plans() {
  useTitle('Plans');
  const { data, error, reload } = useLoad(() => api('/admin/plans'));
  const [editingFree, setEditingFree] = useState(false);
  // null: closed, 'new': creating, otherwise the plan being edited.
  const [open, setOpen] = useState(null);
  if (error) return <LoadError error={error} onRetry={reload} />;
  if (!data) return <div className="skeleton" style={{ height: 320 }} aria-busy="true" />;
  const create = <Button onClick={() => setOpen('new')}><Plus size={18} /> Create plan</Button>;
  return (
    <>
      <div className="page-head"><h1>Plans</h1>{data.plans.length > 0 && create}</div>
      <section className="panel row wrap between free-plan" aria-labelledby="free">
        <div><h2 id="free">Without a plan</h2><p className="muted">{planLimits(data.free).join(' · ')}</p></div>
        <Button variant="plain" onClick={() => setEditingFree(true)}>Change limits</Button>
      </section>
      {editingFree && <FreeSheet free={data.free} onClose={() => setEditingFree(false)} onSaved={reload} />}
      {data.plans.length ? (
        <ul className="plans">{data.plans.map((plan) => <PlanCard key={plan.id} plan={plan} onEdit={() => setOpen(plan)} />)}</ul>
      ) : (
        <div className="empty panel">
          <h2>No plans yet</h2>
          <p>Give a plan a name, its features, and prices for 1, 3, 6 or 12 months.</p>
          {create}
        </div>
      )}
      <Coupons plans={data.plans} />
      {open && <PlanSheet plan={open === 'new' ? null : open} onClose={() => setOpen(null)} onSaved={reload} />}
    </>
  );
}
