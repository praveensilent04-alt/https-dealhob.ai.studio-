import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Copy,
  Search,
  ShoppingBag,
  Ticket,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  formatINR,
  getDiscountPercent,
  STORE_TEXT_COLORS,
  STORES,
  type Deal,
  type StorefrontSettings,
} from '../lib/types';
import { BrandLogo } from './BrandLogo';
import {
  CountdownTimer,
  getCountdownSummary,
  useNow,
} from './CountdownTimer';
import { DealVisual } from './DealVisual';
import type { ToastTone } from './Toast';

interface CustomerStorefrontProps {
  deals: Deal[];
  settings: StorefrontSettings;
  loading: boolean;
  onToast: (text: string, tone?: ToastTone) => void;
}

type SortOption = 'featured' | 'ending_soon' | 'discount' | 'price_asc' | 'price_desc';

export function CustomerStorefront({
  deals,
  settings,
  loading,
  onToast,
}: CustomerStorefrontProps) {
  const nowMs = useNow(1000);
  const [activeCategory, setActiveCategory] = useState<string>('All Deals');
  const [activeStore, setActiveStore] = useState<string>('All Stores');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const featuredDeal = useMemo(
    () =>
      deals.find((d) => d.featured && (!d.expiresAt || d.expiresAt.getTime() > nowMs)) ??
      deals.find((d) => d.featured) ??
      null,
    [deals, nowMs],
  );

  const endingSoonCount = useMemo(
    () =>
      deals.filter((d) => {
        if (!d.expiresAt) return false;
        const diff = d.expiresAt.getTime() - nowMs;
        return diff > 0 && diff <= 24 * 60 * 60 * 1000;
      }).length,
    [deals, nowMs],
  );

  const hasActiveFilters =
    activeCategory !== 'All Deals' ||
    activeStore !== 'All Stores' ||
    searchQuery.trim().length > 0 ||
    sortBy !== 'featured';

  const filteredDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = deals.filter((item) => {
      const matchCat =
        activeCategory === 'All Deals' || item.category === activeCategory;
      const matchStore =
        activeStore === 'All Stores' || item.store === activeStore;
      const matchQ =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.store.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.couponCode.toLowerCase().includes(q);
      return matchCat && matchStore && matchQ;
    });

    if (sortBy === 'ending_soon') {
      return [...list].sort((a, b) => {
        const remA = a.expiresAt ? a.expiresAt.getTime() - nowMs : Number.POSITIVE_INFINITY;
        const remB = b.expiresAt ? b.expiresAt.getTime() - nowMs : Number.POSITIVE_INFINITY;
        const expA = remA <= 0;
        const expB = remB <= 0;
        if (expA !== expB) return expA ? 1 : -1;
        if (remA !== remB) return remA - remB;
        return 0;
      });
    }
    if (sortBy === 'discount') {
      return [...list].sort(
        (a, b) =>
          getDiscountPercent(b.originalPrice, b.dealPrice) -
          getDiscountPercent(a.originalPrice, a.dealPrice),
      );
    }
    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.dealPrice - b.dealPrice);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.dealPrice - a.dealPrice);
    }
    return [...list].sort((a, b) => {
      const expA = Boolean(a.expiresAt && a.expiresAt.getTime() <= nowMs);
      const expB = Boolean(b.expiresAt && b.expiresAt.getTime() <= nowMs);
      if (expA !== expB) return expA ? 1 : -1;
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      const tA = a.createdAt ? a.createdAt.getTime() : 0;
      const tB = b.createdAt ? b.createdAt.getTime() : 0;
      return tB - tA;
    });
  }, [deals, activeCategory, activeStore, searchQuery, sortBy, nowMs]);

  function resetAllFilters() {
    setActiveCategory('All Deals');
    setActiveStore('All Stores');
    setSearchQuery('');
    setSortBy('featured');
  }

  function copyCoupon(code: string) {
    const done = () => onToast(`Copied code ${code}`);
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard
        .writeText(code)
        .then(done)
        .catch(() => fallbackCopy(code, done));
    } else {
      fallbackCopy(code, done);
    }
  }

  function fallbackCopy(text: string, onSuccess: () => void) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      onSuccess();
    } catch {
      onToast(`Coupon code: ${text}`, 'info');
    }
    document.body.removeChild(textarea);
  }

  // Maintenance gate when storefront is paused
  if (!loading && !settings.storefrontLive) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-6 py-4">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-8">
            <span className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              <BrandLogo size="sm" />
              DealHob
            </span>
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-brand-tint text-brand flex items-center justify-center mx-auto mb-4">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              Refreshing today&apos;s deals
            </h1>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              DealHob is temporarily paused while our team updates live offers and
              coupon codes. Please check back shortly.
            </p>
          </div>
        </main>
        <footer className="bg-white border-t border-slate-200 py-5 px-6">
          <div className="max-w-6xl mx-auto flex items-center justify-between text-xs text-slate-500">
            <span>© 2026 DealHob</span>
            <span>Prices and availability are subject to change.</span>
          </div>
        </footer>
      </div>
    );
  }

  const showBanner =
    settings.bannerEnabled &&
    settings.bannerText.trim().length > 0 &&
    !bannerDismissed;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">

      {/* Optional slim promotional banner controlled from Admin */}
      {showBanner && (
        <div className="bg-brand text-white text-xs font-medium px-4 h-10 flex items-center">
          <div className="max-w-7xl w-full mx-auto flex items-center justify-between gap-3">
            <p className="truncate">{settings.bannerText}</p>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss announcement"
              className="p-1 hover:bg-white/15 rounded transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Clean Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Wordmark */}
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex items-center gap-2 text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-md"
          >
            <BrandLogo size="sm" />
            <span>
              Deal<span className="text-brand">Hob</span>
            </span>
          </button>

          {/* Zone 2: Live Search */}
          <div className="flex-1 max-w-xl relative hidden sm:block">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products, stores, or coupon codes..."
              className="w-full h-10 pl-10 pr-9 bg-slate-100 focus:bg-white border border-transparent focus:border-brand rounded-lg text-sm outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Zone 3: Primary action */}
          <div className="flex items-center shrink-0">
            <a
              href="#deals-catalog"
              className="px-4 py-2 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              Browse Deals
            </a>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="sm:hidden px-4 pb-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products, stores, or coupons..."
              className="w-full h-10 pl-9 pr-9 bg-slate-100 focus:bg-white border border-transparent focus:border-brand rounded-lg text-sm outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
        {/* Hero Section (Controlled from Storefront Settings) */}
        <section
          aria-label="Featured offers"
          className={`grid gap-8 ${featuredDeal && !hasActiveFilters ? 'lg:grid-cols-12 items-stretch' : ''}`}
        >
          <div
            className={`${featuredDeal && !hasActiveFilters ? 'lg:col-span-6' : 'max-w-2xl'} flex flex-col justify-center`}
          >
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
              {settings.headline}
            </h1>
            {settings.subtitle && (
              <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                {settings.subtitle}
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-6 text-sm text-slate-600 tabular-nums">
              <div>
                <span className="font-mono font-bold text-slate-900">
                  {deals.length}
                </span>{' '}
                live offers
              </div>
              <span aria-hidden="true" className="text-slate-300">
                /
              </span>
              <div>
                <span className="font-mono font-bold text-slate-900">
                  {new Set(deals.map((d) => d.store)).size}
                </span>{' '}
                partner stores
              </div>
              <span aria-hidden="true" className="text-slate-300">
                /
              </span>
              <div>
                {endingSoonCount > 0 ? (
                  <>
                    <span className="font-mono font-bold text-brand">
                      {endingSoonCount}
                    </span>{' '}
                    ending soon
                  </>
                ) : (
                  'Updated live'
                )}
              </div>
            </div>
          </div>

          {featuredDeal && !hasActiveFilters && (
            <article className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden grid sm:grid-cols-12 items-stretch group">
              <div className="sm:col-span-5">
                <DealVisual
                  imageUrl={featuredDeal.imageUrl}
                  title={featuredDeal.title}
                  category={featuredDeal.category}
                  store={featuredDeal.store}
                  discountPercent={getDiscountPercent(
                    featuredDeal.originalPrice,
                    featuredDeal.dealPrice,
                  )}
                  aspectClass="aspect-[4/3] sm:aspect-auto sm:h-full"
                />
              </div>
              <div className="sm:col-span-7 p-6 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                    <span className="font-semibold text-brand">Featured pick</span>
                    <span aria-hidden="true">·</span>
                    <span className={STORE_TEXT_COLORS[featuredDeal.store]}>
                      {featuredDeal.store}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{featuredDeal.category}</span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 leading-snug line-clamp-2">
                    {featuredDeal.title}
                  </h2>
                </div>

                <div className="space-y-3">
                  {featuredDeal.expiresAt && (
                    <CountdownTimer
                      expiresAt={featuredDeal.expiresAt}
                      nowMs={nowMs}
                      className="text-xs"
                    />
                  )}
                  <div className="flex items-baseline gap-2.5 tabular-nums font-mono">
                    <span className="text-2xl font-bold text-slate-900">
                      {formatINR(featuredDeal.dealPrice)}
                    </span>
                    {featuredDeal.originalPrice > featuredDeal.dealPrice && (
                      <span className="text-sm text-slate-400 line-through">
                        {formatINR(featuredDeal.originalPrice)}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <a
                      href={featuredDeal.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg bg-brand hover:bg-brand-hover text-white text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                      {getCountdownSummary(featuredDeal.expiresAt, nowMs).state === 'expired'
                        ? 'Check Price'
                        : 'Grab Deal'}
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                    {featuredDeal.couponCode && (
                      <button
                        type="button"
                        onClick={() => copyCoupon(featuredDeal.couponCode)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-dashed border-orange-300 bg-brand-tint hover:bg-orange-100/70 text-slate-900 font-mono text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <Ticket className="w-3.5 h-3.5 text-brand" />
                        {featuredDeal.couponCode}
                        <Copy className="w-3 h-3 text-slate-500 ml-0.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </article>
          )}
        </section>

        {/* Catalog Controls + Grid */}
        <section id="deals-catalog" aria-label="All published deals" className="space-y-6">
          {/* Category Segmented Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-200 pb-3">
            {['All Deals', ...CATEGORIES].map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Store Filter Row + Count & Sort */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {['All Stores', ...STORES].map((store) => {
                const active = activeStore === store;
                return (
                  <button
                    key={store}
                    type="button"
                    onClick={() => setActiveStore(store)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                      active
                        ? 'bg-brand text-white border-brand'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {store}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 shrink-0">
              <div className="flex items-center gap-3 text-sm">
                <span className="text-slate-600 tabular-nums">
                  Showing{' '}
                  <strong className="font-semibold text-slate-900">
                    {filteredDeals.length}
                  </strong>{' '}
                  {filteredDeals.length === 1 ? 'deal' : 'deals'}
                </span>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="text-xs font-semibold text-brand hover:text-brand-hover underline underline-offset-2 whitespace-nowrap"
                  >
                    Clear filters
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="storefront-sort"
                  className="text-xs font-medium text-slate-500 whitespace-nowrap"
                >
                  Sort by
                </label>
                <select
                  id="storefront-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="bg-white border border-slate-200 hover:border-slate-300 focus:border-brand rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 outline-none cursor-pointer transition-colors"
                >
                  <option value="featured">Featured</option>
                  <option value="ending_soon">Ending soon</option>
                  <option value="discount">Highest discount</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>
            </div>
          </div>

          {/* Loading Skeleton */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-slate-100" />
                  <div className="p-4 space-y-3">
                    <div className="h-3 w-24 bg-slate-100 rounded" />
                    <div className="h-4 w-full bg-slate-100 rounded" />
                    <div className="h-4 w-2/3 bg-slate-100 rounded" />
                    <div className="h-9 w-full bg-slate-100 rounded-lg mt-4" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredDeals.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-xl py-16 px-6 text-center">
              <div className="w-12 h-12 rounded-full bg-brand-tint text-brand flex items-center justify-center mx-auto mb-3.5">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                {deals.length === 0
                  ? 'No published deals yet'
                  : 'No matching deals found'}
              </h3>
              <p className="text-sm text-slate-600 mt-1 max-w-sm mx-auto">
                {deals.length === 0
                  ? 'Fresh daily deals and coupons will appear here shortly.'
                  : 'Try a different product, store, or coupon code — or clear filters to view all active offers.'}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="mt-5 px-5 py-2.5 rounded-lg bg-brand hover:bg-brand-hover text-white text-sm font-semibold transition-colors"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredDeals.map((deal) => {
                const discount = getDiscountPercent(
                  deal.originalPrice,
                  deal.dealPrice,
                );
                const countdown = getCountdownSummary(deal.expiresAt, nowMs);
                const isExpired = countdown.state === 'expired';

                return (
                  <article
                    key={deal.id}
                    className={`bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col group transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md animate-settle-in ${
                      isExpired ? 'opacity-75' : ''
                    }`}
                  >
                    <DealVisual
                      imageUrl={deal.imageUrl}
                      title={deal.title}
                      category={deal.category}
                      store={deal.store}
                      discountPercent={isExpired ? 0 : discount}
                      aspectClass="aspect-[4/3]"
                    />

                    <div className="p-4 flex-1 flex flex-col">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5 min-w-0">
                        <span
                          className={`font-semibold shrink-0 ${STORE_TEXT_COLORS[deal.store]}`}
                        >
                          {deal.store}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{deal.category}</span>
                      </div>

                      <h3
                        className="text-[15px] font-semibold text-slate-900 line-clamp-2 leading-snug mb-3"
                        title={deal.title}
                      >
                        {deal.title}
                      </h3>

                      <div className="flex items-baseline gap-2 mb-2 mt-auto font-mono tabular-nums">
                        <span className="text-lg font-bold text-slate-900">
                          {formatINR(deal.dealPrice)}
                        </span>
                        {deal.originalPrice > deal.dealPrice && (
                          <span className="text-xs text-slate-400 line-through">
                            {formatINR(deal.originalPrice)}
                          </span>
                        )}
                      </div>

                      {deal.expiresAt ? (
                        <div className="mb-3 min-h-[18px] flex items-center">
                          <CountdownTimer expiresAt={deal.expiresAt} nowMs={nowMs} />
                        </div>
                      ) : (
                        <div className="mb-3" />
                      )}

                      {deal.couponCode ? (
                        <button
                          type="button"
                          onClick={() => copyCoupon(deal.couponCode)}
                          className={`w-full flex items-center justify-between gap-2 border border-dashed rounded-lg px-3 py-2 mb-3 text-left transition-colors ${
                            isExpired
                              ? 'bg-slate-50 border-slate-300 text-slate-500'
                              : 'bg-brand-tint hover:bg-orange-100/80 border-orange-300'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0 font-mono text-xs font-semibold truncate">
                            <Ticket
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isExpired ? 'text-slate-400' : 'text-brand'
                              }`}
                            />
                            <span className="truncate">{deal.couponCode}</span>
                          </span>
                          <span
                            className={`text-[11px] font-semibold shrink-0 ${
                              isExpired ? 'text-slate-500' : 'text-brand'
                            }`}
                          >
                            Copy
                          </span>
                        </button>
                      ) : (
                        <div className="mb-3" />
                      )}

                      <a
                        href={deal.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`w-full inline-flex items-center justify-center gap-1.5 font-semibold text-sm py-2.5 px-4 rounded-lg transition-colors whitespace-nowrap ${
                          isExpired
                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            : 'bg-brand hover:bg-brand-hover text-white'
                        }`}
                      >
                        {isExpired ? 'Check Price' : 'Grab Deal'}
                        <ArrowUpRight className="w-4 h-4" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Clean Customer Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left text-xs text-slate-500">
          <p className="font-semibold text-slate-700">© 2026 DealHob</p>
          <p>
            Prices and availability are subject to change. We may earn a commission on qualifying purchases.
          </p>
        </div>
      </footer>
    </div>
  );
}
