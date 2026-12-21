import { lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppShell } from '@/components/layout/AppShell';
import { RealtimeProvider } from '@/components/realtime/RealtimeProvider';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { HelpPage } from '@/pages/HelpPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { TermsPage } from '@/pages/legal/TermsPage';
import { PrivacyPage } from '@/pages/legal/PrivacyPage';
import { RefundPage } from '@/pages/legal/RefundPage';

const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((module) => ({ default: module.DashboardPage })),
);
const AnalyticsPage = lazy(() =>
  import('@/pages/AnalyticsPage').then((module) => ({ default: module.AnalyticsPage })),
);
const DownloadPage = lazy(() =>
  import('@/pages/DownloadPage').then((module) => ({ default: module.DownloadPage })),
);
const RolesPage = lazy(() =>
  import('@/pages/RolesPage').then((module) => ({ default: module.RolesPage })),
);
const UsersPage = lazy(() =>
  import('@/pages/UsersPage').then((module) => ({ default: module.UsersPage })),
);
const DownloadHistoryPage = lazy(() =>
  import('@/pages/DownloadHistoryPage').then((module) => ({ default: module.DownloadHistoryPage })),
);
const WalletPage = lazy(() =>
  import('@/pages/WalletPage').then((module) => ({ default: module.WalletPage })),
);
const PaymentQrPage = lazy(() =>
  import('@/pages/PaymentQrPage').then((module) => ({ default: module.PaymentQrPage })),
);
const ProductManagementPage = lazy(() =>
  import('@/pages/ProductManagementPage').then((module) => ({
    default: module.ProductManagementPage,
  })),
);
const AdminConfigPage = lazy(() =>
  import('@/pages/AdminConfigPage').then((module) => ({ default: module.AdminConfigPage })),
);
const PromoPage = lazy(() =>
  import('@/pages/PromoPage').then((module) => ({ default: module.PromoPage })),
);
const AdminWalletsPage = lazy(() =>
  import('@/pages/AdminWalletsPage').then((module) => ({ default: module.AdminWalletsPage })),
);
const AdminTopupsPage = lazy(() =>
  import('@/pages/AdminTopupsPage').then((module) => ({ default: module.AdminTopupsPage })),
);
const ReferralPage = lazy(() =>
  import('@/pages/ReferralPage').then((module) => ({ default: module.ReferralPage })),
);
const NotificationsPage = lazy(() =>
  import('@/pages/NotificationsPage').then((module) => ({ default: module.NotificationsPage })),
);
const AdminSupportPage = lazy(() =>
  import('@/pages/AdminSupportPage').then((module) => ({ default: module.AdminSupportPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RealtimeProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/lupa-password" element={<ForgotPasswordPage />} />
            <Route path="/bantuan" element={<HelpPage />} />
            <Route path="/syarat-ketentuan" element={<TermsPage />} />
            <Route path="/kebijakan-privasi" element={<PrivacyPage />} />
            <Route path="/kebijakan-refund" element={<RefundPage />} />

            <Route
              element={
                <ProtectedRoute>
                  <AppShell />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route
                path="/download"
                element={
                  <ProtectedRoute permission="downloads:create">
                    <DownloadPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/users"
                element={
                  <ProtectedRoute permission="users:read">
                    <UsersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/roles"
                element={
                  <ProtectedRoute permission="roles:read">
                    <RolesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/history"
                element={
                  <ProtectedRoute permission="downloads:read">
                    <DownloadHistoryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/wallet"
                element={
                  <ProtectedRoute permission="wallet:read">
                    <WalletPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/wallet/pembayaran/:jenis/:id"
                element={
                  <ProtectedRoute permission="wallet:read">
                    <PaymentQrPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/referrals"
                element={
                  <ProtectedRoute permission="referrals:read">
                    <ReferralPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route
                path="/admin/config"
                element={
                  <ProtectedRoute
                    permission={['products:manage', 'referrals:manage', 'rewards:manage']}
                  >
                    <AdminConfigPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/products"
                element={
                  <ProtectedRoute permission="products:manage">
                    <ProductManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/pricing" element={<Navigate to="/products" replace />} />
              <Route
                path="/settings/credits"
                element={<Navigate to="/admin/config?tab=credits" replace />}
              />
              <Route
                path="/admin/referrals"
                element={<Navigate to="/admin/config?tab=referral" replace />}
              />
              <Route
                path="/admin/promos"
                element={
                  <ProtectedRoute permission="promos:manage">
                    <PromoPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/rewards"
                element={<Navigate to="/admin/config?tab=rewards" replace />}
              />
              <Route
                path="/admin/wallets"
                element={
                  <ProtectedRoute permission="wallet:manage">
                    <AdminWalletsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/topups"
                element={
                  <ProtectedRoute permission="wallet:manage">
                    <AdminTopupsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/analytics"
                element={
                  <ProtectedRoute permission={['wallet:manage', 'referrals:read']}>
                    <AnalyticsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/support"
                element={
                  <ProtectedRoute permission="chat:manage">
                    <AdminSupportPage />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </RealtimeProvider>
    </QueryClientProvider>
  );
}
