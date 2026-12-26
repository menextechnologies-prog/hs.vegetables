'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Check, Sprout } from 'lucide-react';
import type { VegetableItemDTO } from '@/types';
import { Modal } from '@/components/Modal';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useToast } from '@/components/ToastProvider';

export default function ItemsPage() {
  const { success, error } = useToast();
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
  const [deleteTarget, setDeleteTarget] = useState<VegetableItemDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadItems = useCallback(async (q: string) => {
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
        map[r.id] = r.defaultRate !== null && r.defaultRate !== undefined ? String(r.defaultRate) : '';
      }
      setInlineRates(map);
    } catch {
      error('Could not load sabzi master list.');
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    const t = window.setTimeout(() => loadItems(search), 150);
    return () => window.clearTimeout(t);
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
      error('Enter vegetable name.');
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
      const json = await res.json();
      if (!res.ok) {
        error(json.error || 'Could not save vegetable.');
        return;
      }
      success(editing ? 'Vegetable updated.' : 'Vegetable added.');
      setModalOpen(false);
      loadItems(search);
    } catch {
      error('Network error.');
    } finally {
      setSaving(false);
    }
  };

  const saveQuickRate = async (item: VegetableItemDTO) => {
    const raw = (inlineRates[item.id] ?? '').trim();
    const parsed = raw === '' ? null : Number(raw);
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 0)) {
      error('Enter a valid non-negative rate.');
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
      success(`Updated rate for ${item.name}`);
      loadItems(search);
    } catch {
      error('Failed to update rate.');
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
      success('Vegetable removed.');
      setDeleteTarget(null);
      loadItems(search);
    } catch {
      error('Could not delete item.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Sabzi Master & Daily Rates
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Saved vegetables auto-suggest during billing and pre-fill today&apos;s default rate (₹/kg).
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="btn-primary self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Add Vegetable
        </button>
      </div>

      <div className="card p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            className="input-base border-0 bg-slate-50 pl-9 focus:bg-white"
            placeholder="Search vegetable in English or Gujarati..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">Vegetable Name</th>
                <th className="px-4 py-3">Gujarati Name</th>
                <th className="px-4 py-3">Today&apos;s Default Rate (₹/kg)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                    Loading vegetables...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                    No matching vegetables found.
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
                              step="0.01"
                              min="0"
                              placeholder="Optional"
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
                              title="Save rate"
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
                          {item.isActive ? 'Active' : 'Hidden'}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title="Edit item"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete item"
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
        title={editing ? 'Edit Vegetable Item' : 'Add Vegetable Item'}
        maxWidth="md"
      >
        <form onSubmit={handleSaveModal} className="space-y-4">
          <div>
            <label className="label-base">Item Name (English / Common) *</label>
            <input
              type="text"
              className="input-base"
              placeholder="e.g., Chilli (Marcha)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div>
            <label className="label-base">Gujarati Name (Optional)</label>
            <input
              type="text"
              className="input-base font-gujarati"
              placeholder="e.g., મરચા"
              value={gujaratiName}
              onChange={(e) => setGujaratiName(e.target.value)}
            />
          </div>
          <div>
            <label className="label-base">Today&apos;s Default Rate (₹/kg)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              className="input-base tabular-nums"
              placeholder="Leave blank if rate changes every bill"
              value={defaultRate}
              onChange={(e) => setDefaultRate(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Show in billing auto-suggest list
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Item'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Vegetable"
        message={`Remove "${deleteTarget?.name || ''}" from the Sabzi Master List? Existing bills keep their saved item names.`}
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
