import { useState } from 'react';
import { LoadError } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { dateTime } from '../lib/dates.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { Pager } from './shared.jsx';

export default function AuditLog() {
  useTitle('Audit log');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useLoad(() => api(`/admin/audit?page=${page}`), [page]);
  if (error) return <LoadError error={error} onRetry={reload} />;
  if (!data) return <div className="skeleton" style={{ height: 320 }} aria-busy="true" />;
  return (
    <>
      <div className="page-head"><h1>Audit log</h1></div>
      <div className="panel table-wrap" aria-busy={loading}>
        <table className="table">
          <thead><tr><th>When</th><th>Who</th><th>What</th><th>Details</th><th>IP address</th></tr></thead>
          <tbody>
            {data.entries.map((entry) => (
              <tr key={entry.id}>
                <td data-label="When" className="num">{dateTime(entry.createdAt)}</td>
                <td data-label="Who">{entry.adminEmail ?? <span className="muted">Not signed in</span>}</td>
                <td data-label="What"><strong>{entry.action}</strong>{entry.target && <span className="muted small">{entry.target}</span>}</td>
                <td data-label="Details">{entry.details || <span className="muted">None</span>}</td>
                <td data-label="IP address" className="num">{entry.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager {...data} noun="entry" plural="entries" onPage={setPage} />
    </>
  );
}
