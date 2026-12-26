import { createBrowserRouter, Navigate, Outlet, useLocation, useRouteError } from 'react-router-dom'
import Layout, { Notice, Toasts } from './components/Layout'
import { Button, Empty, Rows } from './components/ui'
import { useMeta } from './lib/hooks'
import { useMe } from './store'
import Home from './pages/Home'

const page = (load) => async () => ({ Component: (await load()).default })

function SignedIn({ admin }) {
  const { me, loading, failed } = useMe()
  const at = useLocation()
  if (loading) return <div className="wrap pt-10"><Rows /></div>
  if (!me || failed) return <Navigate to="/login" replace state={{ from: at.pathname + at.search }} />
  if (admin && me.role === 'user') return <NotFound />
  return <Outlet />
}

function NotFound() {
  useMeta('Page not found')
  return <div className="wrap pt-10"><Empty title="This page doesn't exist" action={<Button to="/">Go to the start</Button>}>The link may be old, or the listing was taken down.</Empty></div>
}

function Crash() {
  const e = useRouteError()
  console.error(e)
  return <div className="wrap pt-24"><Empty title="This page hit a problem" action={<Button onClick={() => window.location.reload()}>Reload the page</Button>}>Reloading usually fixes it. Nothing you saved is lost.</Empty></div>
}

export const router = createBrowserRouter([
  {
    errorElement: <Crash />,
    hydrateFallbackElement: <span />,
    children: [
      { path: '/', element: <><Notice /><Home /><Toasts /></> },
      {
        element: <Layout />,
        children: [
          { path: 'campus', lazy: page(() => import('./pages/campus/PickUniversity')) },
          { path: 'campus/:uni', lazy: page(() => import('./pages/campus/Marketplace')) },
          { path: 'campus/:uni/:id', lazy: page(() => import('./pages/campus/ProductPage')) },
          { path: 'spaces', lazy: page(() => import('./pages/spaces/SpaceList')) },
          { path: 'spaces/:id', lazy: page(() => import('./pages/spaces/SpacePage')) },
          { path: 'saved', lazy: page(() => import('./pages/account/Saved')) },
          { path: 'people/:id', lazy: page(() => import('./pages/People')) },
          { path: 'help', lazy: page(() => import('./pages/Help')) },
          ...['safety', 'terms', 'privacy'].map((path) => ({ path, lazy: page(() => import('./pages/Info')) })),
          { path: 'login', lazy: page(() => import('./pages/auth/Login')) },
          { path: 'register', lazy: page(() => import('./pages/auth/Register')) },
          { path: 'forgot', lazy: page(() => import('./pages/auth/Forgot')) },
          {
            element: <SignedIn />,
            children: [
              { path: 'sell', lazy: page(() => import('./pages/campus/ProductForm')) },
              { path: 'sell/:id', lazy: page(() => import('./pages/campus/ProductForm')) },
              { path: 'spaces/new', lazy: page(() => import('./pages/spaces/SpaceForm')) },
              { path: 'spaces/:id/edit', lazy: page(() => import('./pages/spaces/SpaceForm')) },
              { path: 'messages/:id?', lazy: page(() => import('./pages/messages/Messages')) },
              { path: 'notifications', lazy: page(() => import('./pages/account/Notifications')) },
              { path: 'account/:tab?', lazy: page(() => import('./pages/account/Account')) },
            ],
          },
          { element: <SignedIn admin />, children: [{ path: 'admin/:tab?', lazy: page(() => import('./pages/admin/Admin')) }] },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
])
