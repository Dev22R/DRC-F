import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { Loader2, Heart } from 'lucide-react';
import { useAuthStore } from './store/authStore.js';
import WelcomeFlowPage from './pages/WelcomeFlowPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import OnboardingPage from './pages/OnboardingPage.jsx';
import AppShell from './components/layout/AppShell.jsx';
import ChatsPage from './pages/ChatsPage.jsx';
import StoriesPage from './pages/StoriesPage.jsx';
import SnapsPage from './pages/SnapsPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import IosInstallBanner from './components/ui/IosInstallBanner.jsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

function AppRouter() {
  const { user, isAuthenticated, isBootstrapping, bootstrap } = useAuthStore();

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  if (isBootstrapping) {
    return (
      <div className="flex h-dvh w-full flex-col items-center justify-center gap-3 bg-[#fff5f8]">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-400 to-rose-500 shadow-lg shadow-pink-300/60">
          <Heart className="h-7 w-7 fill-white text-white" />
        </div>
        <Loader2 className="h-5 w-5 animate-spin text-pink-500" />
      </div>
    );
  }

  // Logged-out routes: 3 intro slides -> /login (phone + password) /register /forgot-password
  if (!isAuthenticated) {
    const hasSeenWelcome = localStorage.getItem('love_space_welcomed') === 'true';
    return (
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
    );
  }

  // Authenticated but profile not complete -> dedicated /setup-profile route
  if (!user?.isProfileComplete) {
    return (
      <Routes>
        <Route path="/setup-profile" element={<OnboardingPage />} />
        <Route path="*" element={<Navigate to="/setup-profile" replace />} />
      </Routes>
    );
  }

  // Fully authenticated app routes
  return (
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
        <Route path="*" element={<Navigate to="/chats" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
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
    </QueryClientProvider>
  );
}
