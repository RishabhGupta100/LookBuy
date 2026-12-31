import { AlarmClock, Minus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { imageUrl, post, put, remove } from '../lib/api.js';
import { bucketOf, daysLeftText, formValue, fullDate, packDate } from '../lib/dates.js';
import { quantityText } from './MedicineCard.jsx';
import MedicineForm, { FORMS } from './MedicineForm.jsx';
import { Button, Notice, Sheet, useToast } from './ui.jsx';

export const toForm = (medicine) => ({
  ...Object.fromEntries(['name', 'composition', 'form', 'manufacturer', 'batchNo', 'unit', 'supplier', 'location', 'notes'].map((key) => [key, medicine[key]])),
  quantity: medicine.quantity || '',
  mrp: medicine.mrp ?? '',
  reminderDays: medicine.reminderDays ?? '',
  expiryDate: formValue(medicine.expiryDate, medicine.expiryPrecision),
  manufactureDate: formValue(medicine.manufactureDate, medicine.manufacturePrecision),
});

export default function MedicineSheet({ medicine, defaultDays, onChange, onRemove, onClose }) {
  const [mode, setMode] = useState('view');
  const [amount, setAmount] = useState(1);
  const [stockOpen, setStockOpen] = useState(false);
  const [busy, setBusy] = useState('');
  const toast = useToast();
  const finished = medicine.status === 'finished';
  const expired = medicine.daysLeft < 0;
  const snoozeDays = Math.min(15, medicine.daysLeft);

  const act = async (name, request, message, after) => {
    setBusy(name);
    try {
      const data = await request();
      if (data) onChange(data.medicine);
      toast(typeof message === 'function' ? message(data?.medicine) : message);
      after?.();
    } catch (error) {
      toast(error.message, 'bad');
    }
    setBusy('');
  };
  const path = `/medicines/${medicine.id}`;
  const facts = [
    ['Manufactured', packDate(medicine.manufactureDate, medicine.manufacturePrecision)],
    ['Expiry', packDate(medicine.expiryDate, medicine.expiryPrecision)],
    ['In stock', finished ? 'None' : quantityText(medicine)],
    ['Batch', medicine.batchNo],
    ['Kept in', medicine.location],
    ['Type', FORMS.find(([id]) => id === medicine.form)?.[1]],
    ['MRP', medicine.mrp != null && `₹${medicine.mrp.toLocaleString('en-IN', { minimumFractionDigits: medicine.mrp % 1 ? 2 : 0 })}`],
    ['Manufacturer', medicine.manufacturer],
    ['Supplier', medicine.supplier],
    ['Composition', medicine.composition],
    ['Notes', medicine.notes],
  ].filter(([, value]) => value);

  const stockControls = (
    <div className="use-box">
      <div className="stepper" role="group" aria-label="How many">
        <button type="button" className="icon-btn" aria-label="One fewer" disabled={amount <= 1} onClick={() => setAmount(amount - 1)}><Minus size={18} /></button>
        <output className="num">{Math.min(amount, medicine.quantity)}</output>
        <button type="button" className="icon-btn" aria-label="One more" disabled={amount + 1 > medicine.quantity} onClick={() => setAmount(amount + 1)}><Plus size={18} /></button>
      </div>
      <Button
        busy={busy === 'use'}
        disabled={Boolean(busy)}
        variant={expired ? 'plain' : 'primary'}
        onClick={() => act('use', () => post(`${path}/use`, { quantity: Math.min(amount, medicine.quantity) }), (next) => (next.status === 'finished' ? 'All used. Moved to Finished' : `${quantityText(next)} left`), () => setAmount(1))}
      >
        {expired ? 'Remove from stock' : 'Mark used'}
      </Button>
      <Button variant="plain" busy={busy === 'finish'} disabled={Boolean(busy)} onClick={() => act('finish', () => post(`${path}/finish`), 'Moved to Finished')}>{expired ? 'Discarded all' : 'None left'}</Button>
    </div>
  );

  return (
    <Sheet title={mode === 'edit' ? 'Edit medicine' : medicine.name} onClose={onClose}>
      {(close) => {
        if (mode === 'edit') {
          return (
            <MedicineForm
              initial={toForm(medicine)}
              defaultDays={defaultDays}
              submitLabel="Save changes"
              onSubmit={async (form) => {
                const data = await put(path, form);
                onChange(data.medicine);
                toast('Changes saved');
                setMode('view');
              }}
            />
          );
        }
        if (mode === 'delete') {
          return (
            <div className="stack">
              <Notice tone="bad">
                This removes <strong>{medicine.name}</strong>, its photos and its reminders. It cannot be undone. To keep a record, mark it as finished instead.
              </Notice>
              <div className="row wrap">
                <Button variant="danger" busy={busy === 'delete'} onClick={() => act('delete', () => remove(path), 'Medicine deleted', () => { close(); setTimeout(() => onRemove(medicine.id), 150); })}>Delete medicine</Button>
                <Button variant="plain" onClick={() => setMode('view')}>Keep it</Button>
              </div>
            </div>
          );
        }
        return (
          <div className="stack">
            <span className={`tag ${finished ? '' : bucketOf(medicine.daysLeft)}`} style={{ justifySelf: 'start' }}>{finished ? 'Finished' : daysLeftText(medicine.daysLeft)}</span>
            {medicine.images.length > 0 && (
              <div className="sheet-photos">{medicine.images.map((id, i) => <img key={id} src={imageUrl(id)} crossOrigin="use-credentials" alt={`${medicine.name}, photo ${i + 1}`} />)}</div>
            )}
            <dl className="facts">
              {facts.map(([label, value]) => (label === 'In stock' && !finished ? (
                <div key={label} className={`stock ${stockOpen ? 'open' : ''}`}>
                  <dt>{label}</dt>
                  <dd className="stock-value">
                    {value}
                    <button type="button" className="stock-edit" aria-label="Change stock" title="Change stock" aria-expanded={stockOpen} onClick={() => setStockOpen(!stockOpen)}>
                      {stockOpen ? <X size={16} aria-hidden="true" /> : <Pencil size={15} aria-hidden="true" />}
                    </button>
                  </dd>
                  <dd className="stock-body"><div>{stockControls}</div></dd>
                </div>
              ) : <div key={label}><dt>{label}</dt><dd>{value}</dd></div>))}
            </dl>
            {medicine.snoozedUntil && !finished && !expired && <p className="small muted">Reminders are paused until {fullDate(medicine.snoozedUntil)}.</p>}
            <div className="sheet-actions">
              {!finished && medicine.daysLeft > 0 && medicine.daysLeft <= 90 && (
                <Button variant="plain" className="wide" busy={busy === 'snooze'} disabled={Boolean(busy)} onClick={() => act('snooze', () => post(`${path}/snooze`, { days: snoozeDays }), `Reminder paused for ${snoozeDays} day${snoozeDays === 1 ? '' : 's'}`)}>
                  <AlarmClock size={17} /> Snooze {snoozeDays} day{snoozeDays === 1 ? '' : 's'}
                </Button>
              )}
              <Button onClick={() => setMode('edit')}><Pencil size={17} /> {finished ? 'Edit or restock' : 'Edit'}</Button>
              <Button variant="danger-soft" onClick={() => setMode('delete')}><Trash2 size={17} /> Delete</Button>
            </div>
          </div>
        );
      }}
    </Sheet>
  );
}
