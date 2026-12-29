import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { ToastProvider } from './components/ui.jsx';
import { AccountProvider } from './lib/account.jsx';
import { Forgot, Login, Register } from './pages/Auth.jsx';
import Landing from './pages/Landing.jsx';
import NotFound from './pages/NotFound.jsx';

const AppLayout = lazy(() => import('./pages/AppLayout.jsx'));
const Shelf = lazy(() => import('./pages/Shelf.jsx'));
const AddMedicine = lazy(() => import('./pages/AddMedicine.jsx'));
const Reminders = lazy(() => import('./pages/Reminders.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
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
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot" element={<Forgot />} />
              <Route path="/app" element={<AppLayout />}>
                <Route index element={<Shelf />} />
                <Route path="add" element={<AddMedicine />} />
                <Route path="reminders" element={<Reminders />} />
                <Route path="settings" element={<Settings />} />
                <Route path="*" element={<Navigate to="/app" replace />} />
              </Route>
              <Route path="/admin/*" element={<AdminApp />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </AccountProvider>
      </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
