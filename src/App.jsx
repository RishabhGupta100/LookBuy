import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import BottomNav from './components/BottomNav.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { ToastProvider } from './components/ui.jsx';
import { AccountProvider } from './lib/account.jsx';
import { AuthLayout, Forgot, Login, Register } from './pages/Auth.jsx';
import Landing from './pages/Landing.jsx';
import NotFound from './pages/NotFound.jsx';

const AppLayout = lazy(() => import('./pages/AppLayout.jsx'));
const PublicLayout = lazy(() => import('./pages/PublicLayout.jsx'));
const Shelf = lazy(() => import('./pages/Shelf.jsx'));
const AddMedicine = lazy(() => import('./pages/AddMedicine.jsx'));
const Reminders = lazy(() => import('./pages/Reminders.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const Plans = lazy(() => import('./pages/Plans.jsx'));
const Find = lazy(() => import('./pages/Find.jsx'));
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
      <ToastProvider>
        <AccountProvider>
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route element={<PublicLayout />}>
                <Route path="/find" element={<Find />} />
              </Route>
              <Route element={<AuthLayout />}>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot" element={<Forgot />} />
              </Route>
              <Route element={<AppLayout />}>
                <Route path="/shelf" element={<Shelf />} />
                <Route path="/add" element={<AddMedicine />} />
                <Route path="/reminders" element={<Reminders />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/plans" element={<Plans />} />
                <Route path="/profile" element={<Profile />} />
              </Route>
              <Route path="/app" element={<Navigate to="/shelf" replace />} />
              <Route path="/app/add" element={<Navigate to="/add" replace />} />
              <Route path="/app/reminders" element={<Navigate to="/reminders" replace />} />
              <Route path="/app/settings" element={<Navigate to="/settings" replace />} />
              <Route path="/app/*" element={<Navigate to="/shelf" replace />} />
              <Route path="/admin/*" element={<AdminApp />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          <BottomNav />
        </AccountProvider>
      </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
