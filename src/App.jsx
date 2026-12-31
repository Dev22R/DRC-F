import { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { Loader2, Heart } from 'lucide-react';
import { useAuthStore } from './store/authStore.js';
import AppLockGate from './components/ui/AppLockGate.jsx';
import IosInstallBanner from './components/ui/IosInstallBanner.jsx';
import OfflineBanner from './components/ui/OfflineBanner.jsx';
import { applyAppTheme, getSavedAppTheme } from './utils/appThemes.js';

import AppShell from './components/layout/AppShell.jsx';
import ChatsPage from './pages/ChatsPage.jsx';

// Secondary route-level code splitting for faster mobile loads
const WelcomeFlowPage = lazy(() => import('./pages/WelcomeFlowPage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const RegisterPage = lazy(() => import('./pages/RegisterPage.jsx'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage.jsx'));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage.jsx'));
const StoriesPage = lazy(() => import('./pages/StoriesPage.jsx'));
const SnapsPage = lazy(() => import('./pages/SnapsPage.jsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'));
const PeerProfilePage = lazy(() => import('./pages/PeerProfilePage.jsx'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

function BrandLoader() {
  return (
    <div className="flex h-dvh w-full flex-col items-center justify-center gap-3 bg-[#fff5f8]">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-400 to-rose-500 shadow-lg shadow-pink-300/60">
        <Heart className="h-7 w-7 fill-white text-white" />
      </div>
      <Loader2 className="h-5 w-5 animate-spin text-pink-500" />
    </div>
  );
}

function AppRouter() {
  const { user, isAuthenticated, isBootstrapping, bootstrap } = useAuthStore();

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  if (isBootstrapping) return <BrandLoader />;

  if (!isAuthenticated) {
    const hasSeenWelcome = localStorage.getItem('love_space_welcomed') === 'true';
    return (
      <Suspense fallback={<BrandLoader />}>
        <Routes>
          <Route path="/welcome/:step" element={<WelcomeFlowPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route
            path="*"
            element={<Navigate to={hasSeenWelcome ? '/login' : '/welcome/1'} replace />}
          />
        </Routes>
      </Suspense>
    );
  }

  if (!user?.isProfileComplete) {
    return (
      <Suspense fallback={<BrandLoader />}>
        <Routes>
          <Route path="/setup-profile" element={<OnboardingPage />} />
          <Route path="*" element={<Navigate to="/setup-profile" replace />} />
        </Routes>
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<BrandLoader />}>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<Navigate to="/chats" replace />} />
          <Route path="/chats" element={<ChatsPage />} />
          <Route path="/chats/:conversationId" element={<ChatsPage />} />
          <Route path="/status" element={<StoriesPage />} />
          <Route path="/stories" element={<Navigate to="/status" replace />} />
          <Route path="/snaps" element={<SnapsPage />} />
          <Route path="/profile" element={<SettingsPage />} />
          <Route path="/settings" element={<Navigate to="/profile" replace />} />
          <Route path="/user/:userId" element={<PeerProfilePage />} />
          <Route path="*" element={<Navigate to="/chats" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default function App() {
  useEffect(() => {
    applyAppTheme(getSavedAppTheme());
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AppLockGate>
        <BrowserRouter>
          <OfflineBanner />
          <AppRouter />
          <IosInstallBanner />
          <Toaster
            theme="light"
            position="top-center"
            richColors
            toastOptions={{
              style: {
                background: '#ffffff',
                border: '1px solid rgba(236,72,153,0.2)',
                color: '#2a1824',
              },
            }}
          />
        </BrowserRouter>
      </AppLockGate>
    </QueryClientProvider>
  );
}
