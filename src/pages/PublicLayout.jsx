import { Outlet } from 'react-router';
import SiteHeader from '../components/SiteHeader.jsx';
import { useAccount } from '../lib/account.jsx';
import AppLayout from './AppLayout.jsx';

/** Pages open to everyone keep the header the visitor already has: the app's when signed in, the public one when not. */
export default function PublicLayout() {
  const { user } = useAccount();
  if (user === undefined) return null;
  if (user) return <AppLayout />;
  return <><SiteHeader /><Outlet /></>;
}
