'use client';

import React, { useEffect, useState } from 'react';
import { Save, Store, Smartphone } from 'lucide-react';
import { useToast } from '@/components/ToastProvider';
import { InstallAppButton } from '@/components/InstallAppButton';

export default function SettingsPage() {
  const { success, error } = useToast();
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
      .catch(() => error('Could not load settings.'))
      .finally(() => setLoading(false));
  }, [error]);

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
      const data = await res.json();
      if (!res.ok) {
        error(data.error || 'Could not save settings.');
        return;
      }
      setPreviewBillNo(data.previewNextBillNumber);
      window.dispatchEvent(
        new CustomEvent('hsveg:settings-updated', {
          detail: { shopName: data.settings.shopName },
        })
      );
      success('Shop settings saved! All bills will use the updated header.');
    } catch {
      error('Network error while saving settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="card p-10 text-center text-sm text-slate-500">
        Loading shop settings...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Shop Settings
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Configure your shop identity — dynamically displayed on every bill PDF, A4/A5 print, and Khata statement.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="card space-y-4 p-6 lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Store className="h-5 w-5 text-brand-600" />
            <h2 className="text-base font-bold text-slate-900">
              Shop Profile & Invoice Defaults
            </h2>
          </div>

          <div>
            <label className="label-base">Shop Name *</label>
            <input
              type="text"
              className="input-base font-semibold"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="label-base">Shop Subtitle / Department</label>
            <input
              type="text"
              className="input-base"
              placeholder="e.g., Wholesale Vegetable Merchant & Commission Agent"
              value={shopSubtitle}
              onChange={(e) => setShopSubtitle(e.target.value)}
            />
          </div>

          <div>
            <label className="label-base">Address</label>
            <textarea
              className="input-base min-h-[76px]"
              placeholder="Shop No., APMC Market Yard, City..."
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div>
            <label className="label-base">Contact Mobile Numbers</label>
            <input
              type="text"
              className="input-base"
              placeholder="e.g., 98250 12345, 98250 67890"
              value={mobiles}
              onChange={(e) => setMobiles(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <div>
              <label className="label-base">Bill Number Prefix (Optional)</label>
              <input
                type="text"
                className="input-base"
                placeholder="e.g., HSV- (leave blank for 1001)"
                value={billPrefix}
                onChange={(e) => setBillPrefix(e.target.value)}
              />
            </div>
            <div>
              <label className="label-base">Next Bill Number</label>
              <input
                type="number"
                min="1"
                className="input-base tabular-nums font-semibold"
                value={nextBillNumber}
                onChange={(e) => setNextBillNumber(e.target.value)}
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Next generated bill: <strong>{previewBillNo}</strong>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label-base">Default Bill Language</label>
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
              <label className="label-base">Default Print / PDF Paper Size</label>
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
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={showLogoOnBill}
                onChange={(e) => setShowLogoOnBill(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span>
                <span className="block text-sm font-semibold text-slate-900">
                  Show shop logo on Bill PDF & Print header
                </span>
                <span className="block text-xs text-slate-500">
                  Off by default to keep the traditional text-only mandi bill layout.
                </span>
              </span>
            </label>
          </div>

          <div className="pt-2">
            <button type="submit" disabled={saving} className="btn-primary">
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>

        {/* Live Header Preview */}
        <div className="lg:col-span-5">
          <div className="card p-5">
            <h3 className="text-sm font-bold text-slate-900">
              Live Bill Header Preview
            </h3>
            <p className="mb-4 text-xs text-slate-500">
              How the top frame appears on every A4/A5 bill & statement.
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
              <p className="font-semibold text-slate-800">Quick Tip</p>
              <p className="mt-1">
                You can still switch between <strong>English / ગુજરાતી</strong> and{' '}
                <strong>A5 / A4</strong> right inside any bill preview before printing or sending on WhatsApp.
              </p>
            </div>
          </div>

          <div className="card mt-5 space-y-3 p-5">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-brand-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Install App (PWA)
              </h3>
            </div>
            <InstallAppButton variant="card" />
          </div>
        </div>
      </div>
    </div>
  );
}
