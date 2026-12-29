import { Link } from 'react-router';
import { useTitle } from '../lib/hooks.js';

export default function NotFound() {
  useTitle('Page not found');
  return (
    <main className="empty" style={{ minHeight: '80svh', alignContent: 'center' }}>
      <h1>This page does not exist</h1>
      <p>The link may be old or mistyped.</p>
      <Link className="btn btn-primary" to="/">Go to the home page</Link>
    </main>
  );
}
