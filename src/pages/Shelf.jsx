import { Camera, Search, X } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router';
import Blister from '../components/Blister.jsx';
import MedicineCard from '../components/MedicineCard.jsx';
import MedicineSheet from '../components/MedicineSheet.jsx';
import ShelfRoom from '../components/ShelfRoom.jsx';
import { Button, LoadError, Tabs } from '../components/ui.jsx';
import { useAccount } from '../lib/account.jsx';
import { api, imageUrl } from '../lib/api.js';
import { BUCKETS, bucketOf, monthShort } from '../lib/dates.js';
import { trackSpotlight, useLoad, useReflow, useTitle } from '../lib/hooks.js';

export default function Shelf() {
  useTitle('Shelf');
  const { user } = useAccount();
  const { refreshInbox } = useOutletContext();
  const [params, setParams] = useSearchParams();
  const { data, error, loading, reload, setData } = useLoad(() => api('/medicines'));
  const { data: access } = useLoad(() => api('/plans/access'));
  const [filter, setFilter] = useState('all');
  const [month, setMonth] = useState(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('expiry');
  const query = useDeferredValue(search.trim().toLowerCase());

  const all = data?.medicines ?? [];
  const active = useMemo(() => all.filter((medicine) => medicine.status === 'active'), [all]);
  const finished = all.length - active.length;
  const counts = useMemo(() => Object.groupBy(active, (medicine) => bucketOf(medicine.daysLeft)), [active]);

  const shown = useMemo(() => {
    const list = (filter === 'finished' ? all.filter((medicine) => medicine.status === 'finished') : active).filter(
      (medicine) =>
        (filter === 'all' || filter === 'finished' || bucketOf(medicine.daysLeft) === filter) &&
        (!month || medicine.expiryDate.startsWith(month)) &&
        (!query || [medicine.name, medicine.composition, medicine.batchNo, medicine.supplier, medicine.location, medicine.manufacturer].some((text) => text.toLowerCase().includes(query))),
    );
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === 'added') list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    else list.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate) || a.name.localeCompare(b.name));
    return list;
  }, [all, active, filter, month, query, sort]);
  const grid = useReflow(shown.map((medicine) => medicine.id).join());

  const openId = params.get('medicine');
  const opened = all.find((medicine) => medicine.id === openId);
  const open = (id) => setParams(id ? { medicine: id } : {}, { replace: !id });

  if (error && !data) return <main className="page"><LoadError error={error} onRetry={reload} /></main>;
  if (loading && !data) {
    return (
      <main className="page" aria-busy="true">
        <div className="skeleton" style={{ height: 150, marginBottom: 32 }} />
        <div className="med-grid">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton" style={{ height: 124 }} />)}</div>
      </main>
    );
  }
  if (!all.length) {
    return (
      <main className="page">
        <div className="empty panel">
          <h1>Your shelf is empty</h1>
          <p>Photograph a strip, box or vial. We read the name and dates, you add how many you have.</p>
          <Link to="/add" className="btn btn-primary"><Camera size={18} /> Add your first medicine</Link>
        </div>
      </main>
    );
  }

  const clear = () => { setFilter('all'); setMonth(null); setSearch(''); };
  const choose = (id) => { setFilter(id); setMonth(null); };
  return (
    <main className="page">
      <h1 className="sr-only">Your shelf</h1>
      <section aria-labelledby="next-months">
        <h2 id="next-months" className="section-title">Expiring in the next 12 months</h2>
        <Blister today={data.today} medicines={active} selected={month} onSelect={(value) => { setMonth(value); setFilter('all'); }} />
        {access && <ShelfRoom used={active.length} limit={access.shelf.limit} />}
      </section>

      <div className="shelf-tools">
        <Tabs as="div" label="Filter by time left" active={`${filter}${active.length}${finished}`} className="filter-tabs">
          <button type="button" className={filter === 'all' ? 'active' : ''} aria-pressed={filter === 'all'} onClick={() => choose('all')}>All <span className="tab-count">{active.length}</span></button>
          {BUCKETS.filter(({ id }) => counts[id]?.length || filter === id).map(({ id, label }) => (
            <button key={id} type="button" className={filter === id ? 'active' : ''} aria-pressed={filter === id} onClick={() => choose(id)}>
              <span className={`dot ${id}`} aria-hidden="true" /> {label} <span className="tab-count">{counts[id]?.length ?? 0}</span>
            </button>
          ))}
          {(finished > 0 || filter === 'finished') && (
            <button type="button" className={filter === 'finished' ? 'active' : ''} aria-pressed={filter === 'finished'} onClick={() => choose('finished')}>Finished <span className="tab-count">{finished}</span></button>
          )}
        </Tabs>
        <div className="row tools-end">
          <label className="search">
            <Search size={18} aria-hidden="true" />
            <input type="search" placeholder="Search" aria-label="Search your shelf" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <select className="plain-select" aria-label="Sort by" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="expiry">Expiry date</option>
            <option value="name">Name</option>
            <option value="added">Newest first</option>
          </select>
        </div>
      </div>
      {month && (
        <p className="row" style={{ marginBottom: 16 }}>
          <span className="small">Expiring in {monthShort(`${month}-01`)} {month.slice(0, 4)}</span>
          <Button variant="quiet" onClick={() => setMonth(null)}><X size={16} /> Show all months</Button>
        </p>
      )}

      {shown.length ? (
        <div className="med-grid" ref={grid} onPointerMove={trackSpotlight}>
          {shown.map((medicine) => (
            <MedicineCard key={medicine.id} medicine={medicine} image={medicine.images[0] && imageUrl(medicine.images[0])} onOpen={() => open(medicine.id)} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <h2>Nothing matches</h2>
          <p>No medicine fits this search and filter.</p>
          <Button variant="plain" onClick={clear}>Clear filters</Button>
        </div>
      )}

      {opened && (
        <MedicineSheet
          key={opened.id}
          medicine={opened}
          defaultDays={user.reminders.daysBefore}
          onClose={() => open(null)}
          onChange={(medicine) => { setData((current) => ({ ...current, medicines: current.medicines.map((item) => (item.id === medicine.id ? medicine : item)) })); refreshInbox(); }}
          onRemove={(id) => { setData((current) => ({ ...current, medicines: current.medicines.filter((item) => item.id !== id) })); refreshInbox(); }}
        />
      )}
    </main>
  );
}
