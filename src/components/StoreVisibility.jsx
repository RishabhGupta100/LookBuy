import { CircleAlert, CircleCheck, LocateFixed, MapPin } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAccount } from '../lib/account.jsx';
import { api, post, put } from '../lib/api.js';
import { useLoad } from '../lib/hooks.js';
import { precisePosition } from '../lib/location.js';
import { Button, Field, LoadError, Notice, Switch, useToast } from './ui.jsx';

const REQUIRED = { name: 'Enter the name people should see.', address: 'Enter the store address.', city: 'Enter the city or town.', pincode: 'Enter the 6-digit pincode.' };
const FIELDS = [...Object.keys(REQUIRED), 'phone'];
const PINCODE = /^[1-9]\d{5}$/;
const PHONE = /^\+?[\d\s()-]{8,18}$/;
// In metres. Above EXACT the address is still a useful start, but the spot is not saved as the store's position.
const EXACT = 100;
const ROUGH = 1000;
const isComplete = (details) => Object.keys(REQUIRED).every((key) => details[key].trim());

function findErrors(form, required) {
  const errors = {};
  if (required) for (const [key, message] of Object.entries(REQUIRED)) if (!form[key].trim()) errors[key] = message;
  if (form.pincode.trim() && !PINCODE.test(form.pincode.trim())) errors.pincode = 'Enter a 6-digit pincode.';
  if (form.phone.trim() && !PHONE.test(form.phone.trim())) errors.phone = 'Enter a valid phone number.';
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
  // Where the owner stood when they asked us to fill the form. Sent with the next save.
  const [spot, setSpot] = useState(null);

  const changed = Boolean(spot?.exact) || FIELDS.some((key) => form[key] !== store[key]);
  // Completing the address for the first time makes the store visible. Later edits never undo a choice to hide it.
  const firstAddress = !store.visible && !isComplete(store);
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

  const save = async (visible, action) => {
    const found = findErrors(form, visible);
    if (Object.keys(found).length) {
      showErrors(found, action === 'show' ? 'Your store is still hidden. Fill in the marked fields, then turn this on.' : visible ? 'A visible store needs these details. Fill them in, or turn visibility off first.' : '');
      return;
    }
    setBusy(action);
    setErrors({});
    setProblem('');
    try {
      const details = Object.fromEntries(FIELDS.map((key) => [key, form[key]]));
      const data = await put('/store', { ...details, visible, ...(spot?.exact && { pin: { lat: spot.lat, lng: spot.lng } }) });
      setStore(data.store);
      setForm(data.store);
      setSpot(null);
      toast(visible && !store.visible ? 'Saved. Your store is now visible in search' : firstAddress ? 'Saved, but still hidden. Add the missing details to appear in search' : 'Store details saved');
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

  const fillFromHere = async () => {
    setBusy('pin');
    setProblem('');
    setSpot(null);
    try {
      const { lat, lng, accuracy } = await precisePosition();
      if (accuracy > ROUGH) throw new Error('This device only knows its rough location. Try again on a phone, at the store, with precise location turned on.');
      const { place } = await post('/store/address', { lat, lng }).catch(() => ({ place: null }));
      const exact = accuracy <= EXACT;
      // An address typed by hand for this area stays: it has the shop number, and map pincodes are sometimes wrong.
      const sameArea = form.address.trim() && PINCODE.test(form.pincode.trim()) && (!place?.pincode || place.pincode.slice(0, 3) === form.pincode.trim().slice(0, 3));
      const values = { ...form, phone: form.phone || (PHONE.test(user.phone) ? user.phone : '') };
      if (place && !sameArea) Object.assign(values, { address: place.address, city: place.city, pincode: place.pincode });
      setForm(values);
      setSpot({ lat, lng, exact, metres: Math.max(1, Math.round(accuracy)), kept: Boolean(sameArea) });
      const missing = findErrors(values, true);
      setErrors(Object.fromEntries(Object.entries(missing).filter(([key]) => key in REQUIRED)));
    } catch (failure) {
      setProblem(failure.message);
    }
    setBusy('');
  };

  const placed = store.address && !changed;
  const [placedText, placedWell] = PLACED[store.locatedBy];
  const spotText = spot && (spot.exact
    ? `Found your spot to within ${spot.metres} m. ${spot.kept ? 'The address you typed is kept. Save to set the position.' : 'Add your shop number, check the rest and save.'}`
    : `Your location is only known to within ${spot.metres} m, so check the street and pincode. A phone with GPS is more exact.`);
  return (
    <form ref={box} className="stack" noValidate onSubmit={(event) => { event.preventDefault(); save(store.visible || (firstAddress && isComplete(form)), 'save'); }}>
      <div className={`visibility ${on ? 'on' : ''}`}>
        <Switch
          label="Enable public store visibility"
          help={busy === 'show' ? 'Turning on…' : firstAddress ? 'Turns on by itself when you save your full address. You can turn it off any time.' : ''}
          checked={on}
          disabled={Boolean(busy)}
          onChange={(value) => (value ? save(true, 'show') : hide())}
        />
      </div>
      {problem && <Notice tone="bad" role="alert"><p>{problem}</p></Notice>}

      <Field label="Public store name" name="name" required maxLength={80} autoComplete="organization" {...bind('name')} />
      <div className="placed">
        {spot || placed ? ((spot ? spot.exact : placedWell) ? <CircleCheck size={18} className="good" aria-hidden="true" /> : <CircleAlert size={18} aria-hidden="true" />) : <MapPin size={18} className="good" aria-hidden="true" />}
        <p className="small">{busy === 'pin' ? 'Finding your exact spot. This can take 15 seconds.' : spot ? spotText : placed ? placedText : 'At the store? We can fill in these details for you.'}</p>
        <Button variant="plain" busy={busy === 'pin'} disabled={Boolean(busy)} onClick={fillFromHere}>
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
          <p className="muted small">Make your medical store visible to people searching for medicines on our platform. Save your store address to appear in search.</p>
        </div>
      </div>
      {error ? <LoadError error={error} onRetry={reload} /> : store ? <StoreForm store={store} setStore={(next) => setData({ store: next })} /> : <div className="skeleton" style={{ height: 480 }} aria-busy="true" />}
    </section>
  );
}
