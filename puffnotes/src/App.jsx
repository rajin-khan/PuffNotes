import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import LandingPage from './components/LandingPage';
import MarketingLanding from './components/MarketingLanding';
import OnlineSetupModal from './components/OnlineSetupModal';
import PageMetadata from './components/PageMetadata';
import PrivacyPage from './components/PrivacyPage';
import UnsupportedOfflineNotice from './components/UnsupportedOfflineNotice';
import { supportsOfflineMode } from './lib/deviceSupport';
import { connectDrive } from './lib/onlineSetup';
import { getStoredTheme } from './lib/themeManager';
import { capture, capturePageview } from './lib/analytics';

const OfflineApp = lazy(() => import('./components/OfflineApp'));
const OnlineApp = lazy(() => import('./components/OnlineApp'));

function LoadingScreen() {
  return <div className="flex min-h-[100dvh] items-center justify-center bg-[#17130f] text-[#fff8f0]"><p className="font-serif text-3xl">puffnotes</p></div>;
}

function NotFound() {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-[#f7efe5] px-6 text-center text-[#34251c]">
      <p className="font-mono text-xs uppercase tracking-[0.18em]">404</p>
      <h1 className="text-balance font-serif text-5xl">This page wandered off.</h1>
      <a className="rounded-full bg-[#34251c] px-6 py-3 font-mono text-sm text-[#fff8f0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4" href="/">Return home</a>
    </main>
  );
}

function AppRoutes() {
  const navigate = useNavigate();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const [session, setSession] = useState(null);
  const [setupError, setSetupError] = useState('');
  const [stage, setStage] = useState(() =>
    location.pathname === '/auth/callback' ? 'returning' : null
  );
  const busy = useRef(false);
  const setupSteps = [
    { label: 'Authenticating...', status: stage === 'drive' ? 'complete' : 'loading' },
    { label: 'Finding or creating your Google Drive folder...', status: 'loading' },
  ];

  useEffect(() => {
    capturePageview(location.pathname);
    if (location.pathname === '/app') capture('puffnotes_app_opened', { offline_supported: supportsOfflineMode() });
  }, [location.pathname]);

  useEffect(() => {
    if (location.pathname !== '/app/online' || !session) return undefined;
    let isActive = true;
    let unsubscribe;
    import('./lib/supabase').then(({ subscribeToAuthChanges }) => {
      if (!isActive) return;
      unsubscribe = subscribeToAuthChanges((currentUser) => {
        if (!isActive || currentUser === session.user.id) return;
        setSession(null);
        navigate('/app', { replace: true });
      });
    }).catch(() => {
      if (!isActive) return;
      setSession(null);
      setSetupError('Session check failed. Please sign in again.');
      navigate('/app', { replace: true });
    });
    return () => { isActive = false; unsubscribe?.(); };
  }, [location.pathname, navigate, session]);

  const startOffline = () => { capture('puffnotes_mode_selected', { storage_mode: 'offline' }); navigate('/app/offline'); };

  const setupOnline = useCallback(async (resume) => {
    if (busy.current) return;
    busy.current = true;
    setSession(null);
    setSetupError('');
    setStage('auth');
    try {
      const client = await import('./lib/supabase');
      if (!resume) {
        await client.startGoogleSignIn();
        return;
      }
      const params = new URLSearchParams(location.search);
      const code = params.get('code');
      if (!code || params.has('error')) throw new Error();
      const connected = await connectDrive(client, code, () => setStage('drive'));
      setSession(connected);
      capture('puffnotes_online_setup_completed');
      navigate('/app/online', { replace: resume });
    } catch {
      capture('puffnotes_online_setup_failed');
      setSetupError('Check your Google account and Drive access, then try again.');
      if (resume) navigate('/app', { replace: true });
    } finally {
      busy.current = false;
      setStage(null);
    }
  }, [navigate, location.search]);

  useEffect(() => {
    if (stage === 'returning') setupOnline(true);
  }, [stage, setupOnline]);

  const startOnline = () => {
    capture('puffnotes_mode_selected', { storage_mode: 'online' });
    capture('puffnotes_online_setup_started');
    setupOnline(false);
  };

  const signOut = async () => {
    try {
      const { signOut: supabaseSignOut } = await import('./lib/supabase');
      await supabaseSignOut();
    } catch (error) {
      console.error('Sign out error', error);
    } finally {
      setSession(null);
      navigate('/app', { replace: true });
    }
  };

  return (
    <>
      <PageMetadata />
      <AnimatePresence>
        {(stage || setupError) && (
          <OnlineSetupModal
            steps={setupSteps}
            error={setupError}
            onRetry={startOnline}
            onCancel={() => setSetupError('')}
            theme={getStoredTheme()}
          />
        )}
      </AnimatePresence>
      <Suspense fallback={<LoadingScreen />}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={location.pathname} initial={shouldReduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: 'easeOut' }}>
            <Routes location={location}>
              <Route path="/" element={<MarketingLanding onOpenApp={() => { capture('puffnotes_marketing_cta_clicked', { surface: 'landing' }); navigate('/app'); }} />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/welcome" element={<Navigate to="/" replace />} />
              <Route path="/app" element={<LandingPage onStartOffline={startOffline} onStartOnline={startOnline} isOnlineLoading={Boolean(stage)} />} />
              <Route path="/app/offline" element={supportsOfflineMode() ? <OfflineApp onGoToLanding={() => navigate('/app')} /> : <UnsupportedOfflineNotice onBack={() => navigate('/app')} onUseOnline={startOnline} />} />
              <Route path="/app/offline/unsupported" element={<Navigate to="/app/offline" replace />} />
              <Route path="/auth/callback" element={<LoadingScreen />} />
              <Route path="/app/online" element={session ? <OnlineApp {...session} onSignOut={signOut} onGoToLanding={() => navigate('/app')} /> : <Navigate to="/app" replace />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </motion.div>
        </AnimatePresence>
      </Suspense>
    </>
  );
}

export default function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>;
}
