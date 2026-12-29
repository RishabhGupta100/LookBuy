import { createContext, useContext } from 'react';
import { Button } from '../components/ui.jsx';

export const AdminContext = createContext(null);
export const useAdmin = () => useContext(AdminContext);

export const Status = ({ status }) => <span className={`tag ${status === 'active' ? 'safe' : 'expired'}`}>{status === 'active' ? 'Active' : 'Suspended'}</span>;

export function Pager({ page, pages, total, noun, plural, onPage }) {
  return (
    <div className="row between wrap" style={{ marginTop: 16 }}>
      <span className="muted small num">{total.toLocaleString('en-IN')} {total === 1 ? noun : plural ?? `${noun}s`}</span>
      {pages > 1 && (
        <span className="row">
          <Button variant="plain" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
          <span className="small num">Page {page} of {pages}</span>
          <Button variant="plain" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
        </span>
      )}
    </div>
  );
}
