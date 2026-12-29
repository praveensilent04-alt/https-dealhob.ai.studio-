import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowUpRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  LogOut,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  createDeal,
  deleteDeal,
  importDealsBatch,
  toggleDealFeatured,
  toggleDealStatus,
  updateDeal,
} from '../lib/dealsService';
import { auth } from '../lib/firebase';
import {
  CATEGORIES,
  DEAL_CONSTRAINTS,
  formatINR,
  getDiscountPercent,
  normalizeCategory,
  normalizeStatus,
  normalizeStore,
  parseDateTimeLocalValue,
  parseOptionalDate,
  readLegacyLocalStorageDeals,
  SAMPLE_DEALS,
  sanitizeHttpUrl,
  STORE_TEXT_COLORS,
  STORES,
  toDateTimeLocalValue,
  validateDealForm,
  type CategoryName,
  type Deal,
  type DealFormValues,
  type DealStatus,
  type StorefrontSettings,
  type StoreName,
} from '../lib/types';
import { BrandLogo } from './BrandLogo';
import { ConfirmDialog } from './ConfirmDialog';
import { CountdownTimer, useNow } from './CountdownTimer';
import { DealVisual } from './DealVisual';
import { StorefrontControlsPanel } from './StorefrontControlsPanel';
import type { ToastTone } from './Toast';

interface AdminConsoleProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  adminChecking: boolean;
  deals: Deal[];
  dealsLoading: boolean;
  settings: StorefrontSettings;
  onOpenStorefront: () => void;
  onToast: (text: string, tone?: ToastTone) => void;
}

type AdminTab = 'deals' | 'storefront';
type StatusFilter = 'All' | DealStatus | 'expiring_soon' | 'expired';

const EMPTY_FORM: DealFormValues = {
  title: '',
  imageUrl: '',
  link: '',
  store: 'Amazon',
  category: 'Electronics',
  originalPrice: 0,
  dealPrice: 0,
  couponCode: '',
  status: 'published',
  featured: false,
  expiresAt: null,
};

interface PendingConfirm {
  title: string;
  message: string;
  confirmLabel: string;
  danger: boolean;
  action: () => Promise<void>;
}

