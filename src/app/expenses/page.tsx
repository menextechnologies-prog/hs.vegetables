'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Wallet } from 'lucide-react';
import type { ExpenseDTO } from '@/types';
import { EXPENSE_CATEGORIES } from '@/lib/validation';
import { formatDateDDMMYYYY, formatINR } from '@/lib/format';
import { ExpenseModal } from '@/components/ExpenseModal';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useToast } from '@/components/ToastProvider';
import { useLanguage } from '@/context/LanguageContext';
import { translateExpenseCategory } from '@/lib/translations';

export default function ExpensesPage() {
  const { success, error } = useToast();
  const { lang, t } = useLanguage();
  const [expenses, setExpenses] = useState<ExpenseDTO[]>([]);
  const [summary, setSummary] = useState({
    todayTotal: 0,
    monthTotal: 0,
    filteredTotal: 0,
  });
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExpenseDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (category !== 'ALL') qs.set('category', category);
      if (fromDate) qs.set('from', fromDate);
      if (toDate) qs.set('to', toDate);
      const res = await fetch(`/api/expenses?${qs.toString()}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error();
      const json = await res.json();
      setExpenses(json.expenses || []);
      setSummary(
        json.summary || { todayTotal: 0, monthTotal: 0, filteredTotal: 0 }
      );
    } catch {
      error(t('networkError'));
    } finally {
      setLoading(false);
    }
  }, [category, fromDate, toDate, error, t]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/expenses/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error();
      success(t('expenseDeleted'));
      setDeleteTarget(null);
      loadExpenses();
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
            {t('expensesTitle')}
          </h1>
          <p className="text-sm text-slate-500">{t('expensesSubtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="btn-primary w-full sm:w-auto"
        >
          <Plus className="h-4 w-4" /> {t('addExpense')}
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="card p-3 sm:p-4">
          <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">
            {t('todayTotalExpense')}
          </p>
          <p className="mt-1 truncate text-base font-bold tabular-nums text-amber-700 sm:text-2xl">
            {formatINR(summary.todayTotal)}
          </p>
        </div>
        <div className="card p-3 sm:p-4">
          <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">
            {t('monthTotalExpense')}
          </p>
          <p className="mt-1 truncate text-base font-bold tabular-nums text-slate-900 sm:text-2xl">
            {formatINR(summary.monthTotal)}
          </p>
        </div>
        <div className="card p-3 sm:p-4">
          <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">
            {t('filteredTotal')}
          </p>
          <p className="mt-1 truncate text-base font-bold tabular-nums text-slate-700 sm:text-2xl">
            {formatINR(summary.filteredTotal)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-3.5 sm:p-4">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
          <select
            className="input-base col-span-2 sm:col-span-1"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="ALL">{t('allCategories')}</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {translateExpenseCategory(c, lang)}
              </option>
            ))}
          </select>
          <input
            type="date"
            className="input-base"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label={t('from')}
          />
          <input
            type="date"
            className="input-base"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label={t('to')}
          />
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="space-y-2.5 md:hidden">
        {loading && expenses.length === 0 ? (
          <div className="card p-6 text-center text-sm text-slate-500">
            {t('loadingExpenses')}
          </div>
        ) : expenses.length === 0 ? (
          <div className="card p-8 text-center text-sm text-slate-500">
            <Wallet className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            {t('noExpensesFound')}
          </div>
        ) : (
          expenses.map((ex) => (
            <div
              key={ex.id}
              className="card flex items-start justify-between gap-3 p-3.5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                    {translateExpenseCategory(ex.category, lang)}
                  </span>
                  <span className="text-xs text-slate-500">
                    {formatDateDDMMYYYY(ex.date)}
                  </span>
                </div>
                {ex.notes && (
                  <p className="mt-1.5 text-sm text-slate-700">{ex.notes}</p>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <p className="text-base font-bold tabular-nums text-slate-900">
                  {formatINR(ex.amount)}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(ex);
                      setModalOpen(true);
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(ex)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table */}
      <div className="card hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">{t('date')}</th>
                <th className="px-4 py-3">{t('categoryLabel')}</th>
                <th className="px-4 py-3">{t('notes')}</th>
                <th className="px-4 py-3 text-right">{t('amountRs')}</th>
                <th className="px-5 py-3 text-right">{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && expenses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                    {t('loadingExpenses')}
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                    <Wallet className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                    {t('noExpensesFound')}
                  </td>
                </tr>
              ) : (
                expenses.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                      {formatDateDDMMYYYY(ex.date)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        {translateExpenseCategory(ex.category, lang)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {ex.notes || '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                      {formatINR(ex.amount)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(ex);
                            setModalOpen(true);
                          }}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ex)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ExpenseModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        expense={editing}
        onSaved={loadExpenses}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('deleteExpenseTitle')}
        message={`${
          deleteTarget ? translateExpenseCategory(deleteTarget.category, lang) : ''
        } — ${formatINR(deleteTarget?.amount || 0)}`}
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
