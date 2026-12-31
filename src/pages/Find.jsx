import { LocateFixed, MapPin, Navigation, Phone, SearchX, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import MedicineSearch from '../components/MedicineSearch.jsx';
import { Button, LoadError } from '../components/ui.jsx';
import { useAccount } from '../lib/account.jsx';
import { post } from '../lib/api.js';
import { useTitle } from '../lib/hooks.js';
import { currentPosition } from '../lib/location.js';
import '../styles/find.css';

const RADII = [5, 10, 25];
const NEAR_ME = 'Near me';
const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const rupees = (value) => `₹${value.toLocaleString('en-IN', { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const distanceText = ({ distanceKm, approximate }) => {
  const text = distanceKm < 1 ? 'Under 1 km' : `${distanceKm < 10 ? distanceKm : Math.round(distanceKm)} km`;
  return approximate ? `About ${text.toLowerCase()} away` : `${text} away`;
};

function Result({ row, index }) {
  const { store } = row;
  const address = [store.address, store.city, store.pincode].filter(Boolean).join(', ');
  return (
    <li className={`result ${row.available ? '' : 'gone'}`} style={{ '--i': index % 20 }}>
      <div className="result-main">
        <h2>{row.name}</h2>
        {(row.composition || row.manufacturer) && <p className="muted small">{[row.composition, row.manufacturer].filter(Boolean).join(' · ')}</p>}
        <p className="result-store">{store.name}</p>
        <p className="muted small">{address}</p>
      </div>
      <div className="result-side">
        <span className={`tag ${row.available ? 'safe' : ''}`}>{row.available ? 'In stock' : 'Out of stock'}</span>
        {row.price !== null && <span className="result-price"><small>MRP</small> {rupees(row.price)}</span>}
        {row.distanceKm !== null && <span className="small">{distanceText(row)}</span>}
      </div>
      <div className="result-actions">
        {store.phone && <a className="btn btn-plain" href={`tel:${store.phone.replace(/[^\d+]/g, '')}`} aria-label={`Call ${store.name}`}><Phone size={18} aria-hidden="true" /> Call</a>}
        <a className="btn btn-plain" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${store.name}, ${address}`)}`} target="_blank" rel="noreferrer" aria-label={`Directions to ${store.name}, opens Google Maps`}><Navigation size={18} aria-hidden="true" /> Directions</a>
      </div>
    </li>
  );
}

const Empty = ({ icon: Icon, title, children, actions }) => (
  <div className="empty">
    <Icon size={32} strokeWidth={1.6} aria-hidden="true" />
    <h2>{title}</h2>
    {children}
    {actions && <div className="row wrap" style={{ justifyContent: 'center' }}>{actions}</div>}
  </div>
);

export default function Find() {
  useTitle('Find a medicine');
  const { user } = useAccount();
  const [params, setParams] = useSearchParams();
  const q = params.get('q')?.trim() ?? '';
  const place = params.get('place')?.trim() ?? '';

  const [medicine, setMedicine] = useState(q);
  const [placeText, setPlaceText] = useState(place);
  // Where to measure from: { label, lat, lng }. The device's own position is kept only here, never in the address or storage.
  const [near, setNear] = useState(null);
  const [others, setOthers] = useState([]);
  const [locating, setLocating] = useState(place ? 'place' : '');
  const [errors, setErrors] = useState({});
  const [radius, setRadius] = useState(10);
  const [chosenSort, setSort] = useState('');
  const sort = chosenSort && (near || chosenSort !== 'nearest') ? chosenSort : near ? 'nearest' : 'relevance';

  const [state, setState] = useState({ data: null, error: null, loading: false, more: false });
  const [attempt, setAttempt] = useState(0);
  const run = useRef(0);

  // The search box follows the address, so Back and shared links work.
  useEffect(() => setMedicine(q), [q]);

  const lookUp = useCallback(async (text) => {
    setLocating('place');
    setErrors((current) => ({ ...current, place: undefined }));
    try {
      const { places } = await post('/discover/places', { q: text });
      if (!places.length) throw new Error(`"${text}" was not found. Try the city or the 6-digit pincode.`);
      setNear(places[0]);
      setOthers(places.slice(1, 4));
      return true;
    } catch (error) {
      setNear(null);
      setOthers([]);
      setErrors((current) => ({ ...current, place: error.message }));
      return false;
    } finally {
      setLocating('');
    }
  }, []);
  // A shared link can name a place.
  const linked = useRef(place);
  useEffect(() => {
    if (!linked.current) return;
    const text = linked.current;
    linked.current = '';
    lookUp(text);
  }, [lookUp]);

  const body = useCallback((page) => ({ q, page, sort, ...(near && { lat: near.lat, lng: near.lng }), radius: near ? radius : null }), [q, sort, near, radius]);
  useEffect(() => {
    const id = ++run.current;
    if (!q || locating) return;
    setState((current) => ({ ...current, error: null, loading: true, more: false }));
    post('/discover/search', body(1)).then(
      (data) => id === run.current && setState({ data: { ...data, q }, error: null, loading: false, more: false }),
      (error) => {
        if (id !== run.current) return;
        if (error.field === 'q') setErrors((current) => ({ ...current, medicine: error.message }));
        setState({ data: null, error: error.field === 'q' ? null : error, loading: false, more: false });
      },
    );
  }, [q, body, locating, attempt]);

  const loadMore = async () => {
    const id = run.current;
    setState((current) => ({ ...current, more: true, moreError: '' }));
    try {
      const next = await post('/discover/search', body(state.data.page + 1));
      if (id === run.current) setState((current) => ({ ...current, more: false, data: { ...next, q, results: [...current.data.results, ...next.results] } }));
    } catch (error) {
      if (id === run.current) setState((current) => ({ ...current, more: false, moreError: error.message }));
    }
  };

  const go = (name, where = place) => {
    setErrors((current) => ({ ...current, medicine: undefined }));
    setParams({ ...(name && { q: name }), ...(where && { place: where }) }, { replace: name === q });
    if (name === q) setAttempt((count) => count + 1);
  };

  const submit = async (event) => {
    event.preventDefault();
    document.activeElement?.blur();
    const name = medicine.trim();
    const where = placeText.trim();
    if (!name) setErrors((current) => ({ ...current, medicine: 'Type a medicine name.' }));
    let known = where === NEAR_ME ? '' : place;
    if (!where) {
      setNear(null);
      setOthers([]);
      known = '';
    } else if (where !== near?.label && (where !== place || !near) && !(near?.mine && where === NEAR_ME)) {
      known = (await lookUp(where)) ? where : '';
    }
    if (name) go(name, known);
  };

  const useMyLocation = async () => {
    setLocating('me');
    setErrors((current) => ({ ...current, place: undefined }));
    try {
      const { lat, lng } = await currentPosition();
      setNear({ label: NEAR_ME, lat, lng, mine: true });
      setOthers([]);
      setPlaceText(NEAR_ME);
      if (place) setParams({ ...(q && { q }) }, { replace: true });
    } catch (error) {
      setErrors((current) => ({ ...current, place: error.message }));
    }
    setLocating('');
  };
  const clearPlace = () => {
    setPlaceText('');
    setNear(null);
    setOthers([]);
    setErrors((current) => ({ ...current, place: undefined }));
    if (place) setParams({ ...(q && { q }) }, { replace: true });
  };

  const { data, error, loading } = state;
  const waiting = q && (loading || locating === 'place') && !error;
  const wider = RADII.find((km) => km > radius && data?.elsewhere?.nearestKm != null && km >= data.elsewhere.nearestKm);
  const ownerLink = <Link to={user ? '/profile' : '/register'}>Let people find your store</Link>;
  return (
    <main className={`page find ${q ? 'searched' : ''}`}>
      <h1>Find a medicine near you</h1>
      <p className="muted find-intro">See which medical stores have it in stock. No account needed.</p>

      <form className="find-form" role="search" onSubmit={submit} noValidate>
        <MedicineSearch value={medicine} onChange={(value) => { setMedicine(value); setErrors((current) => ({ ...current, medicine: undefined })); }} onPick={(name) => go(name)} error={errors.medicine} />
        <div className="find-field">
          <div className="find-label">
            <label htmlFor="place">Area or pincode</label>
            <button type="button" className="find-me" onClick={useMyLocation} disabled={Boolean(locating)}>
              {locating === 'me' ? <span className="spinner" aria-hidden="true" /> : <LocateFixed size={16} aria-hidden="true" />} Use my location
            </button>
          </div>
          <div className={`find-input ${errors.place ? 'invalid' : ''}`}>
            <MapPin size={20} aria-hidden="true" />
            <input id="place" value={placeText} placeholder="Lajpat Nagar, 110024" maxLength={120} autoComplete="off" enterKeyHint="search" aria-invalid={errors.place ? true : undefined} aria-describedby={errors.place ? 'place-error' : undefined} onFocus={(event) => event.target.select()} onChange={(event) => { setPlaceText(event.target.value); setErrors((current) => ({ ...current, place: undefined })); }} />
            {placeText && <button type="button" className="icon-btn" aria-label="Clear place" onClick={clearPlace}><X size={18} /></button>}
          </div>
          {errors.place && <p id="place-error" className="error-text" role="alert">{errors.place}</p>}
        </div>
        <Button type="submit" className="find-go" busy={locating === 'place'}>Search</Button>
      </form>

      {near && others.length > 0 && (
        <p className="small find-others">
          <span>Showing distances from <strong>{near.label}</strong>. Not the right one?</span>
          {others.map((other) => (
            <button key={other.label} type="button" className="link-btn" onClick={() => { setOthers([near, ...others.filter((item) => item !== other)]); setNear(other); }}>{other.label}</button>
          ))}
        </p>
      )}

      <div aria-live="polite" className="sr-only">{!waiting && data && `${plural(data.total, 'result')} for ${data.q}`}</div>

      {!q ? (
        <div className="find-start">
          <p className="muted">Search by brand, ingredient or strength. Small spelling mistakes are fine.</p>
          <p className="muted">Run a medical store? {ownerLink}.</p>
        </div>
      ) : error ? (
        <LoadError error={error} onRetry={() => setAttempt(attempt + 1)} />
      ) : errors.medicine && !data ? null : (
        <section aria-label="Results" aria-busy={waiting || undefined}>
          <div className="find-tools" hidden={!waiting && data?.total === 0 && !near}>
            <p>{waiting || !data ? 'Searching…' : <><strong className="num">{plural(data.total, 'result')}</strong>{near ? ` near ${near.mine ? 'you' : near.label}` : ''}</>}</p>
            <div className="row wrap">
              {near && (
                <label><span className="sr-only">Distance</span>
                  <select className="plain-select" value={radius ?? 'any'} onChange={(event) => setRadius(event.target.value === 'any' ? null : Number(event.target.value))}>
                    {RADII.map((km) => <option key={km} value={km}>Within {km} km</option>)}
                    <option value="any">Any distance</option>
                  </select>
                </label>
              )}
              <label hidden={!waiting && data?.total === 0}><span className="sr-only">Sort by</span>
                <select className="plain-select" value={sort} onChange={(event) => setSort(event.target.value)}>
                  {near && <option value="nearest">Nearest first</option>}
                  <option value="relevance">Best match</option>
                  <option value="price">Price: low to high</option>
                </select>
              </label>
            </div>
          </div>

          {waiting || !data ? (
            <div className="stack" aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 148 }} />)}</div>
          ) : (
            <>
              {(data.corrected || data.otherStrengths) && data.total > 0 && (
                <p className="find-note">
                  {data.corrected && <>No store lists “{data.q}”. Showing <strong>{data.corrected}</strong> instead. </>}
                  {data.otherStrengths && (data.corrected ? 'These are other strengths. ' : <>No store lists the strength in “{data.q}”. These are other strengths. </>)}
                  Check the name with your doctor or pharmacist.
                </p>
              )}
              {data.total > 0 ? (
                <>
                  <ul className="results">{data.results.map((row, index) => <Result key={`${row.store.name}|${row.store.address}|${row.name}|${index}`} row={row} index={index} />)}</ul>
                  {data.hasMore && <div className="find-more"><Button variant="plain" busy={state.more} onClick={loadMore}>Show more</Button>{state.moreError && <p className="error-text" role="alert">{state.moreError}</p>}</div>}
                  {data.elsewhere && (
                    <p className="find-end muted">{plural(data.elsewhere.stores, 'more store')} outside {radius} km. <button type="button" className="link-btn" onClick={() => setRadius(null)}>Show any distance</button></p>
                  )}
                  <p className="find-end muted small">Stock is updated by each store. Call or check before you travel, and buy prescription medicines only with a prescription.</p>
                </>
              ) : data.elsewhere ? (
                <Empty
                  icon={MapPin}
                  title={`Not found within ${radius} km`}
                  actions={<>
                    {wider && <Button onClick={() => setRadius(wider)}>Search within {wider} km</Button>}
                    <Button variant={wider ? 'plain' : 'primary'} onClick={() => setRadius(null)}>Show any distance</Button>
                  </>}
                >
                  <p>{plural(data.elsewhere.stores, 'store')} further away {data.elsewhere.stores === 1 ? 'lists' : 'list'} this medicine{data.elsewhere.nearestKm === null ? '' : `. The nearest is ${data.elsewhere.nearestKm < 10 ? data.elsewhere.nearestKm : Math.round(data.elsewhere.nearestKm)} km away`}.</p>
                </Empty>
              ) : (
                <Empty icon={SearchX} title={`No store lists “${data.q}” right now`}>
                  <p>Check the spelling, or search by the ingredient printed on the pack, such as paracetamol instead of the brand.</p>
                  <p className="small">Run a medical store? {ownerLink}.</p>
                </Empty>
              )}
            </>
          )}
        </section>
      )}
      <p className="find-credit small muted">Place search uses <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>. Your location is used only to work out distances and is not saved.</p>
    </main>
  );
}