export function AdminConsole({
  user,
  authReady,
  isAdmin,
  adminChecking,
  deals,
  dealsLoading,
  settings,
  onOpenStorefront,
  onToast,
}: AdminConsoleProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('deals');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const nowMs = useNow(1000);

  // Deal form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [link, setLink] = useState('');
  const [store, setStore] = useState<StoreName>('Amazon');
  const [category, setCategory] = useState<CategoryName>('Electronics');
  const [originalPriceStr, setOriginalPriceStr] = useState('');
  const [dealPriceStr, setDealPriceStr] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [status, setStatus] = useState<DealStatus>('published');
  const [featured, setFeatured] = useState(false);
  const [expiresAtStr, setExpiresAtStr] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // List filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStore, setFilterStore] = useState('All');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterStatus, setFilterStatus] = useState<StatusFilter>('All');

  // Utilities & confirmations
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<PendingConfirm | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [legacyDeals, setLegacyDeals] = useState<DealFormValues[]>([]);
  const [legacyDismissed, setLegacyDismissed] = useState(false);

  const formRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLegacyDeals(readLegacyLocalStorageDeals());
  }, []);

  const originalPriceNum = Number(originalPriceStr) || 0;
  const dealPriceNum = Number(dealPriceStr) || 0;
  const previewDiscount = getDiscountPercent(originalPriceNum, dealPriceNum);
  const parsedFormExpiry = parseDateTimeLocalValue(expiresAtStr);

  const stats = useMemo(() => {
    const total = deals.length;
    const published = deals.filter((d) => d.status === 'published').length;
    const drafts = total - published;
    const expiringSoon = deals.filter((d) => {
      if (!d.expiresAt) return false;
      const diff = d.expiresAt.getTime() - nowMs;
      return diff > 0 && diff <= 24 * 60 * 60 * 1000;
    }).length;
    const expired = deals.filter(
      (d) => d.expiresAt && d.expiresAt.getTime() <= nowMs,
    ).length;
    const avgDiscount =
      total === 0
        ? 0
        : Math.round(
            deals.reduce(
              (acc, d) => acc + getDiscountPercent(d.originalPrice, d.dealPrice),
              0,
            ) / total,
          );
    return { total, published, drafts, expiringSoon, expired, avgDiscount };
  }, [deals, nowMs]);

  const filteredDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deals.filter((item) => {
      const matchStore = filterStore === 'All' || item.store === filterStore;
      const matchCat =
        filterCategory === 'All' || item.category === filterCategory;
      let matchStatus = true;
      if (filterStatus === 'published' || filterStatus === 'draft') {
        matchStatus = item.status === filterStatus;
      } else if (filterStatus === 'expiring_soon') {
        const diff = item.expiresAt ? item.expiresAt.getTime() - nowMs : -1;
        matchStatus = diff > 0 && diff <= 24 * 60 * 60 * 1000;
      } else if (filterStatus === 'expired') {
        matchStatus = Boolean(
          item.expiresAt && item.expiresAt.getTime() <= nowMs,
        );
      }
      const matchQ =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.store.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.couponCode.toLowerCase().includes(q);
      return matchStore && matchCat && matchStatus && matchQ;
    });
  }, [deals, searchQuery, filterStore, filterCategory, filterStatus, nowMs]);

  const hasFilters =
    searchQuery.trim().length > 0 ||
    filterStore !== 'All' ||
    filterCategory !== 'All' ||
    filterStatus !== 'All';

  async function handleGoogleSignIn() {
    setAuthError(null);
    setAuthBusy(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Unable to sign in with Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    try {
      await signOut(auth);
      onToast('Signed out', 'info');
    } catch {
      onToast('Unable to sign out.', 'error');
    }
  }

  function applyExpiryPreset(hours: number) {
    const target = new Date(Date.now() + hours * 60 * 60 * 1000);
    setExpiresAtStr(toDateTimeLocalValue(target));
  }

  function resetForm() {
    setEditingId(null);
    setTitle(EMPTY_FORM.title);
    setImageUrl(EMPTY_FORM.imageUrl);
    setLink(EMPTY_FORM.link);
    setStore(EMPTY_FORM.store);
    setCategory(EMPTY_FORM.category);
    setOriginalPriceStr('');
    setDealPriceStr('');
    setCouponCode('');
    setStatus('published');
    setFeatured(false);
    setExpiresAtStr('');
    setFormError(null);
  }

  function startEdit(deal: Deal) {
    setActiveTab('deals');
    setEditingId(deal.id);
    setTitle(deal.title);
    setImageUrl(deal.imageUrl);
    setLink(deal.link);
    setStore(deal.store);
    setCategory(deal.category);
    setOriginalPriceStr(String(deal.originalPrice));
    setDealPriceStr(String(deal.dealPrice));
    setCouponCode(deal.couponCode);
    setStatus(deal.status);
    setFeatured(deal.featured);
    setExpiresAtStr(toDateTimeLocalValue(deal.expiresAt));
    setFormError(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setFormError(null);

    const payload: DealFormValues = {
      title,
      imageUrl,
      link,
      store,
      category,
      originalPrice: Number(originalPriceStr),
      dealPrice: Number(dealPriceStr),
      couponCode,
      status,
      featured,
      expiresAt: parseDateTimeLocalValue(expiresAtStr),
    };

    const validationError = validateDealForm(payload);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await updateDeal(editingId, payload);
        onToast('Deal updated live!');
      } else {
        await createDeal(payload, user.uid);
        onToast(
          payload.status === 'published'
            ? 'New deal published live!'
            : 'Saved deal as draft.',
        );
      }
      resetForm();
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Unable to save deal.';
      setFormError(msg);
      onToast('Could not save deal.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTogglePublish(deal: Deal) {
    const next: DealStatus = deal.status === 'published' ? 'draft' : 'published';
    setBusyId(deal.id);
    try {
      await toggleDealStatus(deal.id, next);
      onToast(
        next === 'published'
          ? 'Published to customer storefront.'
          : 'Moved back to drafts.',
        'info',
      );
    } catch {
      onToast('Could not update visibility.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleFeatured(deal: Deal) {
    setBusyId(deal.id);
    try {
      await toggleDealFeatured(deal.id, !deal.featured);
      onToast(
        !deal.featured ? 'Pinned as featured deal.' : 'Removed from featured.',
        'info',
      );
    } catch {
      onToast('Could not update featured state.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  function requestDelete(deal: Deal) {
    setConfirmState({
      title: 'Delete deal?',
      message: `"${deal.title}" will be permanently removed from Firestore and the customer storefront.`,
      confirmLabel: 'Delete',
      danger: true,
      action: async () => {
        await deleteDeal(deal.id);
        if (editingId === deal.id) resetForm();
        onToast('Deal deleted.', 'info');
      },
    });
  }

  function requestLoadSamples() {
    if (!user) return;
    setConfirmState({
      title: 'Load 6 sample Indian deals?',
      message:
        'Adds 5 published sample offers and 1 draft offer (Sony, Nike, Minimalist, Swiggy, Prestige, Zomato) to Firestore.',
      confirmLabel: 'Load samples',
      danger: false,
      action: async () => {
        const count = await importDealsBatch(SAMPLE_DEALS, user.uid);
        onToast(`Added ${count} sample deals!`);
      },
    });
  }

  function requestImportLegacy() {
    if (!user || legacyDeals.length === 0) return;
    setConfirmState({
      title: `Import ${legacyDeals.length} local deals?`,
      message:
        'Moves deals found in this browser from your previous standalone HTML app into live Firestore storage.',
      confirmLabel: 'Import now',
      danger: false,
      action: async () => {
        const count = await importDealsBatch(legacyDeals, user.uid);
        setLegacyDismissed(true);
        onToast(`Imported ${count} deals to Firestore!`);
      },
    });
  }

  async function runConfirmedAction() {
    if (!confirmState) return;
    setConfirmLoading(true);
    try {
      await confirmState.action();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Action failed.';
      onToast(msg, 'error');
    } finally {
      setConfirmLoading(false);
      setConfirmState(null);
    }
  }

  function handleExportJson() {
    const clean = deals.map((d) => ({
      title: d.title,
      imageUrl: d.imageUrl,
      link: d.link,
      store: d.store,
      category: d.category,
      originalPrice: d.originalPrice,
      dealPrice: d.dealPrice,
      couponCode: d.couponCode,
      status: d.status,
      featured: d.featured,
      expiresAt: d.expiresAt ? d.expiresAt.toISOString() : null,
    }));
    const blob = new Blob([JSON.stringify(clean, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dealhob-deals-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onToast('Exported deals JSON backup.');
  }

  function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !user) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const parsed = JSON.parse(String(e.target?.result ?? '[]'));
        if (!Array.isArray(parsed)) {
          throw new Error('JSON must be an array of deals.');
        }
        const normalized: DealFormValues[] = parsed.map((item) => {
          const rec = item as Record<string, unknown>;
          return {
            title: String(rec.title ?? '').trim(),
            imageUrl: sanitizeHttpUrl(rec.imageUrl ?? rec.image ?? ''),
            link: String(rec.link ?? '').trim(),
            store: normalizeStore(rec.store),
            category: normalizeCategory(rec.category),
            originalPrice: Number(rec.originalPrice) || 0,
            dealPrice: Number(rec.dealPrice) || 0,
            couponCode: String(rec.couponCode ?? rec.coupon ?? '').trim(),
            status: normalizeStatus(rec.status),
            featured: Boolean(rec.featured),
            expiresAt: parseOptionalDate(rec.expiresAt),
          };
        });
        const count = await importDealsBatch(normalized, user.uid);
        onToast(`Imported ${count} deals to Firestore!`);
      } catch (err) {
        onToast(
          err instanceof Error ? err.message : 'Invalid JSON file.',
          'error',
        );
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  }

  function copyStorefrontLink() {
    const url = `${window.location.origin}${window.location.pathname}`;
    const done = () => onToast('Customer storefront link copied!');
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard
        .writeText(url)
        .then(done)
        .catch(() => onToast(url, 'info'));
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        done();
      } catch {
        onToast(url, 'info');
      }
      document.body.removeChild(textarea);
    }
  }

  // Auth loading state
  if (!authReady || adminChecking) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
        <div className="text-sm font-medium text-slate-600">
          Checking admin session...
        </div>
      </div>
    );
  }

  // Unauthenticated gate
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <header className="bg-slate-900 text-white px-6 h-16 flex items-center">
          <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-6">
            <span className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0">
              <BrandLogo size="sm" />
              DealHob Admin
            </span>
            <button
              type="button"
              onClick={onOpenStorefront}
              className="text-xs font-semibold text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              View Storefront
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl p-7 text-center">
            <div className="flex justify-center mb-4">
              <BrandLogo size="lg" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              Sign in to DealHob Admin
            </h1>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Manage products, coupons, and storefront settings — then publish live to customers.
            </p>
            {authError && (
              <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 text-left">
                {authError}
              </div>
            )}
            <button
              type="button"
              disabled={authBusy}
              onClick={handleGoogleSignIn}
              className="mt-6 w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {authBusy ? 'Signing in...' : 'Sign in with Google'}
            </button>
            <button
              type="button"
              onClick={onOpenStorefront}
              className="mt-3 w-full py-2 px-4 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
            >
              Return to customer storefront
            </button>
          </div>
        </main>
      </div>
    );
  }

  // Signed in, but not an authorized admin
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-7 text-center">
          <h1 className="text-lg font-bold text-slate-900">
            Admin access required
          </h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            You are signed in as{' '}
            <strong className="font-semibold text-slate-900">
              {user.email}
            </strong>
            , which does not have permission to edit DealHob deals.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenStorefront}
              className="px-4 py-2.5 rounded-lg bg-brand hover:bg-brand-hover text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              View Storefront
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100/80 text-slate-900 flex flex-col">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <div className="flex items-center gap-6 min-w-0">
            <span className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0">
              <BrandLogo size="sm" />
              DealHob Admin
            </span>

            <nav className="hidden sm:flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('deals')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'deals'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Deals Manager
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('storefront')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'storefront'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Storefront Controls
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenStorefront}
              className="px-3.5 py-2 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">View Storefront</span>
              <span className="sm:hidden">Storefront</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              title={`Sign out (${user.email ?? 'Admin'})`}
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="sm:hidden px-4 pb-2.5 flex items-center gap-2 border-t border-slate-800 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab('deals')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'deals'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400'
            }`}
          >
            Deals Manager
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('storefront')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'storefront'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400'
            }`}
          >
            Storefront Controls
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {activeTab === 'storefront' ? (
          <StorefrontControlsPanel
            settings={settings}
            adminUid={user.uid}
            onToast={onToast}
            onOpenStorefront={onOpenStorefront}
          />
        ) : (
          <>
            {/* Legacy localStorage migration banner */}
            {!legacyDismissed && legacyDeals.length > 0 && (
              <div className="bg-white border border-orange-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-sm">
                  <p className="font-semibold text-slate-900">
                    Found {legacyDeals.length} saved deals from your previous localStorage app
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Import them into Firestore to publish them across all customer devices.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={requestImportLegacy}
                    className="px-3.5 py-2 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    Import local deals
                  </button>
                  <button
                    type="button"
                    onClick={() => setLegacyDismissed(true)}
                    className="p-2 text-slate-400 hover:text-slate-700"
                    aria-label="Dismiss migration notice"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* KPI Summary Row */}
            <section
              aria-label="Inventory summary"
              className="grid grid-cols-2 lg:grid-cols-4 gap-4"
            >
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500">Total Deals</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {stats.total}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500">
                  Published Live
                  {stats.drafts > 0 && (
                    <span className="text-slate-400 font-normal ml-1.5">
                      · {stats.drafts} draft
                    </span>
                  )}
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                  {stats.published}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500">
                  Ending &lt;24h
                  {stats.expired > 0 && (
                    <span className="text-slate-400 font-normal ml-1.5">
                      · {stats.expired} expired
                    </span>
                  )}
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
                  {stats.expiringSoon}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500">Avg. Discount</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-brand mt-1">
                  {stats.avgDiscount}%
                </p>
              </div>
            </section>

            {/* Quick Utility Actions Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-600">
                Storefront status:{' '}
                <strong
                  className={
                    settings.storefrontLive ? 'text-emerald-700' : 'text-amber-700'
                  }
                >
                  {settings.storefrontLive ? 'Live' : 'Paused'}
                </strong>
                <span className="mx-2 text-slate-300">/</span>
                Signed in as{' '}
                <span className="font-medium text-slate-800">{user.email}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={copyStorefrontLink}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Link
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  disabled={deals.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export JSON
                </button>
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer transition-colors whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" />
                  Import JSON
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={requestLoadSamples}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 text-brand" />
                  Load Samples
                </button>
              </div>
            </div>

            {/* 2-Column Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT: Add / Edit Deal Form */}
              <section
                ref={formRef}
                className="lg:col-span-5 xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden lg:sticky lg:top-20"
              >
                <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                  <h2 className="text-sm font-bold text-slate-900 inline-flex items-center gap-2">
                    {editingId ? (
                      <>
                        <Pencil className="w-4 h-4 text-blue-600" />
                        Edit Deal
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 text-brand" />
                        Add New Deal
                      </>
                    )}
                  </h2>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                <form onSubmit={handleSubmit} className="p-5 space-y-4">
                  {formError && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                      {formError}
                    </div>
                  )}

                  {/* Title */}
                  <div>
                    <label
                      htmlFor="deal-title"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Product title <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="deal-title"
                      type="text"
                      required
                      maxLength={DEAL_CONSTRAINTS.TITLE_MAX}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Sony WH-CH520 Wireless Headphones"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:border-brand outline-none text-sm transition-colors"
                    />
                  </div>

                  {/* Image URL + Preview */}
                  <div>
                    <label
                      htmlFor="deal-image-url"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Image URL <span className="text-slate-400 font-normal">(optional)</span>
                    </label>
                    <div className="flex items-start gap-3">
                      <div className="w-16 h-12 rounded-lg overflow-hidden border border-slate-200 shrink-0">
                        <DealVisual
                          imageUrl={imageUrl}
                          title={title || 'Preview'}
                          category={category}
                          store={store}
                          aspectClass="w-full h-full"
                          compact
                        />
                      </div>
                      <input
                        id="deal-image-url"
                        type="url"
                        maxLength={DEAL_CONSTRAINTS.URL_MAX}
                        value={imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                        placeholder="https://example.com/image.jpg"
                        className="flex-1 min-w-0 px-3 py-2.5 rounded-lg border border-slate-200 focus:border-brand outline-none text-xs transition-colors"
                      />
                    </div>
                  </div>

                  {/* Affiliate / Product Link */}
                  <div>
                    <label
                      htmlFor="deal-link"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Product / affiliate link <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="deal-link"
                      type="url"
                      required
                      maxLength={DEAL_CONSTRAINTS.URL_MAX}
                      value={link}
                      onChange={(e) => setLink(e.target.value)}
                      placeholder="https://www.amazon.in/dp/..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:border-brand outline-none text-sm transition-colors"
                    />
                  </div>

                  {/* Store & Category */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="deal-store"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Store
                      </label>
                      <select
                        id="deal-store"
                        value={store}
                        onChange={(e) => setStore(e.target.value as StoreName)}
                        className="w-full px-3 py-2.5 bg-white rounded-lg border border-slate-200 focus:border-brand outline-none text-sm transition-colors"
                      >
                        {STORES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="deal-category"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Category
                      </label>
                      <select
                        id="deal-category"
                        value={category}
                        onChange={(e) =>
                          setCategory(e.target.value as CategoryName)
                        }
                        className="w-full px-3 py-2.5 bg-white rounded-lg border border-slate-200 focus:border-brand outline-none text-sm transition-colors"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Pricing & Auto % OFF */}
                  <div className="grid grid-cols-3 gap-2.5 items-end">
                    <div>
                      <label
                        htmlFor="deal-original-price"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        MRP (₹)
                      </label>
                      <input
                        id="deal-original-price"
                        type="number"
                        required
                        min={1}
                        step="any"
                        value={originalPriceStr}
                        onChange={(e) => setOriginalPriceStr(e.target.value)}
                        placeholder="5990"
                        className="w-full px-3 py-2.5 rounded-lg border border-slate-200 focus:border-brand outline-none text-sm font-mono tabular-nums transition-colors"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="deal-price"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Deal (₹)
                      </label>
                      <input
                        id="deal-price"
                        type="number"
                        required
                        min={0}
                        step="any"
                        value={dealPriceStr}
                        onChange={(e) => setDealPriceStr(e.target.value)}
                        placeholder="3990"
                        className="w-full px-3 py-2.5 rounded-lg border border-slate-200 focus:border-brand outline-none text-sm font-mono tabular-nums transition-colors"
                      />
                    </div>
                    <div className="py-2.5 px-2 rounded-lg bg-brand-tint border border-orange-200 text-center font-mono tabular-nums text-xs font-bold text-brand">
                      {previewDiscount}% off
                    </div>
                  </div>

                  {/* Coupon Code */}
                  <div>
                    <label
                      htmlFor="deal-coupon"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Coupon code / bank offer{' '}
                      <span className="text-slate-400 font-normal">(optional)</span>
                    </label>
                    <input
                      id="deal-coupon"
                      type="text"
                      maxLength={DEAL_CONSTRAINTS.COUPON_MAX}
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      placeholder="HDFC10 or FLAT100"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:border-brand outline-none text-sm font-mono transition-colors"
                    />
                  </div>

                  {/* Flash Sale / Coupon Expiry */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="deal-expiry"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Expiry countdown{' '}
                        <span className="text-slate-400 font-normal">(optional)</span>
                      </label>
                      {expiresAtStr && (
                        <button
                          type="button"
                          onClick={() => setExpiresAtStr('')}
                          className="text-[11px] font-semibold text-slate-500 hover:text-slate-900"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <input
                      id="deal-expiry"
                      type="datetime-local"
                      value={expiresAtStr}
                      onChange={(e) => setExpiresAtStr(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:border-brand outline-none text-xs font-mono tabular-nums transition-colors"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { label: '+2h', hours: 2 },
                        { label: '+6h', hours: 6 },
                        { label: '+24h', hours: 24 },
                        { label: '+3d', hours: 72 },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => applyExpiryPreset(preset.hours)}
                          className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-mono font-semibold text-slate-700 transition-colors"
                        >
                          {preset.label}
                        </button>
                      ))}
                      {parsedFormExpiry && (
                        <span className="ml-auto">
                          <CountdownTimer
                            expiresAt={parsedFormExpiry}
                            nowMs={nowMs}
                            compact
                          />
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Visibility & Featured Controls */}
                  <div className="pt-2 border-t border-slate-100 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700">
                        Visibility
                      </span>
                      <div className="inline-flex p-1 bg-slate-100 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setStatus('published')}
                          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                            status === 'published'
                              ? 'bg-white text-emerald-700 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Published
                        </button>
                        <button
                          type="button"
                          onClick={() => setStatus('draft')}
                          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                            status === 'draft'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Draft
                        </button>
                      </div>
                    </div>

                    <label className="flex items-center justify-between gap-3 cursor-pointer">
                      <span className="text-xs font-semibold text-slate-700">
                        Feature in storefront hero spotlight
                      </span>
                      <input
                        type="checkbox"
                        checked={featured}
                        onChange={(e) => setFeatured(e.target.checked)}
                        className="w-4 h-4 accent-brand rounded cursor-pointer"
                      />
                    </label>
                  </div>

                  {/* Submit / Reset */}
                  <div className="flex items-center gap-2.5 pt-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 py-2.5 px-4 rounded-lg bg-brand hover:bg-brand-hover text-white text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap"
                    >
                      {submitting
                        ? 'Saving...'
                        : editingId
                          ? 'Update Deal'
                          : status === 'published'
                            ? 'Publish Deal'
                            : 'Save Draft'}
                    </button>
                    <button
                      type="button"
                      onClick={resetForm}
                      className="px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                      Clear
                    </button>
                  </div>
                </form>
              </section>

              {/* RIGHT: Manage Deals List */}
              <section className="lg:col-span-7 xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        Manage Deals
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        Showing {filteredDeals.length} of {deals.length}
                      </p>
                    </div>
                    {hasFilters && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setFilterStore('All');
                          setFilterCategory('All');
                          setFilterStatus('All');
                        }}
                        className="text-xs font-semibold text-brand hover:text-brand-hover underline underline-offset-2 whitespace-nowrap"
                      >
                        Reset filters
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-5 relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search deals or codes..."
                        className="w-full pl-8 pr-8 py-2 bg-white rounded-lg border border-slate-200 focus:border-brand outline-none text-xs transition-colors"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear search"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <select
                      value={filterStore}
                      onChange={(e) => setFilterStore(e.target.value)}
                      className="sm:col-span-3 px-2.5 py-2 bg-white rounded-lg border border-slate-200 focus:border-brand outline-none text-xs font-medium text-slate-700"
                    >
                      <option value="All">All Stores</option>
                      {STORES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <select
                      value={filterCategory}
                      onChange={(e) => setFilterCategory(e.target.value)}
                      className="sm:col-span-2 px-2.5 py-2 bg-white rounded-lg border border-slate-200 focus:border-brand outline-none text-xs font-medium text-slate-700"
                    >
                      <option value="All">All Cats</option>
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      value={filterStatus}
                      onChange={(e) =>
                        setFilterStatus(e.target.value as StatusFilter)
                      }
                      className="sm:col-span-2 px-2.5 py-2 bg-white rounded-lg border border-slate-200 focus:border-brand outline-none text-xs font-medium text-slate-700"
                    >
                      <option value="All">All Status</option>
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                      <option value="expiring_soon">Expiring &lt;24h</option>
                      <option value="expired">Expired</option>
                    </select>
                  </div>
                </div>

                {dealsLoading ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Loading deals from Firestore...
                  </div>
                ) : filteredDeals.length === 0 ? (
                  <div className="p-12 text-center">
                    <h3 className="text-sm font-bold text-slate-800">
                      {deals.length === 0
                        ? 'No deals yet'
                        : 'No matching deals'}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                      {deals.length === 0
                        ? 'Add your first deal using the form, or load the 6 starter Indian deals.'
                        : 'Adjust your search or filter selections.'}
                    </p>
                    {deals.length === 0 && (
                      <button
                        type="button"
                        onClick={requestLoadSamples}
                        className="mt-4 px-4 py-2 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-semibold transition-colors"
                      >
                        Load 6 sample deals
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                            <th className="py-3 px-4">Product</th>
                            <th className="py-3 px-3 text-right">Price</th>
                            <th className="py-3 px-3">Countdown</th>
                            <th className="py-3 px-3">Visibility</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {filteredDeals.map((deal) => {
                            const discount = getDiscountPercent(
                              deal.originalPrice,
                              deal.dealPrice,
                            );
                            const isBusy = busyId === deal.id;
                            return (
                              <tr
                                key={deal.id}
                                className="hover:bg-slate-50/80 transition-colors"
                              >
                                <td className="py-3.5 px-4 max-w-[320px]">
                                  <div className="flex items-start gap-3">
                                    <div className="w-14 h-11 rounded-lg overflow-hidden border border-slate-200 shrink-0">
                                      <DealVisual
                                        imageUrl={deal.imageUrl}
                                        title={deal.title}
                                        category={deal.category}
                                        store={deal.store}
                                        aspectClass="w-full h-full"
                                        compact
                                      />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="font-semibold text-slate-900 text-xs leading-snug line-clamp-2">
                                        {deal.title}
                                      </p>
                                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-1">
                                        <span
                                          className={`font-semibold ${STORE_TEXT_COLORS[deal.store]}`}
                                        >
                                          {deal.store}
                                        </span>
                                        <span aria-hidden="true">·</span>
                                        <span>{deal.category}</span>
                                        {deal.couponCode && (
                                          <>
                                            <span aria-hidden="true">·</span>
                                            <span className="font-mono text-slate-700">
                                              {deal.couponCode}
                                            </span>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono tabular-nums">
                                  <div className="text-xs font-bold text-slate-900">
                                    {formatINR(deal.dealPrice)}
                                  </div>
                                  <div className="text-[11px] text-slate-400">
                                    <span className="line-through mr-1">
                                      {formatINR(deal.originalPrice)}
                                    </span>
                                    {discount > 0 && (
                                      <span className="text-brand font-semibold">
                                        -{discount}%
                                      </span>
                                    )}
                                  </div>
                                </td>

                                <td className="py-3.5 px-3 whitespace-nowrap">
                                  <CountdownTimer
                                    expiresAt={deal.expiresAt}
                                    nowMs={nowMs}
                                    compact
                                    showWhenEmpty
                                  />
                                </td>

                                <td className="py-3.5 px-3 whitespace-nowrap">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleTogglePublish(deal)}
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-50 whitespace-nowrap ${
                                      deal.status === 'published'
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                        : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                                    }`}
                                  >
                                    {deal.status === 'published' ? (
                                      <>
                                        <Eye className="w-3 h-3" />
                                        Published
                                      </>
                                    ) : (
                                      <>
                                        <EyeOff className="w-3 h-3" />
                                        Draft
                                      </>
                                    )}
                                  </button>
                                </td>

                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleToggleFeatured(deal)}
                                      aria-label={
                                        deal.featured
                                          ? 'Remove from featured'
                                          : 'Mark as featured'
                                      }
                                      title={
                                        deal.featured
                                          ? 'Featured in storefront hero'
                                          : 'Set as featured'
                                      }
                                      className={`p-2 rounded-lg transition-colors ${
                                        deal.featured
                                          ? 'text-amber-500 bg-amber-50 hover:bg-amber-100'
                                          : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                                      }`}
                                    >
                                      <Star
                                        className="w-3.5 h-3.5"
                                        fill={deal.featured ? 'currentColor' : 'none'}
                                      />
                                    </button>
                                    <a
                                      href={deal.link}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      aria-label="Open merchant link"
                                      className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                    >
                                      <ArrowUpRight className="w-3.5 h-3.5" />
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() => startEdit(deal)}
                                      aria-label="Edit deal"
                                      className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => requestDelete(deal)}
                                      aria-label="Delete deal"
                                      className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Cards */}
                    <div className="md:hidden divide-y divide-slate-100">
                      {filteredDeals.map((deal) => {
                        const discount = getDiscountPercent(
                          deal.originalPrice,
                          deal.dealPrice,
                        );
                        return (
                          <div key={deal.id} className="p-4 space-y-3">
                            <div className="flex gap-3">
                              <div className="w-16 h-12 rounded-lg overflow-hidden border border-slate-200 shrink-0">
                                <DealVisual
                                  imageUrl={deal.imageUrl}
                                  title={deal.title}
                                  category={deal.category}
                                  store={deal.store}
                                  aspectClass="w-full h-full"
                                  compact
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-slate-900 line-clamp-2 leading-snug">
                                  {deal.title}
                                </p>
                                <p className="text-[11px] text-slate-500 mt-1">
                                  {deal.store} · {deal.category}
                                </p>
                                {deal.expiresAt && (
                                  <div className="mt-1.5">
                                    <CountdownTimer
                                      expiresAt={deal.expiresAt}
                                      nowMs={nowMs}
                                      compact
                                    />
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <div className="font-mono tabular-nums text-xs">
                                <span className="font-bold text-slate-900 text-sm">
                                  {formatINR(deal.dealPrice)}
                                </span>
                                <span className="text-slate-400 line-through ml-1.5">
                                  {formatINR(deal.originalPrice)}
                                </span>
                                {discount > 0 && (
                                  <span className="text-brand font-semibold ml-1.5">
                                    -{discount}%
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                disabled={busyId === deal.id}
                                onClick={() => handleTogglePublish(deal)}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                                  deal.status === 'published'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                              >
                                {deal.status === 'published'
                                  ? 'Published'
                                  : 'Draft'}
                              </button>
                            </div>

                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleToggleFeatured(deal)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                                  deal.featured
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : 'bg-white text-slate-600 border-slate-200'
                                }`}
                              >
                                {deal.featured ? 'Featured' : 'Feature'}
                              </button>
                              <button
                                type="button"
                                onClick={() => startEdit(deal)}
                                className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => requestDelete(deal)}
                                className="px-3 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-semibold"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </section>
            </div>
          </>
        )}
      </main>

      <ConfirmDialog
        open={confirmState !== null}
        title={confirmState?.title ?? ''}
        message={confirmState?.message ?? ''}
        confirmLabel={confirmState?.confirmLabel ?? 'Confirm'}
        danger={confirmState?.danger ?? true}
        loading={confirmLoading}
        onConfirm={runConfirmedAction}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
