import { useState } from 'react';
import { Link } from 'react-router';
import { LoadError, Notice } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { dayMonth } from '../lib/dates.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { useAdmin } from './shared.jsx';

const number = (value) => value.toLocaleString('en-IN');

/** Rounds the top of the axis up to 1, 2 or 5 times a power of ten, never below 4 so the steps stay whole. */
function axisTop(max) {
  if (max <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 5, 10].map((step) => step * power).find((value) => value >= max);
}

function DailyChart({ title, daily, field, noun }) {
  const [hover, setHover] = useState(null);
  const top = axisTop(Math.max(...daily.map((day) => day[field])));
  const total = daily.reduce((sum, day) => sum + day[field], 0);
  const active = hover === null ? null : daily[hover];
  return (
    <figure className="panel chart">
      <figcaption>
        <h2>{title}</h2>
        <span className="muted small num">{active ? `${dayMonth(active.date)}: ${number(active[field])}` : `${number(total)} in 30 days`}</span>
      </figcaption>
      <div className="plot" onPointerLeave={() => setHover(null)}>
        {[top, top / 2, 0].map((tick) => <span key={tick} className="tick num" style={{ bottom: `${(tick / top) * 100}%` }}>{number(tick)}</span>)}
        <div className="bars" role="img" aria-label={`${title}: ${number(total)} over the last 30 days. The table below lists each day.`}>
          {daily.map((day, i) => (
            <div key={day.date} className={`bar-slot ${hover === i ? 'on' : ''}`} onPointerEnter={() => setHover(i)}>
              <i style={{ height: `${(day[field] / top) * 100}%` }} />
              {hover === i && <span className={`tip num ${i < 4 ? 'left' : i > 25 ? 'right' : ''}`}><strong>{number(day[field])}</strong> {day[field] === 1 ? noun : `${noun}s`}<br />{dayMonth(day.date)}</span>}
            </div>
          ))}
        </div>
      </div>
      <div className="x-axis small muted num"><span>{dayMonth(daily[0].date)}</span><span>{dayMonth(daily[14].date)}</span><span>{dayMonth(daily[29].date)}</span></div>
      <details>
        <summary className="small">Show as a table</summary>
        <div className="mini-table">
          <table><thead><tr><th>Day</th><th>{title}</th></tr></thead><tbody>{[...daily].reverse().map((day) => <tr key={day.date}><td>{dayMonth(day.date)}</td><td className="num">{number(day[field])}</td></tr>)}</tbody></table>
        </div>
      </details>
    </figure>
  );
}

export default function Overview() {
  useTitle('Admin overview');
  const { can } = useAdmin();
  const { data, error, reload } = useLoad(() => api('/admin/overview'));
  if (error) return <LoadError error={error} onRetry={reload} />;
  if (!data) return <div className="skeleton" style={{ height: 320 }} aria-busy="true" />;
  const { users, medicines, scans, emails, daily, setup } = data;
  const read = scans.total - scans.failed;
  const stats = [
    ['Users', users.total, `${number(users.active)} active and ${number(users.new)} new in 30 days`],
    ['Medicines in stock', medicines.total, `${number(medicines.expiring)} expire within 30 days, ${number(medicines.expired)} already expired`],
    ['Photo scans, 30 days', scans.total, scans.total ? `${number(scans.failed)} failed, ${read ? Math.round((scans.unclear / read) * 100) : 0}% had an unclear date` : 'No scans yet'],
    ['Reminder emails, 30 days', emails.sent, `${number(emails.failed)} failed`],
  ];
  return (
    <div className="stack" style={{ gap: 24 }}>
      <h1>Overview</h1>
      {setup.length > 0 && (
        <Notice tone="warn">
          <strong>Setup is not finished</strong>
          {setup.map((item) => <p key={item.id}>{item.name} is not connected. {item.purpose}.</p>)}
          {can('integrations.manage') && <Link to="/admin/integrations">Add the API keys</Link>}
        </Notice>
      )}
      <dl className="stats panel">
        {stats.map(([label, value, note]) => <div key={label}><dt>{label}</dt><dd><strong className="num">{number(value)}</strong><span className="muted small">{note}</span></dd></div>)}
      </dl>
      <div className="charts">
        <DailyChart title="Scans per day" daily={daily} field="scans" noun="scan" />
        <DailyChart title="New users per day" daily={daily} field="users" noun="new user" />
      </div>
    </div>
  );
}
