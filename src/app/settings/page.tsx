'use client';

import React, { useEffect, useState } from 'react';
import { Save, Store, Smartphone, Loader2, Languages } from 'lucide-react';
import { useToast } from '@/components/ToastProvider';
import { InstallAppButton } from '@/components/InstallAppButton';
import { useLanguage } from '@/context/LanguageContext';

export default function SettingsPage() {
  const { success, error } = useToast();
  const { lang, setLang, t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [shopName, setShopName] = useState('H.S. Vegetable');
  const [shopSubtitle, setShopSubtitle] = useState('');
  const [address, setAddress] = useState('');
  const [mobiles, setMobiles] = useState('');
  const [billPrefix, setBillPrefix] = useState('');
  const [nextBillNumber, setNextBillNumber] = useState('1001');
  const [defaultLanguage, setDefaultLanguage] = useState<'en' | 'gu'>('en');
  const [defaultPaperSize, setDefaultPaperSize] = useState<'A4' | 'A5'>('A5');
  const [showLogoOnBill, setShowLogoOnBill] = useState(false);
  const [previewBillNo, setPreviewBillNo] = useState('1001');

  useEffect(() => {
    fetch('/api/settings', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.settings) {
          setShopName(data.settings.shopName);
          setShopSubtitle(data.settings.shopSubtitle || '');
          setAddress(data.settings.address || '');
          setMobiles(data.settings.mobiles || '');
          setBillPrefix(data.settings.billPrefix || '');
          setNextBillNumber(String(data.settings.nextBillNumber || 1001));
          setDefaultLanguage(data.settings.defaultLanguage || 'en');
          setDefaultPaperSize(data.settings.defaultPaperSize || 'A5');
          setShowLogoOnBill(Boolean(data.settings.showLogoOnBill));
        }
        if (data?.previewNextBillNumber) {
          setPreviewBillNo(data.previewNextBillNumber);
        }
      })
      .catch(() => error(t('networkError')))
      .finally(() => setLoading(false));
  }, [error, t]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shopName: shopName.trim(),
          shopSubtitle: shopSubtitle.trim(),
          address: address.trim(),
          mobiles: mobiles.trim(),
          billPrefix: billPrefix.trim(),
          nextBillNumber: parseInt(nextBillNumber || '1001', 10) || 1001,
          defaultLanguage,
          defaultPaperSize,
          showLogoOnBill,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        error(data.error || t('networkError'));
        return;
      }
      setPreviewBillNo(data.previewNextBillNumber);
      window.dispatchEvent(
        new CustomEvent('hsveg:settings-updated', {
          detail: { shopName: data.settings.shopName },
        })
      );
      success(t('settingsSaved'));
    } catch {
      error(t('networkError'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="card p-10 text-center text-sm text-slate-500">
        {t('loadingSettings')}
      </div>
    );
  }

  return (
    <div className="space-y-4 overflow-x-hidden sm:space-y-5">
      <div>
        <h1 className="hidden text-2xl font-bold tracking-tight text-slate-900 md:block">
          {t('settingsTitle')}
        </h1>
        <p className="text-sm text-slate-500">{t('settingsSubtitle')}</p>
      </div>

      <div className="card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Languages className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                App Language / ભાષા
              </h2>
              <p className="text-xs text-slate-500">
                Switch the entire app between English and ગુજરાતી (saved automatically).
              </p>
            </div>
          </div>
          <div
            role="group"
            aria-label="App Language"
            className="grid grid-cols-2 gap-2 sm:w-64"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                lang === 'en'
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('gu')}
              aria-pressed={lang === 'gu'}
              className={`min-h-[44px] rounded-xl border px-4 py-2 font-gujarati text-sm font-semibold transition ${
                lang === 'gu'
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              ગુજરાતી
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="card space-y-4 p-4 sm:p-6 lg:col-span-7"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Store className="h-5 w-5 text-brand-600" />
            <h2 className="text-base font-bold text-slate-900">
              {t('shopProfileHeading')}
            </h2>
          </div>

          <div>
            <label className="label-base">{t('shopNameLabel')} *</label>
            <input
              type="text"
              className="input-base font-semibold"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="label-base">{t('shopSubtitleLabel')}</label>
            <input
              type="text"
              className="input-base"
              placeholder={t('shopSubtitlePlaceholder')}
              value={shopSubtitle}
              onChange={(e) => setShopSubtitle(e.target.value)}
            />
          </div>

          <div>
            <label className="label-base">{t('addressLabel')}</label>
            <textarea
              className="input-base min-h-[76px]"
              placeholder={t('addressPlaceholder')}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div>
            <label className="label-base">{t('mobilesLabel')}</label>
            <input
              type="text"
              className="input-base"
              placeholder={t('mobilesPlaceholder')}
              value={mobiles}
              onChange={(e) => setMobiles(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <div>
              <label className="label-base">{t('billPrefixLabel')}</label>
              <input
                type="text"
                className="input-base"
                placeholder={t('billPrefixPlaceholder')}
                value={billPrefix}
                onChange={(e) => setBillPrefix(e.target.value)}
              />
            </div>
            <div>
              <label className="label-base">{t('nextBillNumberLabel')}</label>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                className="input-base font-semibold tabular-nums"
                value={nextBillNumber}
                onChange={(e) => setNextBillNumber(e.target.value)}
              />
              <p className="mt-1 text-[11px] text-slate-500">
                {t('nextGeneratedBill')}: <strong>{previewBillNo}</strong>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label-base">{t('defaultBillLangLabel')}</label>
              <select
                className="input-base"
                value={defaultLanguage}
                onChange={(e) =>
                  setDefaultLanguage(e.target.value as 'en' | 'gu')
                }
              >
                <option value="en">English</option>
                <option value="gu">ગુજરાતી (Gujarati)</option>
              </select>
            </div>
            <div>
              <label className="label-base">{t('defaultPaperSizeLabel')}</label>
              <select
                className="input-base"
                value={defaultPaperSize}
                onChange={(e) =>
                  setDefaultPaperSize(e.target.value as 'A4' | 'A5')
                }
              >
                <option value="A5">A5 (Half-A4 Mandi Invoice)</option>
                <option value="A4">A4 (Full Page)</option>
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3">
            <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={showLogoOnBill}
                onChange={(e) => setShowLogoOnBill(e.target.checked)}
                className="mt-1 h-5 w-5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span>
                <span className="block text-sm font-semibold text-slate-900">
                  {t('showLogoOnBillLabel')}
                </span>
                <span className="block text-xs text-slate-500">
                  {t('showLogoOnBillHint')}
                </span>
              </span>
            </label>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="btn-primary w-full sm:w-auto"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {saving ? t('saving') : t('saveSettingsBtn')}
            </button>
          </div>
        </form>

        {/* Live Header Preview & Install Card */}
        <div className="space-y-4 lg:col-span-5">
          <div className="card p-4 sm:p-5">
            <h3 className="text-sm font-bold text-slate-900">
              {t('liveHeaderPreview')}
            </h3>
            <p className="mb-4 text-xs text-slate-500">
              {t('liveHeaderPreviewDesc')}
            </p>

            <div
              className={`font-invoice relative border-2 border-black bg-white py-4 text-center text-black ${
                showLogoOnBill ? 'px-16' : 'px-4'
              }`}
            >
              {showLogoOnBill && (
                <img
                  src="/logo.png?v=2"
                  alt={shopName || 'H.S. Vegetable'}
                  className="absolute left-3 top-1/2 h-11 w-11 -translate-y-1/2 object-contain"
                />
              )}
              {shopSubtitle && (
                <div className="text-[10px] font-semibold uppercase tracking-widest">
                  {shopSubtitle}
                </div>
              )}
              <div className="mt-0.5 text-2xl font-bold leading-tight">
                {shopName || 'H.S. Vegetable'}
              </div>
              {address && (
                <div className="mt-1.5 text-xs leading-snug">{address}</div>
              )}
              {mobiles && (
                <div className="mt-1 text-xs font-semibold">
                  {defaultLanguage === 'gu' ? 'મો-' : 'M-'} {mobiles}
                </div>
              )}
            </div>

            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              <p className="font-semibold text-slate-800">{t('quickTip')}</p>
              <p className="mt-1">{t('quickTipBody')}</p>
            </div>
          </div>

          <div className="card space-y-3 p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-brand-600" />
              <h3 className="text-sm font-bold text-slate-900">
                {t('installAppHeading')}
              </h3>
            </div>
            <InstallAppButton variant="card" />
          </div>
        </div>
      </div>
    </div>
  );
}
