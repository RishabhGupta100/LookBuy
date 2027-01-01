import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button, Field, LoadError, Sheet, Switch, useToast } from '../components/ui.jsx';
import { api, post, put, remove } from '../lib/api.js';
import { fullDate } from '../lib/dates.js';
import { useLoad } from '../lib/hooks.js';
import { MONTHS, rupees } from '../lib/plans.js';

const AMOUNT = /^\d{1,7}(\.\d{1,2})?$/;
const COUNT = /^[1-9]\d{0,5}$/;
const text = (value) => String(value ?? '');
const offText = ({ type, value, maxDiscount }) => (type === 'percent' ? `${value}% off${maxDiscount ? `, up to ${rupees(maxDiscount)}` : ''}` : `${rupees(value)} off`);

const toForm = (coupon) => ({
  code: coupon?.code ?? '',
  type: coupon?.type ?? 'percent',
  value: text(coupon?.value),
  maxDiscount: text(coupon?.maxDiscount),
  minAmount: text(coupon?.minAmount),
  endsOn: coupon?.endsOn ?? '',
  maxUses: text(coupon?.maxUses),
  perUser: coupon ? text(coupon.perUser) : '1',
  plans: coupon?.plans ?? [],
  months: coupon?.months ?? [],
  active: coupon?.active ?? true,
});

function read(form) {
  const errors = {};
  const number = (key, pattern, message) => {
    const value = form[key].trim();
    if (!value) return null;
    if (!pattern.test(value) || !Number(value)) errors[key] = message;
    return Number(value);
  };
  const body = {
    code: form.code.trim().toUpperCase(),
    type: form.type,
    value: number('value', AMOUNT, 'Enter a number above 0.'),
    maxDiscount: form.type === 'percent' ? number('maxDiscount', AMOUNT, 'Enter an amount, such as 200.') : null,
    minAmount: number('minAmount', AMOUNT, 'Enter an amount, such as 500.'),
    endsOn: form.endsOn || null,
    maxUses: number('maxUses', COUNT, 'Enter a whole number, 1 or more.'),
    perUser: number('perUser', COUNT, 'Enter a whole number, 1 or more.'),
    plans: form.plans,
    months: form.months,
    active: form.active,
  };
  if (!/^[A-Z0-9_-]{3,30}$/.test(body.code)) errors.code = 'Use 3 to 30 letters, numbers, - or _, without spaces.';
  if (body.value === null) errors.value = form.type === 'percent' ? 'Enter the percentage.' : 'Enter the amount.';
  else if (form.type === 'percent' && body.value > 100) errors.value = 'A percentage cannot be over 100.';
  return { errors, body };
}

/** Several can be chosen. None chosen means all. */
function Choices({ label, options, chosen, onChange }) {
  return (
    <fieldset className="chips coupon-choices">
      <legend>{label}</legend>
      <button type="button" className="chip" aria-pressed={!chosen.length} onClick={() => onChange([])}>All</button>
      {options.map(([id, name]) => {
        const on = chosen.includes(id);
        return <button key={id} type="button" className="chip" aria-pressed={on} onClick={() => onChange(on ? chosen.filter((item) => item !== id) : [...chosen, id])}>{name}</button>;
      })}
    </fieldset>
  );
}

