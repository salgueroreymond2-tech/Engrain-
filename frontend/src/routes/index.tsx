import { lazy } from 'react';
import { createBrowserRouter } from 'react-router-dom';

// Layouts
import { PublicLayout } from '../layouts/PublicLayout';
import { AuthLayout } from '../layouts/AuthLayout';
import { WorkshopLayout } from '../layouts/WorkshopLayout';
import { OwnerLayout } from '../layouts/OwnerLayout';
import { AdminLayout } from '../modules/admin/components/AdminLayout';
import { AdminDashboardPage } from '../modules/admin/pages/AdminDashboardPage';
import { AdminUsersPage } from '../modules/admin/pages/AdminUsersPage';
import { AdminOrganizationsPage } from '../modules/admin/pages/AdminOrganizationsPage';
import { AdminCatalogPage } from '../modules/admin/pages/AdminCatalogPage';
import { AdminGovernancePage } from '../modules/admin/pages/AdminGovernancePage';
import { AdminAuditPage } from '../modules/admin/pages/AdminAuditPage';
import { AdminReportsPage } from '../modules/admin/pages/AdminReportsPage';

// Public Pages
import { LandingPage } from '../pages/LandingPage';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { PassportPublicPage } from '../pages/PassportPublicPage';
import { PublicVehicleVerificationPage } from '../pages/PublicVehicleVerificationPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ProtectedRoute } from './ProtectedRoute';
import { MobileAccountPage } from '../pages/MobileAccountPage';
import { PrivacyCenterPage } from '../pages/PrivacyCenterPage';
import { AdminPrivacyGovernancePage } from '../pages/AdminPrivacyGovernancePage';
import { LegalDocumentsPage } from '../pages/LegalDocumentsPage';

// Workshop Pages
const WorkshopOverviewPage = lazy(() => import('../pages/workshop/WorkshopOverviewPage').then((module) => ({ default: module.WorkshopOverviewPage })));
import { WorkshopVehiclesPage } from '../pages/workshop/WorkshopVehiclesPage';
import { WorkshopWorkOrdersPage } from '../pages/workshop/WorkshopWorkOrdersPage';
import { WorkshopMaintenancePage } from '../pages/workshop/WorkshopMaintenancePage';
import { WorkshopDiagnosticsPage } from '../pages/workshop/WorkshopDiagnosticsPage';
import { WorkshopSettingsPage } from '../pages/workshop/WorkshopSettingsPage';
import { WorkshopVehicleVerificationPage } from '../pages/workshop/WorkshopVehicleVerificationPage';
import { WorkshopAiHubPage } from '../pages/workshop/WorkshopAiHubPage';

// Owner Pages
const OwnerOverviewPage = lazy(() => import('../pages/owner/OwnerOverviewPage').then((module) => ({ default: module.OwnerOverviewPage })));
import { OwnerGaragePage } from '../pages/owner/OwnerGaragePage';
import { OwnerVehicleDetailPage } from '../pages/owner/OwnerVehicleDetailPage';
import { OwnerMaintenancePage } from '../pages/owner/OwnerMaintenancePage';
import { OwnerDiagnosticsPage } from '../pages/owner/OwnerDiagnosticsPage';
import { OwnerPassportPage } from '../pages/owner/OwnerPassportPage';
import { OwnerAiHubPage } from '../pages/owner/OwnerAiHubPage';

export const router = createBrowserRouter([
  // Public Portal Routes
  {
    path: '/',
    element: <PublicLayout />,
    children: [
      {
        index: true,
        element: <LandingPage />,
      },
      { path: 'legal/:type', element: <LegalDocumentsPage /> },
    ],
  },

  // Auth Routes (AuthLayout)
  {
    element: <AuthLayout />,
    children: [
      {
        path: '/login',
        element: <LoginPage />,
      },
      {
        path: '/register',
        element: <RegisterPage />,
      },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
    ],
  },

  // Public Passport Viewer (Standalone Verified View)
  {
    path: '/passport/:token',
    element: <PassportPublicPage />,
  },
  {
    path: '/verify-certificate/:token',
    element: <PublicVehicleVerificationPage />,
  },

  // Protected portal routes
  {
    element: <ProtectedRoute />,
    children: [{
      path: '/admin', element: <AdminLayout />, children: [
        { index: true, element: <AdminDashboardPage /> },
        { path: 'users', element: <AdminUsersPage /> },
        { path: 'organizations', element: <AdminOrganizationsPage /> },
        { path: 'agents', element: <AdminCatalogPage mode="agents" /> },
        { path: 'workflows', element: <AdminCatalogPage mode="workflows" /> },
        { path: 'integrations', element: <AdminCatalogPage mode="integrations" /> },
        { path: 'governance', element: <AdminGovernancePage /> },
        { path: 'audit', element: <AdminAuditPage /> },
        { path: 'reports', element: <AdminReportsPage /> },
      ],
    }, {
      path: '/workshop', element: <WorkshopLayout />, children: [
      {
        index: true,
        element: <WorkshopOverviewPage />,
      },
      {
        path: 'vehicles',
        element: <WorkshopVehiclesPage />,
      },
      {
        path: 'vehicles/:vehicleId/verification',
        element: <WorkshopVehicleVerificationPage />,
      },
      {
        path: 'work-orders',
        element: <WorkshopWorkOrdersPage />,
      },
      {
        path: 'maintenance',
        element: <WorkshopMaintenancePage />,
      },
      {
        path: 'diagnostics',
        element: <WorkshopDiagnosticsPage />,
      },
      {
        path: 'settings',
        element: <WorkshopSettingsPage />,
      },
      { path: 'account', element: <MobileAccountPage /> },
        { path: 'account/privacy', element: <PrivacyCenterPage /> },
      {
        path: 'ai-hub',
        element: <WorkshopAiHubPage />,
      },
      ],
    }, {
      path: '/owner', element: <OwnerLayout />, children: [
      {
        index: true,
        element: <OwnerOverviewPage />,
      },
      {
        path: 'garage',
        element: <OwnerGaragePage />,
      },
      {
        path: 'vehicles/:id',
        element: <OwnerVehicleDetailPage />,
      },
      {
        path: 'maintenance',
        element: <OwnerMaintenancePage />,
      },
      {
        path: 'diagnostics',
        element: <OwnerDiagnosticsPage />,
      },
      {
        path: 'passport',
        element: <OwnerPassportPage />,
      },
      {
        path: 'ai-hub',
        element: <OwnerAiHubPage />,
      },
      { path: 'account', element: <MobileAccountPage /> },
      { path: 'account/privacy', element: <PrivacyCenterPage /> },
      ],
    }],
  },

  { path: '/admin/privacy', element: <ProtectedRoute />, children: [{ index: true, element: <AdminPrivacyGovernancePage /> }] },

  // 404 Route
  {
    path: '*',
    element: <NotFoundPage />,
  },
]);
