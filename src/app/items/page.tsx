'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Check,
  Sprout,
  Loader2,
} from 'lucide-react';
import type { VegetableItemDTO } from '@/types';
import { Modal } from '@/components/Modal';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useToast } from '@/components/ToastProvider';
import { useLanguage } from '@/context/LanguageContext';

export default function ItemsPage() {
  const { success, error } = useToast();
  const { t } = useLanguage();
  const [items, setItems] = useState<VegetableItemDTO[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VegetableItemDTO | null>(null);
  const [name, setName] = useState('');
  const [gujaratiName, setGujaratiName] = useState('');
  const [defaultRate, setDefaultRate] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const [inlineRates, setInlineRates] = useState<Record<number, string>>({});
  const [savingRateId, setSavingRateId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VegetableItemDTO | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const loadItems = useCallback(
    async (q: string) => {
      setLoading(true);
      try {
        const url = q ? `/api/items?q=${encodeURIComponent(q)}` : '/api/items';
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error();
        const json = await res.json();
        const rows: VegetableItemDTO[] = json.items || [];
        setItems(rows);
        const map: Record<number, string> = {};
        for (const r of rows) {
          map[r.id] =
            r.defaultRate !== null && r.defaultRate !== undefined
              ? String(r.defaultRate)
              : '';
        }
        setInlineRates(map);
      } catch {
        error(t('networkError'));
      } finally {
        setLoading(false);
      }
    },
    [error, t]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => loadItems(search), 150);
    return () => window.clearTimeout(timer);
  }, [search, loadItems]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setGujaratiName('');
    setDefaultRate('');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (item: VegetableItemDTO) => {
    setEditing(item);
    setName(item.name);
    setGujaratiName(item.gujaratiName || '');
    setDefaultRate(
      item.defaultRate !== null && item.defaultRate !== undefined
        ? String(item.defaultRate)
        : ''
    );
    setIsActive(item.isActive);
    setModalOpen(true);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      error(`${t('vegNameEn')} *`);
      return;
    }
    setSaving(true);
    try {
      const url = editing ? `/api/items/${editing.id}` : '/api/items';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          gujaratiName: gujaratiName.trim(),
          defaultRate: defaultRate.trim() === '' ? null : Number(defaultRate),
          unit: 'kg',
          isActive,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        error(json.error || t('networkError'));
        return;
      }
      success(editing ? t('vegUpdated') : t('vegAdded'));
      setModalOpen(false);
      loadItems(search);
    } catch {
      error(t('networkError'));
    } finally {
      setSaving(false);
    }
  };

  const saveQuickRate = async (item: VegetableItemDTO) => {
    const raw = (inlineRates[item.id] ?? '').trim();
    const parsed = raw === '' ? null : Number(raw);
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 0)) {
      error(t('errValidAmount'));
      return;
    }
    setSavingRateId(item.id);
    try {
      const res = await fetch(`/api/items/${item.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: item.name,
          gujaratiName: item.gujaratiName || '',
          defaultRate: parsed,
          unit: item.unit || 'kg',
          isActive: item.isActive,
        }),
      });
      if (!res.ok) throw new Error();
      success(`${item.name}: ${t('vegUpdated')}`);
      loadItems(search);
    } catch {
      error(t('networkError'));
    } finally {
      setSavingRateId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/items/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error();
      success(t('vegDeleted'));
      setDeleteTarget(null);
      loadItems(search);
    } catch {
      error(t('networkError'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4 overflow-x-hidden sm:space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="hidden text-2xl font-bold tracking-tight text-slate-900 md:block">
            {t('itemsTitle')}
          </h1>
          <p className="text-sm text-slate-500">{t('itemsSubtitle')}</p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="btn-primary w-full sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          {t('addVegetable')}
        </button>
      </div>

      <div className="card p-2.5 sm:p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            className="input-base border-0 bg-slate-50 pl-9 focus:bg-white"
            placeholder={t('searchVegPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="space-y-2.5 md:hidden">
        {loading && items.length === 0 ? (
          <div className="card p-6 text-center text-sm text-slate-500">
            {t('loadingVeg')}
          </div>
        ) : items.length === 0 ? (
          <div className="card p-6 text-center text-sm text-slate-500">
            {t('noVegFound')}
          </div>
        ) : (
          items.map((item) => {
            const orig =
              item.defaultRate !== null && item.defaultRate !== undefined
                ? String(item.defaultRate)
                : '';
            const current = inlineRates[item.id] ?? orig;
            const dirty = current !== orig;
            return (
              <div key={item.id} className="card p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <Sprout className="h-4 w-4 shrink-0 text-brand-600" />
                      <span className="truncate">{item.name}</span>
                    </p>
                    {item.gujaratiName && (
                      <p className="ml-5 font-gujarati text-xs text-slate-500">
                        {item.gujaratiName}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="mt-2.5 flex items-center gap-2 border-t border-slate-100 pt-2.5">
                  <span className="text-xs font-semibold text-slate-500">
                    {t('ratePerKg')}:
                  </span>
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                      ₹
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      placeholder={t('defaultRatePlaceholder')}
                      className="input-base pl-7 pr-3 text-right font-bold tabular-nums"
                      value={current}
                      onChange={(e) =>
                        setInlineRates((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                    />
                  </div>
                  {dirty && (
                    <button
                      type="button"
                      onClick={() => saveQuickRate(item)}
                      disabled={savingRateId === item.id}
                      className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white"
                      aria-label={t('save')}
                    >
                      {savingRateId === item.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Check className="h-5 w-5" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table */}
      <div className="card hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">{t('vegNameEn')}</th>
                <th className="px-4 py-3">{t('vegNameGu')}</th>
                <th className="px-4 py-3">{t('defaultRateLabel')}</th>
                <th className="px-4 py-3">{t('status')}</th>
                <th className="px-5 py-3 text-right">{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && items.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    {t('loadingVeg')}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    {t('noVegFound')}
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const orig =
                    item.defaultRate !== null && item.defaultRate !== undefined
                      ? String(item.defaultRate)
                      : '';
                  const current = inlineRates[item.id] ?? orig;
                  const dirty = current !== orig;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-semibold text-slate-900">
                        <span className="inline-flex items-center gap-2">
                          <Sprout className="h-4 w-4 text-brand-600" />
                          {item.name}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-gujarati text-slate-600">
                        {item.gujaratiName || '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="relative w-28">
                            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                              ₹
                            </span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.01"
                              min="0"
                              placeholder={t('defaultRatePlaceholder')}
                              className="input-base py-1.5 pl-6 pr-2 text-right text-sm font-semibold tabular-nums"
                              value={current}
                              onChange={(e) =>
                                setInlineRates((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && dirty) {
                                  saveQuickRate(item);
                                }
                              }}
                            />
                          </div>
                          {dirty && (
                            <button
                              type="button"
                              onClick={() => saveQuickRate(item)}
                              disabled={savingRateId === item.id}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white hover:bg-brand-700"
                              title={t('save')}
                            >
                              <Check className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            item.isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {item.isActive ? t('activeLabel') : t('hiddenLabel')}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t('editVegTitle') : t('addVegTitle')}
        maxWidth="md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-secondary flex-1 sm:flex-none"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              form="veg-item-form"
              disabled={saving}
              className="btn-primary flex-1 sm:flex-none"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving
                ? t('saving')
                : editing
                ? t('saveChanges')
                : t('addItemBtn')}
            </button>
          </div>
        }
      >
        <form
          id="veg-item-form"
          onSubmit={handleSaveModal}
          className="space-y-4"
        >
          <div>
            <label className="label-base">{t('vegNameEn')} *</label>
            <input
              type="text"
              className="input-base"
              placeholder="Chilli (Marcha)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label-base">
              {t('vegNameGu')} ({t('optional')})
            </label>
            <input
              type="text"
              className="input-base font-gujarati"
              placeholder="મરચા"
              value={gujaratiName}
              onChange={(e) => setGujaratiName(e.target.value)}
            />
          </div>
          <div>
            <label className="label-base">{t('defaultRateLabel')}</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              className="input-base tabular-nums"
              placeholder={t('defaultRateModalPlaceholder')}
              value={defaultRate}
              onChange={(e) => setDefaultRate(e.target.value)}
            />
          </div>
          <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-5 w-5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            {t('showInAutosuggest')}
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('deleteVegTitle')}
        message={`${deleteTarget?.name || ''} — ${t('deleteVegMsg')}`}
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
