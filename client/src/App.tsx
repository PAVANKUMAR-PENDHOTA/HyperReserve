import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import AppShell from './components/AppShell';
import AuthBootstrap from './components/AuthBootstrap';
import ProtectedRoute from './components/ProtectedRoute';
import RequireLoginLayout from './components/RequireLoginLayout';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import DashboardPage from './pages/DashboardPage';
import EventsPage from './pages/EventsPage';
import EventDetailsPage from './pages/EventDetailsPage';
import EventManagerDashboard from './pages/EventManagerDashboard';
import AdminPanel from './pages/AdminPanel';
import ReservationsPage from './pages/ReservationsPage';
import SupportReservationsPage from './pages/SupportReservationsPage';
import AnalyticsPage from './pages/AnalyticsPage';
import { SocketProvider } from './realtime/SocketProvider';
import { Card } from './components/ui';
import ErrorBoundary from './components/ErrorBoundary';
import { Link } from 'react-router-dom';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 10000, retry: (failureCount, error: any) => failureCount < 2 && error?.response?.status !== 401 && error?.response?.status !== 403, refetchOnWindowFocus: true },
    mutations: { retry: 0 },
  },
});

function ForbiddenPage() {
  return <div className="center-page"><Card className="max-w-md text-center"><div className="error-code">403</div><h1 className="mt-2 text-2xl font-bold text-ink-900">Access denied</h1><p className="mt-2 text-sm text-slate-500">Your account does not have the permission required to open this page.</p><Link to="/dashboard" className="btn btn-primary mt-5 inline-flex">Return to workspace</Link></Card></div>;
}
function NotFoundPage() {
  return <div className="center-page"><Card className="max-w-md text-center"><div className="error-code">404</div><h1 className="mt-2 text-2xl font-bold text-ink-900">Page not found</h1><p className="mt-2 text-sm text-slate-500">This route does not exist or may have moved.</p><Link to="/dashboard" className="btn btn-primary mt-5 inline-flex">Return to workspace</Link></Card></div>;
}

export default function App() {
  return <QueryClientProvider client={queryClient}><BrowserRouter><AuthBootstrap><SocketProvider><ErrorBoundary><Routes>
    <Route element={<RequireLoginLayout />}><Route path="/login" element={<LoginPage />} /><Route path="/register" element={<RegisterPage />} /></Route>
    <Route element={<ProtectedRoute />}>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/events" element={<ProtectedRoute permission="event:view"><EventsPage /></ProtectedRoute>} />
        <Route path="/events/:eventId" element={<ProtectedRoute permission="event:view"><EventDetailsPage /></ProtectedRoute>} />
        <Route path="/reservations" element={<ProtectedRoute permission="reservation:view_own"><ReservationsPage /></ProtectedRoute>} />
        <Route path="/manager/events/new" element={<ProtectedRoute permission="event:create"><EventManagerDashboard /></ProtectedRoute>} />
        <Route path="/support/reservations" element={<ProtectedRoute permission="reservation:view_all"><SupportReservationsPage /></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute permission="user:manage"><AdminPanel /></ProtectedRoute>} />
        <Route path="/analytics" element={<ProtectedRoute permission="analytics:view"><AnalyticsPage /></ProtectedRoute>} />
      </Route>
    </Route>
    <Route path="/403" element={<ForbiddenPage />} />
    <Route path="*" element={<NotFoundPage />} />
  </Routes></ErrorBoundary><Toaster position="top-right" toastOptions={{ duration: 4000 }} /></SocketProvider></AuthBootstrap></BrowserRouter></QueryClientProvider>;
}
