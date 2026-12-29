import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Megaphone, Save } from 'lucide-react';
import { saveStorefrontSettings } from '../lib/dealsService';
import {
  SETTINGS_CONSTRAINTS,
  validateStorefrontSettings,
  type StorefrontSettings,
} from '../lib/types';
import type { ToastTone } from './Toast';

interface StorefrontControlsPanelProps {
  settings: StorefrontSettings;
  adminUid: string;
  onToast: (text: string, tone?: ToastTone) => void;
  onOpenStorefront: () => void;
}

export function StorefrontControlsPanel({
  settings,
  adminUid,
  onToast,
  onOpenStorefront,
}: StorefrontControlsPanelProps) {
  const [headline, setHeadline] = useState(settings.headline);
  const [subtitle, setSubtitle] = useState(settings.subtitle);
  const [bannerText, setBannerText] = useState(settings.bannerText);
  const [bannerEnabled, setBannerEnabled] = useState(settings.bannerEnabled);
  const [storefrontLive, setStorefrontLive] = useState(settings.storefrontLive);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setHeadline(settings.headline);
    setSubtitle(settings.subtitle);
    setBannerText(settings.bannerText);
    setBannerEnabled(settings.bannerEnabled);
    setStorefrontLive(settings.storefrontLive);
  }, [settings]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const input = {
      headline,
      subtitle,
      bannerText,
      bannerEnabled,
      storefrontLive,
    };
    const validationError = validateStorefrontSettings(input);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    try {
      await saveStorefrontSettings(input, adminUid);
      onToast('Storefront settings published live!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save settings.';
      setError(msg);
      onToast('Could not save storefront settings.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSave}
        className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70">
          <h2 className="text-base font-bold text-slate-900">
            Storefront Controls
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Changes save directly to Firestore and update the published customer app in real time.
          </p>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {/* Storefront Live Toggle */}
          <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Customer storefront visibility
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {storefrontLive
                  ? 'Published deals are visible to everyone visiting DealHob.'
                  : 'Public visitors see a brief pause message while you update deals.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStorefrontLive((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                storefrontLive
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
              }`}
            >
              {storefrontLive ? (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  Live
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  Paused
                </>
              )}
            </button>
          </div>

          {/* Hero Headline */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="settings-headline"
                className="text-xs font-semibold text-slate-700"
              >
                Hero headline
              </label>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {headline.length}/{SETTINGS_CONSTRAINTS.HEADLINE_MAX}
              </span>
            </div>
            <input
              id="settings-headline"
              type="text"
              required
              maxLength={SETTINGS_CONSTRAINTS.HEADLINE_MAX}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:border-brand outline-none text-sm transition-colors"
            />
          </div>

          {/* Hero Subtitle */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="settings-subtitle"
                className="text-xs font-semibold text-slate-700"
              >
                Hero subtitle
              </label>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {subtitle.length}/{SETTINGS_CONSTRAINTS.SUBTITLE_MAX}
              </span>
            </div>
            <textarea
              id="settings-subtitle"
              rows={3}
              maxLength={SETTINGS_CONSTRAINTS.SUBTITLE_MAX}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:border-brand outline-none text-sm transition-colors resize-none"
            />
          </div>

          {/* Promotional Banner */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-brand" />
                <span className="text-sm font-semibold text-slate-900">
                  Top announcement bar
                </span>
              </div>
              <button
                type="button"
                onClick={() => setBannerEnabled((v) => !v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  bannerEnabled
                    ? 'bg-brand text-white border-brand'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {bannerEnabled ? 'Shown' : 'Hidden'}
              </button>
            </div>
            <div>
              <input
                type="text"
                maxLength={SETTINGS_CONSTRAINTS.BANNER_MAX}
                value={bannerText}
                onChange={(e) => setBannerText(e.target.value)}
                placeholder="e.g. Festive Week: extra 10% instant discount on HDFC cards."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:border-brand outline-none text-sm transition-colors"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-brand hover:bg-brand-hover text-white text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Publishing...' : 'Publish Changes'}
            </button>
            <button
              type="button"
              onClick={onOpenStorefront}
              className="px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Preview Storefront
            </button>
          </div>
        </div>
      </form>

      {/* Live Preview Card */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
          <h3 className="text-xs font-semibold text-slate-600">
            Live Customer Header Preview
          </h3>
        </div>
        <div className="bg-slate-50 min-h-[240px] flex flex-col">
          {bannerEnabled && bannerText.trim() && (
            <div className="bg-brand text-white text-[11px] font-medium px-4 py-2 truncate">
              {bannerText}
            </div>
          )}
          <div className="p-6 flex-1 flex flex-col justify-center">
            {!storefrontLive && (
              <p className="text-[11px] font-semibold text-amber-800 mb-3">
                Paused for public visitors
              </p>
            )}
            <h4 className="text-2xl font-extrabold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
              {headline || 'Verified daily deals across India.'}
            </h4>
            <p className="text-sm text-slate-600 mt-2.5 leading-relaxed">
              {subtitle || 'Add a short subtitle describing your offers.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
