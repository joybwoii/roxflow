import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PortalLayout } from './components/layout/PortalLayout';
import { LoginPage } from './pages/LoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { StaffDashboardPage } from './pages/StaffDashboardPage';
import { ClientDashboardPage } from './pages/ClientDashboardPage';
import { ClientDetailPage, ClientsPage } from './pages/ClientsPage';
import { StaffManagementPage } from './pages/StaffManagementPage';
import { ContentCalendarPage } from './pages/ContentCalendarPage';
import { ContentTrackerPage } from './pages/ContentTrackerPage';
import { FeedPlannerPage } from './pages/FeedPlannerPage';
import { PerformanceReportsPage } from './pages/PerformanceReportsPage';
import { GrowthRecordsPage } from './pages/GrowthRecordsPage';
import { TicketsPage } from './pages/TicketsPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { SettingsProfilePage } from './pages/SettingsProfilePage';
import { UserRole } from './types';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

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
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading ROXFLOW...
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

  return <PortalLayout>{children}</PortalLayout>;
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
              path="/staff/tickets"
              element={
                <ProtectedRoute allowedRoles={['STAFF']}>
                  <TicketsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/invoices"
              element={
                <ProtectedRoute allowedRoles={['STAFF']}>
                  <InvoicesPage />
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
