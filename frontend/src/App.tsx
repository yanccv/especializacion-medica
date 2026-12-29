import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { ToastProvider } from '@/components/ui/toast';

// Layouts
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { AuthLayout } from '@/layouts/AuthLayout';

// Pages - Auth
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';

// Pages - Dashboard
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { PatientsPage } from '@/pages/patients/PatientsPage';
import { PatientDetailPage } from '@/pages/patients/PatientDetailPage';
import { AppointmentsPage } from '@/pages/appointments/AppointmentsPage';
import { ConsultationsPage } from '@/pages/consultations/ConsultationsPage';
import { ConsultationDetailPage } from '@/pages/consultations/ConsultationDetailPage';
import { ConsultationCreatePage } from '@/pages/consultations/ConsultationCreatePage';
import { InvoicesPage } from '@/pages/invoices/InvoicesPage';
import { InvoiceDetailPage } from '@/pages/invoices/InvoiceDetailPage';
import { ReportsPage } from '@/pages/invoices/ReportsPage';
import { SeniatTraceabilityPage } from '@/pages/invoices/SeniatTraceabilityPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { AuditLogsPage } from '@/pages/settings/AuditLogsPage';
import { DoctorsPage } from '@/pages/doctors/DoctorsPage';
import { ServicesPage } from '@/pages/services/ServicesPage';

// Pages - Patient Portal
import { PatientPortalPage } from '@/pages/patient-portal/PatientPortalPage';

export function App() {
  const { isLoading, isAuthenticated } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-medical-500"></div>
      </div>
    );
  }

  return (
    <ToastProvider>
      <Routes>
        {/* Auth routes */}
        <Route
          path="/login"
          element={
            isAuthenticated ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <AuthLayout>
                <LoginPage />
              </AuthLayout>
            )
          }
        />
        <Route
          path="/register"
          element={
            isAuthenticated ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <AuthLayout>
                <RegisterPage />
              </AuthLayout>
            )
          }
        />

        {/* Public portal */}
        <Route path="/portal" element={<PatientPortalPage />} />

        {/* Protected routes */}
        <Route
          path="/dashboard"
          element={isAuthenticated ? <DashboardLayout /> : <Navigate to="/login" replace />}
        >
          <Route index element={<DashboardPage />} />
          <Route path="patients" element={<PatientsPage />} />
          <Route path="patients/:id" element={<PatientDetailPage />} />
          <Route path="appointments" element={<AppointmentsPage />} />
          <Route path="consultations" element={<ConsultationsPage />} />
          <Route path="consultations/new" element={<ConsultationCreatePage />} />
          <Route path="consultations/:id" element={<ConsultationDetailPage />} />
          <Route path="invoices" element={<InvoicesPage />} />
          <Route path="invoices/:id" element={<InvoiceDetailPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="seniat-logs" element={<SeniatTraceabilityPage />} />
            <Route path="doctors" element={<DoctorsPage />} />
          <Route path="services" element={<ServicesPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="settings/audit" element={<AuditLogsPage />} />
        </Route>

        {/* Redirects */}
        <Route
          path="/"
          element={<Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />}
        />
        <Route
          path="*"
          element={<Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />}
        />
      </Routes>
    </ToastProvider>
  );
}
