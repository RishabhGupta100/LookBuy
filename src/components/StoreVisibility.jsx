import { CircleAlert, CircleCheck, LocateFixed, MapPin } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAccount } from '../lib/account.jsx';
import { api, post, put } from '../lib/api.js';
import { useLoad } from '../lib/hooks.js';
import { currentPosition } from '../lib/location.js';
import { Button, Field, LoadError, Notice, Switch, useToast } from './ui.jsx';

const REQUIRED = { name: 'Enter the name people should see.', address: 'Enter the store address.', city: 'Enter the city or town.', pincode: 'Enter the 6-digit pincode.' };
const FIELDS = [...Object.keys(REQUIRED), 'phone'];

function findErrors(form, required) {
  const errors = {};
  if (required) for (const [key, message] of Object.entries(REQUIRED)) if (!form[key].trim()) errors[key] = message;
  if (form.pincode.trim() && !/^[1-9]\d{5}$/.test(form.pincode.trim())) errors.pincode = 'Enter a 6-digit pincode.';
  if (form.phone.trim() && !/^\+?[\d\s()-]{8,18}$/.test(form.phone.trim())) errors.phone = 'Enter a valid phone number.';
  return errors;
}

const PLACED = {
  pin: ['Your store is set on the map from your location.', true],
  address: ['Your address was found on the map.', true],
  area: ['We found your area, not the exact address, so distances are shown as approximate.', false],
  '': ['We could not find this address on the map. People can still find you by medicine, but not by distance.', false],
};