function CouponSheet({ coupon, plans, onClose, onSaved }) {
  const [form, setForm] = useState(() => toForm(coupon));
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState('');
  const [deleting, setDeleting] = useState(false);
  const box = useRef(null);
  const toast = useToast();
  const set = (key) => (value) => {
    setForm({ ...form, [key]: value });
    setErrors({ ...errors, [key]: undefined });
    setProblem('');
  };
  const bind = (key) => ({ name: key, value: form[key], error: errors[key], onChange: set(key) });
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
    return run('save', () => (coupon ? put(`/admin/coupons/${coupon.id}`, body) : post('/admin/coupons', body)), coupon ? 'Coupon saved' : 'Coupon created', close);
  };
  const percent = form.type === 'percent';
  const number = { inputMode: 'decimal', maxLength: 10, autoComplete: 'off' };
  return (
    <Sheet title={coupon ? `Edit ${coupon.code}` : 'Create a coupon'} onClose={onClose}>
      {(close) => deleting ? (
        <div className="stack">
          <p>Nobody can use <strong>{coupon.code}</strong> after this. Plans already bought with it stay as they are.</p>
          {problem && <p className="error-text" role="alert">{problem}</p>}
          <div className="row wrap">
            <Button variant="danger" busy={busy === 'delete'} onClick={() => run('delete', () => remove(`/admin/coupons/${coupon.id}`), 'Coupon deleted', close)}>Delete coupon</Button>
            <Button variant="plain" disabled={Boolean(busy)} onClick={() => setDeleting(false)}>Cancel</Button>
          </div>
        </div>
      ) : (
        <form ref={box} className="stack" noValidate onSubmit={(event) => save(event, close)}>
          <Field label="Coupon code" required maxLength={30} autoComplete="off" spellCheck="false" help="What users type, such as DIWALI20" {...bind('code')} onChange={(value) => set('code')(value.toUpperCase())} />
          <div className="form-grid">
            <Field label="Discount type" as="select" {...bind('type')}>
              <option value="percent">Percentage</option>
              <option value="amount">Fixed amount</option>
            </Field>
            <Field label={percent ? 'Discount in %' : 'Discount in ₹'} required {...number} {...bind('value')} />
            {percent && <Field label="Max discount in ₹ (optional)" {...number} {...bind('maxDiscount')} />}
            <Field label="Min order in ₹ (optional)" {...number} {...bind('minAmount')} />
            <Field label="Total uses (optional)" {...number} help="Empty means no limit" {...bind('maxUses')} />
            <Field label="Uses per user" {...number} help="Empty means no limit" {...bind('perUser')} />
          </div>
          <Field label="Last day (optional)" type="date" help="Works until the end of this day" {...bind('endsOn')} />
          {plans.length > 0 && <Choices label="Works for these plans" options={plans.map(({ id, name }) => [id, name])} chosen={form.plans} onChange={set('plans')} />}
          <Choices label="Works for these durations, in months" options={MONTHS.map((months) => [months, months])} chosen={form.months} onChange={set('months')} />
          <Switch label="Coupon is active" checked={form.active} onChange={set('active')} />
          {problem && <p className="error-text" role="alert">{problem}</p>}
          <div className="row wrap">
            <Button type="submit" busy={busy === 'save'}>{coupon ? 'Save coupon' : 'Create coupon'}</Button>
            {coupon && <Button variant="quiet" disabled={Boolean(busy)} onClick={() => { setDeleting(true); setProblem(''); }}>Delete</Button>}
          </div>
        </form>
      )}
    </Sheet>
  );
}

export default function Coupons({ plans }) {
  const { data, error, reload } = useLoad(() => api('/admin/coupons'));
  const [open, setOpen] = useState(null);
  const worksFor = ({ plans: ids, months }) => {
    const names = ids.map((id) => plans.find((plan) => plan.id === id)?.name ?? 'Deleted plan').join(', ') || 'All plans';
    return months.length ? `${names}, ${[...months].sort((a, b) => a - b).join(', ')} months` : names;
  };
  const state = ({ active, expired, maxUses, used }) => (!active ? ['', 'Off'] : expired ? ['expired', 'Expired'] : maxUses && used >= maxUses ? ['watch', 'Used up'] : ['safe', 'Active']);
  return (
    <section className="coupons" aria-labelledby="coupons">
      <div className="page-head"><h2 id="coupons">Coupons</h2>{data && <Button variant="plain" onClick={() => setOpen('new')}><Plus size={18} /> Create coupon</Button>}</div>
      {error ? <LoadError error={error} onRetry={reload} /> : !data ? <div className="skeleton" style={{ height: 160 }} aria-busy="true" /> : data.coupons.length ? (
        <div className="panel table-wrap">
          <table className="table">
            <thead><tr><th>Code</th><th>Works for</th><th>Used</th><th>Last day</th><th>Status</th></tr></thead>
            <tbody>
              {data.coupons.map((coupon) => {
                const [tone, label] = state(coupon);
                return (
                  <tr key={coupon.id}>
                    <td data-label="Code"><button type="button" className="cell-link" onClick={() => setOpen(coupon)}>{coupon.code}</button><span className="muted small">{offText(coupon)}</span></td>
                    <td data-label="Works for">{worksFor(coupon)}</td>
                    <td data-label="Used">{coupon.used}{coupon.maxUses ? ` of ${coupon.maxUses}` : ''}</td>
                    <td data-label="Last day">{coupon.endsOn ? fullDate(coupon.endsOn) : <span className="muted">No end</span>}</td>
                    <td data-label="Status"><span className={`tag ${tone}`}>{label}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty panel"><h3>No coupons yet</h3><p>Create a code that takes a percentage or a fixed amount off a plan.</p></div>
      )}
      {open && <CouponSheet coupon={open === 'new' ? null : open} plans={plans} onClose={() => setOpen(null)} onSaved={reload} />}
    </section>
  );
}
