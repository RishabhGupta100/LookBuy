import { Link } from 'react-router';
import { Notice } from './ui.jsx';

/** How full the shelf is. Quiet until there is no room left. */
export default function ShelfRoom({ used, limit }) {
  const count = (value) => value.toLocaleString('en-IN');
  if (used < limit) return <p className="muted small shelf-room">{count(used)} of {count(limit)} places used. <Link to="/plans">Get more room</Link></p>;
  return (
    <div className="shelf-room">
      <Notice tone="warn">
        <p>Your shelf is full, with {count(used)} medicine{used === 1 ? '' : 's'} and room for {count(limit)}. Reminders keep coming, but to add more, finish or delete one, or <Link to="/plans">choose a bigger plan</Link>.</p>
      </Notice>
    </div>
  );
}
