import { CircleCheck, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { put, remove } from '../lib/api.js';
import { bucketOf, daysLeftText, packDate } from '../lib/dates.js';
import MedicineForm, { UNITS } from './MedicineForm.jsx';
import { toForm } from './MedicineSheet.jsx';
import { Button, Field, useToast } from './ui.jsx';

/** Shown after the agent has read and saved a medicine by itself. Only the quantity is left to a person. */
export default function SavedMedicine({ medicine: saved, defaultDays, headingRef, onDone, onRemoved }) {
  const [medicine, setMedicine] = useState(saved);
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState(saved.unit);
  const [location, setLocation] = useState('');
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const toast = useToast();
  const path = `/medicines/${medicine.id}`;

  const finish = async (action) => {
    if (!(Number(quantity) > 0)) return setError('Enter how many you have.');
    setBusy(action);
    try {
      await put(path, { ...toForm(medicine), mrp: medicine.mrp, reminderDays: medicine.reminderDays, quantity: Number(quantity), unit, location });
      toast(`${medicine.name} is on your shelf`);
      onDone(action);
    } catch (failure) {
      setError(failure.message);
      setBusy('');
    }
  };
  const discard = async () => {
    setBusy('remove');
    try {
      await remove(path);
      toast('Removed from your shelf');
      onRemoved();
    } catch (failure) {
      toast(failure.message, 'bad');
      setBusy('');
    }
  };

  if (editing) {
    return (
      <div className="panel stack">
        <h1 style={{ fontSize: 20 }}>Edit details</h1>
        <MedicineForm
          initial={{ ...toForm(medicine), quantity, unit, location }}
          defaultDays={defaultDays}
          submitLabel="Save changes"
          onSubmit={async (form) => {
            const data = await put(path, form);
            setMedicine(data.medicine);
            toast('Changes saved');
            onDone('save');
          }}
        />
      </div>
    );
  }
  const facts = [
    ['Expiry', packDate(medicine.expiryDate, medicine.expiryPrecision)],
    ['Manufactured', packDate(medicine.manufactureDate, medicine.manufacturePrecision) || 'Not found'],
    ['Batch', medicine.batchNo || 'Not found'],
    ['MRP', medicine.mrp != null && `₹${medicine.mrp.toLocaleString('en-IN', { minimumFractionDigits: medicine.mrp % 1 ? 2 : 0 })}`],
    ['Manufacturer', medicine.manufacturer],
    ['Composition', medicine.composition],
  ].filter(([, value]) => value);
  return (
    <form className="panel stack" noValidate onSubmit={(event) => { event.preventDefault(); finish('save'); }}>
      <p className="saved-line"><CircleCheck size={20} aria-hidden="true" /> Read and saved to your shelf</p>
      <div className="row wrap between">
        <h1 ref={headingRef} tabIndex={-1} style={{ outline: 'none', overflowWrap: 'anywhere' }}>{medicine.name}</h1>
        <span className={`tag ${bucketOf(medicine.daysLeft)}`}>{daysLeftText(medicine.daysLeft)}</span>
      </div>
      <dl className="facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="form-grid">
        <Field label="How many do you have?" type="number" inputMode="decimal" min="0" step="any" value={quantity} error={error} onChange={(value) => { setQuantity(value); setError(''); }} />
        <Field label="Unit" as="select" value={unit} onChange={setUnit}>{[...new Set([...UNITS, unit])].map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}</Field>
      </div>
      <Field label="Kept in (optional)" maxLength={80} autoComplete="off" value={location} onChange={setLocation} />
      <div className="row wrap form-actions">
        <Button type="submit" busy={busy === 'save'} disabled={Boolean(busy)}>Done</Button>
        <Button variant="plain" busy={busy === 'another'} disabled={Boolean(busy)} onClick={() => finish('another')}>Done, add another</Button>
      </div>
      <div className="row wrap">
        <Button variant="quiet" disabled={Boolean(busy)} onClick={() => setEditing(true)}><Pencil size={17} /> Something is wrong</Button>
        <Button variant="quiet" busy={busy === 'remove'} disabled={Boolean(busy)} onClick={discard}><Trash2 size={17} /> Remove</Button>
      </div>
    </form>
  );
}
