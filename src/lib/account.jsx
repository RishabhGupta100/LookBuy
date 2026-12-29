import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router';
import { api, post } from './api.js';

const AccountContext = createContext(null);
export const useAccount = () => useContext(AccountContext);

/** user: undefined while unknown, null when signed out, false when the server could not be reached. */
export function AccountProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const isAdminArea = useLocation().pathname.startsWith('/admin');

  const check = useCallback(() => {
    setUser(undefined);
    return api('/auth/me').then((data) => setUser(data.user), (error) => setUser([401, 403].includes(error.status) ? null : false));
  }, []);
  useEffect(() => { if (!isAdminArea) check(); }, [check, isAdminArea]);
  useEffect(() => {
    const onSignedOut = (event) => event.detail === 'user' && setUser(null);
    window.addEventListener('signed-out', onSignedOut);
    return () => window.removeEventListener('signed-out', onSignedOut);
  }, []);

  const signOut = useCallback(async () => {
    await post('/auth/logout');
    setUser(null);
  }, []);
  return <AccountContext value={useMemo(() => ({ user, setUser, signOut, check }), [user, signOut, check])}>{children}</AccountContext>;
}
