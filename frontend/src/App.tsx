import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PortalLayout } from './components/layout/PortalLayout';
import { LoginPage } from './pages/LoginPage';
import { UserRole } from './types';

const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const StaffDashboardPage = lazy(() =>
  import('./pages/StaffDashboardPage').then((m) => ({ default: m.StaffDashboardPage }))
);
const ClientDashboardPage = lazy(() =>
  import('./pages/ClientDashboardPage').then((m) => ({ default: m.ClientDashboardPage }))
);
const ClientsPage = lazy(() =>
  import('./pages/ClientsPage').then((m) => ({ default: m.ClientsPage }))
);
const ClientDetailPage = lazy(() =>
  import('./pages/ClientsPage').then((m) => ({ default: m.ClientDetailPage }))
);
const ClientAssignmentsPage = lazy(() =>
  import('./pages/ClientAssignmentsPage').then((m) => ({ default: m.ClientAssignmentsPage }))
);
const AcceptInvitationPage = lazy(() =>
  import('./pages/AcceptInvitationPage').then((m) => ({ default: m.AcceptInvitationPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotResetPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import('./pages/ForgotResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage }))
);
const StaffManagementPage = lazy(() =>
  import('./pages/StaffManagementPage').then((m) => ({ default: m.StaffManagementPage }))
);
const ContentCalendarPage = lazy(() =>
  import('./pages/ContentCalendarPage').then((m) => ({ default: m.ContentCalendarPage }))
);
const ContentTrackerPage = lazy(() =>
  import('./pages/ContentTrackerPage').then((m) => ({ default: m.ContentTrackerPage }))
);
const FeedPlannerPage = lazy(() =>
  import('./pages/FeedPlannerPage').then((m) => ({ default: m.FeedPlannerPage }))
);
const PerformanceReportsPage = lazy(() =>
  import('./pages/PerformanceReportsPage').then((m) => ({ default: m.PerformanceReportsPage }))
);
const GrowthRecordsPage = lazy(() =>
  import('./pages/GrowthRecordsPage').then((m) => ({ default: m.GrowthRecordsPage }))
);
const SharingHistoryPage = lazy(() =>
  import('./pages/SharingHistoryPage').then((m) => ({ default: m.SharingHistoryPage }))
);
const BroadcastMailPage = lazy(() =>
  import('./pages/BroadcastMailPage').then((m) => ({ default: m.BroadcastMailPage }))
);
const TicketsPage = lazy(() =>
  import('./pages/TicketsPage').then((m) => ({ default: m.TicketsPage }))
);
const InvoicesPage = lazy(() =>
  import('./pages/InvoicesPage').then((m) => ({ default: m.InvoicesPage }))
);
const SettingsProfilePage = lazy(() =>
  import('./pages/SettingsProfilePage').then((m) => ({ default: m.SettingsProfilePage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

function PageLoader() {
  return (
    <div className="flex items-center justify-center py-20 text-sm text-zinc-500">
      Loading workspace...
    </div>
  );
}

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F9F9FB] text-sm text-zinc-500">
        Loading Userox flow...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    const fallback =
      user.role === 'ADMIN' ? '/admin' : user.role === 'STAFF' ? '/staff' : '/client';
    return <Navigate to={fallback} replace />;
  }

  return (
    <PortalLayout>
      <Suspense fallback={<PageLoader />}>{children}</Suspense>
    </PortalLayout>
  );
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'ADMIN') return <Navigate to="/admin" replace />;
  if (user.role === 'STAFF') return <Navigate to="/staff" replace />;
  return <Navigate to="/client" replace />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin/login" element={<LoginPage portalRole="ADMIN" />} />
            <Route path="/staff/login" element={<LoginPage portalRole="STAFF" />} />
            <Route path="/client/login" element={<LoginPage portalRole="CLIENT" />} />
            <Route
              path="/accept-invitation"
              element={
                <Suspense fallback={<PageLoader />}>
                  <AcceptInvitationPage />
                </Suspense>
              }
            />
            <Route
              path="/forgot-password"
              element={
                <Suspense fallback={<PageLoader />}>
                  <ForgotPasswordPage />
                </Suspense>
              }
            />
            <Route
              path="/reset-password"
              element={
                <Suspense fallback={<PageLoader />}>
                  <ResetPasswordPage />
                </Suspense>
              }
            />

            {/* ADMIN PORTAL */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/clients"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <ClientsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/clients/:id"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <ClientDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/assignments"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <ClientAssignmentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/staff"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <StaffManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/calendar"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <ContentCalendarPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/tracker"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <ContentTrackerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/feed-planner"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <FeedPlannerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <PerformanceReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/growth-records"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <GrowthRecordsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/sharing"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <SharingHistoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/broadcast"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <BroadcastMailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/tickets"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <TicketsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/invoices"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <InvoicesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <SettingsProfilePage />
                </ProtectedRoute>
              }
            />

            {/* STAFF PORTAL */}
            <Route
              path="/staff"
              element={
                <ProtectedRoute allowedRoles={['STAFF']}>
                  <StaffDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/clients"
              element={
                <ProtectedRoute allowedRoles={['STAFF']}>
                  <ClientsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/clients/:id"
              element={
                <ProtectedRoute allowedRoles={['STAFF']}>
                  <ClientDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/calendar"
              element={
                <ProtectedRoute allowedRoles={['STAFF']}>
                  <ContentCalendarPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/tracker"
              element={
                <ProtectedRoute allowedRoles={['STAFF']}>
                  <ContentTrackerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/feed-planner"
              element={
                <ProtectedRoute allowedRoles={['STAFF']}>
                  <FeedPlannerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/reports"
              element={
                <ProtectedRoute allowedRoles={['STAFF']}>
                  <PerformanceReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/growth-records"
              element={
                <ProtectedRoute allowedRoles={['STAFF']}>
                  <GrowthRecordsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/sharing"
              element={
                <ProtectedRoute allowedRoles={['STAFF']}>
                  <SharingHistoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/tickets"
              element={
                <ProtectedRoute allowedRoles={['STAFF']}>
                  <TicketsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/profile"
              element={
                <ProtectedRoute allowedRoles={['STAFF']}>
                  <SettingsProfilePage />
                </ProtectedRoute>
              }
            />

            {/* CLIENT PORTAL */}
            <Route
              path="/client"
              element={
                <ProtectedRoute allowedRoles={['CLIENT']}>
                  <ClientDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/calendar"
              element={
                <ProtectedRoute allowedRoles={['CLIENT']}>
                  <ContentCalendarPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/feed-preview"
              element={
                <ProtectedRoute allowedRoles={['CLIENT']}>
                  <FeedPlannerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/reports"
              element={
                <ProtectedRoute allowedRoles={['CLIENT']}>
                  <PerformanceReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/invoices"
              element={
                <ProtectedRoute allowedRoles={['CLIENT']}>
                  <InvoicesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/tickets"
              element={
                <ProtectedRoute allowedRoles={['CLIENT']}>
                  <TicketsPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster position="top-right" richColors />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