function StoreForm({ store, setStore }) {
  const { user } = useAccount();
  const toast = useToast();
  const box = useRef(null);
  const [form, setForm] = useState(() => ({ ...store, name: store.name || user.businessName }));
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState('');

  const changed = FIELDS.some((key) => form[key] !== store[key]);
  const on = busy === 'show' || (store.visible && busy !== 'hide');
  const bind = (key) => ({
    value: form[key],
    error: errors[key],
    onChange: (value) => {
      setForm({ ...form, [key]: value });
      setErrors({ ...errors, [key]: undefined });
      setProblem('');
    },
  });

  const showErrors = (found, message) => {
    setErrors(found);
    setProblem(message);
    const first = FIELDS.find((key) => found[key]);
    if (first) box.current.querySelector(`[name="${first}"]`)?.focus();
  };

  const save = async (visible, action, { pin, values = form } = {}) => {
    const found = findErrors(values, visible);
    if (Object.keys(found).length) {
      showErrors(found, action === 'show' ? 'Your store is still hidden. Fill in the marked fields, then turn this on.' : visible ? 'A visible store needs these details. Fill them in, or turn visibility off first.' : '');
      return;
    }
    setBusy(action);
    setErrors({});
    setProblem('');
    try {
      const details = Object.fromEntries(FIELDS.map((key) => [key, values[key]]));
      const data = await put('/store', { ...details, visible, pin });
      setStore(data.store);
      setForm(data.store);
      toast({ show: 'Your store is now visible in search', pin: 'Saved. Check the pincode and add your shop number' }[action] ?? 'Store details saved');
    } catch (failure) {
      showErrors(failure.field in REQUIRED || failure.field === 'phone' ? { [failure.field]: failure.message } : {}, failure.message);
    }
    setBusy('');
  };

  const hide = async () => {
    setBusy('hide');
    setErrors({});
    setProblem('');
    try {
      const data = await post('/store/hide');
      setStore(data.store);
      toast('Your store is hidden from search');
    } catch (failure) {
      setProblem(`Your store is still visible. ${failure.message}`);
    }
    setBusy('');
  };

  const pin = async () => {
    setBusy('pin');
    setProblem('');
    try {
      const { lat, lng, accuracy } = await currentPosition({ digits: 5, exact: true });
      if (accuracy > 1000) throw new Error('This device only knows its rough location. Try again on a phone, at the store.');
      const { place } = await post('/store/address', { lat, lng }).catch(() => ({ place: null }));
      if (!place && !form.address.trim()) throw new Error('Your location was found, but not its address. Type the address below.');
      // An address typed by hand for this area stays: it has the shop number, and map pincodes are sometimes wrong.
      const sameArea = form.address.trim() && /^[1-9]\d{5}$/.test(form.pincode.trim()) && (!place?.pincode || place.pincode.slice(0, 3) === form.pincode.trim().slice(0, 3));
      const values = !place || sameArea ? form : { ...form, address: place.address || form.address, city: place.city || form.city, pincode: place.pincode };
      setForm(values);
      await save(store.visible, 'pin', { pin: { lat, lng }, values });
      setBusy('');
    } catch (failure) {
      setProblem(failure.message.replace(/ (Type|or type) an area or pincode( instead)?\./, ''));
      setBusy('');
    }
  };

  const placed = store.address && !changed;
  const [placedText, placedWell] = PLACED[store.locatedBy];
  return (
    <form ref={box} className="stack" noValidate onSubmit={(event) => { event.preventDefault(); save(store.visible, 'save'); }}>
      <div className={`visibility ${on ? 'on' : ''}`}>
        <Switch
          label="Enable public store visibility"
          help={busy === 'show' ? 'Turning on…' : ''}
          checked={on}
          disabled={Boolean(busy)}
          onChange={(value) => (value ? save(true, 'show') : hide())}
        />
      </div>
      {problem && <Notice tone="bad" role="alert"><p>{problem}</p></Notice>}

      <Field label="Public store name" name="name" required maxLength={80} autoComplete="organization" {...bind('name')} />
      <div className="placed">
        {placed ? (placedWell ? <CircleCheck size={18} className="good" aria-hidden="true" /> : <CircleAlert size={18} aria-hidden="true" />) : <MapPin size={18} className="good" aria-hidden="true" />}
        <p className="small">{placed ? placedText : 'At the store? We can fill in the address and save it for you.'}</p>
        <Button variant="plain" busy={busy === 'pin'} disabled={Boolean(busy)} onClick={pin}>
          {busy !== 'pin' && <LocateFixed size={18} aria-hidden="true" />} I am at the store right now
        </Button>
      </div>
      <Field label="Store address" name="address" required maxLength={200} autoComplete="street-address" help="Shop number, street and area" {...bind('address')} />
      <div className="form-grid">
        <Field label="City or town" name="city" required maxLength={60} autoComplete="address-level2" {...bind('city')} />
        <Field label="Pincode" name="pincode" required inputMode="numeric" maxLength={6} autoComplete="postal-code" {...bind('pincode')} />
      </div>
      <Field label="Contact number (optional)" name="phone" type="tel" maxLength={18} autoComplete="tel" {...bind('phone')} />

      <Button type="submit" block busy={busy === 'save'} disabled={!changed || Boolean(busy)}>Save store details</Button>
      {store.visible && <Link className="small" style={{ justifySelf: 'center' }} to="/find">Open medicine search</Link>}
      <p className="muted small">People see your store details, the medicines they search for, their MRP and whether you have them. Quantities, batches, suppliers, notes and your account stay private.</p>
    </form>
  );
}

export default function StoreVisibility() {
  const { data, error, reload, setData } = useLoad(() => api('/store'));
  const store = data?.store;
  return (
    <section className="panel stack" aria-labelledby="discover">
      <div className="discover-head">
        <span className="discover-icon" aria-hidden="true"><MapPin size={22} /></span>
        <div>
          <h2 id="discover">Let users discover you</h2>
          <p className="muted small">Make your medical store visible to people searching for medicines on our platform. Add your store details and enable public discoverability to help potential customers find you.</p>
        </div>
      </div>
      {error ? <LoadError error={error} onRetry={reload} /> : store ? <StoreForm store={store} setStore={(next) => setData({ store: next })} /> : <div className="skeleton" style={{ height: 480 }} aria-busy="true" />}
    </section>
  );
}
