import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { packDate } from '../lib/dates.js';
import { Accordion, Button, DateField, Field } from './ui.jsx';

export const UNITS = ['strips', 'boxes', 'bottles', 'vials', 'ampoules', 'tubes', 'tablets', 'pieces', 'kits'];
export const FORMS = [
  ['tablet', 'Tablet'], ['capsule', 'Capsule'], ['syrup', 'Syrup'], ['injection', 'Injection'], ['vial', 'Vial'], ['cream', 'Cream or gel'],
  ['drops', 'Drops'], ['inhaler', 'Inhaler'], ['powder', 'Powder'], ['device', 'Device or kit'], ['other', 'Other'],
];
export const unitFor = { syrup: 'bottles', drops: 'bottles', injection: 'vials', vial: 'vials', cream: 'tubes', inhaler: 'pieces', powder: 'boxes', device: 'pieces' };

const isDate = (text) => {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(text);
  if (!match) return false;
  const [, y, m, d = '01'] = match;
  const date = new Date(Date.UTC(+y, +m - 1, +d));
  return +y >= 2000 && date.getUTCMonth() === +m - 1 && date.getUTCDate() === +d;
};

function check(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Enter the medicine name.';
  if (!form.expiryDate) errors.expiryDate = 'Enter the expiry date.';
  else if (!isDate(form.expiryDate)) errors.expiryDate = 'Enter a month and a 4-digit year.';
  if (form.manufactureDate && !isDate(form.manufactureDate)) errors.manufactureDate = 'Enter a month and a 4-digit year.';
  if (form.quantity === '' || !(Number(form.quantity) > 0)) errors.quantity = 'Enter how many you have.';
  if (form.mrp !== '' && !(Number(form.mrp) >= 0)) errors.mrp = 'Enter a price in rupees.';
  return errors;
}

export const emptyForm = {
  name: '', composition: '', form: 'tablet', manufacturer: '', batchNo: '', manufactureDate: '', expiryDate: '',
  quantity: '', unit: 'strips', mrp: '', supplier: '', location: '', notes: '', reminderDays: '',
};

/** confirm: { reasons, crop } when the photo reader was unsure of the expiry date. */
export default function MedicineForm({ initial, confirm, defaultDays, submitLabel, onSubmit, secondary }) {
  const [form, setForm] = useState({ ...emptyForm, ...initial });
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState('');
  const [confirmed, setConfirmed] = useState(!confirm);
  const root = useRef(null);

  useEffect(() => {
    if (Object.keys(errors).length) root.current.querySelector('[aria-invalid="true"]')?.focus();
  }, [errors]);

  const bind = (key) => ({
    value: form[key],
    error: errors[key],
    onChange: (value) => {
      setForm((current) => ({ ...current, [key]: value }));
      if (errors[key]) setErrors(({ [key]: _, ...rest }) => rest);
    },
  });

  const submit = async (action) => {
    const found = check(form);
    if (!found.expiryDate && !confirmed) found.expiryDate = 'Compare this date with the pack, then confirm it.';
    setErrors(found);
    setFailure('');
    if (Object.keys(found).length) return;
    setBusy(action);
    try {
      await onSubmit(
        { ...form, quantity: Number(form.quantity), mrp: form.mrp === '' || form.mrp === null ? null : Number(form.mrp), reminderDays: form.reminderDays ? Number(form.reminderDays) : null },
        action,
      );
    } catch (error) {
      if (error.field && error.field in form) setErrors({ [error.field]: error.message });
      else setFailure(error.message);
      setBusy('');
    }
  };

  const expiryIsDate = isDate(form.expiryDate);
  return (
    <form ref={root} className="stack" noValidate onSubmit={(event) => { event.preventDefault(); submit('save'); }}>
      <Field label="Medicine name" maxLength={120} autoComplete="off" {...bind('name')} />
      <div className={`expiry-block ${confirmed ? '' : 'unsure'}`}>
        <div className="form-grid dates">
          <DateField label="Expiry date" {...bind('expiryDate')} />
          <DateField label="Manufacturing date (optional)" {...bind('manufactureDate')} />
        </div>
        {confirm && (
          <div className="confirm">
            {confirm.crop && <img src={confirm.crop} alt="Close-up of the printed expiry date" />}
            <div>
              {confirm.reasons.map((reason) => <p key={reason} className="small">{reason}</p>)}
              <Button variant={confirmed ? 'plain' : 'primary'} disabled={!expiryIsDate} aria-pressed={confirmed} onClick={() => { setConfirmed(!confirmed); setErrors({}); }}>
                <Check size={18} /> {confirmed ? 'Date confirmed' : expiryIsDate ? `Yes, it says ${packDate(form.expiryDate.length === 7 ? `${form.expiryDate}-01` : form.expiryDate, form.expiryDate.length === 7 ? 'month' : 'day')}` : 'Enter the date first'}
              </Button>
            </div>
          </div>
        )}
      </div>
      <div className="form-grid">
        <Field label="Quantity" type="number" inputMode="decimal" min="0" step="any" {...bind('quantity')} />
        <Field label="Unit" as="select" {...bind('unit')}>
          {[...new Set([...UNITS, form.unit])].map((unit) => <option key={unit} value={unit}>{unit[0].toUpperCase() + unit.slice(1)}</option>)}
        </Field>
        <Field label="Batch number" maxLength={40} autoComplete="off" {...bind('batchNo')} />
        <Field label="Where it is kept" maxLength={80} {...bind('location')} />
      </div>
      <Accordion title="More details" startOpen={false}>
        <div className="stack" style={{ paddingTop: 4 }}>
          <Field label="Composition" maxLength={300} {...bind('composition')} />
          <div className="form-grid">
            <Field label="Type" as="select" {...bind('form')}>{FORMS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Field>
            <Field label="MRP (₹)" type="number" inputMode="decimal" min="0" step="0.01" {...bind('mrp')} />
            <Field label="Manufacturer" maxLength={120} {...bind('manufacturer')} />
            <Field label="Supplier" maxLength={120} {...bind('supplier')} />
          </div>
          <Field label="Remind me" as="select" {...bind('reminderDays')}>
            <option value="">My usual setting ({defaultDays.join(', ')} days before)</option>
            {[...new Set([3, 7, 15, 30, 60, 90, Number(form.reminderDays)])].filter(Boolean).sort((a, b) => a - b).map((days) => <option key={days} value={days}>{days} days before</option>)}
          </Field>
          <Field label="Notes" as="textarea" maxLength={500} {...bind('notes')} />
        </div>
      </Accordion>
      {failure && <p className="error-text" role="alert">{failure}</p>}
      <div className="row wrap form-actions">
        <Button type="submit" busy={busy === 'save'} disabled={Boolean(busy)}>{submitLabel}</Button>
        {secondary && <Button variant="plain" busy={busy === 'another'} disabled={Boolean(busy)} onClick={() => submit('another')}>{secondary}</Button>}
      </div>
    </form>
  );
}
