import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AdminConsole } from './components/AdminConsole';
import { CustomerStorefront } from './components/CustomerStorefront';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Toast, type ToastMessage, type ToastTone } from './components/Toast';
import {
  checkIsAdmin,
  subscribeAllDealsForAdmin,
  subscribePublishedDeals,
  subscribeStorefrontSettings,
} from './lib/dealsService';
import { auth } from './lib/firebase';
import {
  DEFAULT_STOREFRONT_SETTINGS,
  type Deal,
  type StorefrontSettings,
} from './lib/types';

type AppView = 'customer' | 'admin';

function detectInitialView(): AppView {
  if (typeof window === 'undefined') return 'customer';
  if (
    window.location.hash === '#admin' ||
    window.location.pathname.toLowerCase().endsWith('/admin')
  ) {
    return 'admin';
  }
  return 'customer';
}

function DealHobApp() {
  const [view, setView] = useState<AppView>(detectInitialView);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecking, setAdminChecking] = useState(false);

  const [publishedDeals, setPublishedDeals] = useState<Deal[]>([]);
  const [publishedLoading, setPublishedLoading] = useState(true);

  const [adminDeals, setAdminDeals] = useState<Deal[]>([]);
  const [adminDealsLoading, setAdminDealsLoading] = useState(false);

  const [settings, setSettings] = useState<StorefrontSettings>(
    DEFAULT_STOREFRONT_SETTINGS,
  );

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: ToastTone = 'success') => {
    setToast({ id: Date.now(), text, tone });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Sync URL hash changes (back/forward navigation)
  useEffect(() => {
    const handleHashChange = () => {
      setView(window.location.hash === '#admin' ? 'admin' : 'customer');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateTo = useCallback((nextView: AppView) => {
    setView(nextView);
    if (nextView === 'admin') {
      if (window.location.hash !== '#admin') {
        window.location.hash = 'admin';
      }
    } else if (window.location.hash === '#admin') {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`,
      );
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setIsAdmin(false);
        setAdminChecking(false);
        setAdminDeals([]);
        return;
      }

      setAdminChecking(true);
      checkIsAdmin(nextUser.uid, nextUser.email, nextUser.emailVerified)
        .then((allowed) => {
          setIsAdmin(allowed);
        })
        .catch(() => {
          setIsAdmin(false);
        })
        .finally(() => {
          setAdminChecking(false);
        });
    });
    return unsubscribe;
  }, []);

  // Live subscription to public storefront settings
  useEffect(() => {
    const unsubscribe = subscribeStorefrontSettings(
      (nextSettings) => setSettings(nextSettings),
      () => {
        setSettings({ ...DEFAULT_STOREFRONT_SETTINGS });
      },
    );
    return unsubscribe;
  }, []);

  // Live subscription to published deals (public storefront)
  useEffect(() => {
    setPublishedLoading(true);
    const unsubscribe = subscribePublishedDeals(
      (deals) => {
        setPublishedDeals(deals);
        setPublishedLoading(false);
      },
      (err) => {
        console.error('Failed to load published deals:', err);
        setPublishedLoading(false);
      },
    );
    return unsubscribe;
  }, []);

  // Live subscription to ALL deals (published + draft) strictly for verified admins
  const userId = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !userId || !isAdmin || view !== 'admin') {
      return;
    }
    setAdminDealsLoading(true);
    const unsubscribe = subscribeAllDealsForAdmin(
      (deals) => {
        setAdminDeals(deals);
        setAdminDealsLoading(false);
      },
      (err) => {
        console.error('Failed to load admin deals:', err);
        setAdminDealsLoading(false);
        showToast('Could not load deals list.', 'error');
      },
    );
    return unsubscribe;
  }, [authReady, userId, isAdmin, view, showToast]);

  return (
    <>
      {view === 'admin' ? (
        <AdminConsole
          user={user}
          authReady={authReady}
          isAdmin={isAdmin}
          adminChecking={adminChecking}
          deals={adminDeals}
          dealsLoading={adminDealsLoading}
          settings={settings}
          onOpenStorefront={() => navigateTo('customer')}
          onToast={showToast}
        />
      ) : (
        <CustomerStorefront
          deals={publishedDeals}
          settings={settings}
          loading={publishedLoading}
          onToast={showToast}
        />
      )}
      <Toast toast={toast} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DealHobApp />
    </ErrorBoundary>
  );
}
