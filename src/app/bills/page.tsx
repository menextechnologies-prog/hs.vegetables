'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, Plus, Printer, FileText, Pencil, Trash2, Share2 } from 'lucide-react';
import type { BillDTO, FullBillViewDTO } from '@/types';
import { formatDateDDMMYYYY, formatINR } from '@/lib/format';
import { BillPreviewModal } from '@/components/BillPreviewModal';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useToast } from '@/components/ToastProvider';
import { useLanguage } from '@/context/LanguageContext';
import { translatePaymentStatus } from '@/lib/translations';

export default function BillsPage() {
  const { success, error } = useToast();
  const { t } = useLanguage();
  const [bills, setBills] = useState<BillDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState('');
  const [status, setStatus] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [previewBill, setPreviewBill] = useState<FullBillViewDTO | null>(null);
  const [autoPrintPaper, setAutoPrintPaper] = useState<'A4' | 'A5' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BillDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadBills = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set('q', q.trim());
      if (status !== 'ALL') qs.set('status', status);
      if (fromDate) qs.set('from', fromDate);
      if (toDate) qs.set('to', toDate);
      const res = await fetch(`/api/bills?${qs.toString()}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error();
      const json = await res.json();
      setBills(json.bills || []);
    } catch {
      error(t('networkError'));
    } finally {
      setLoading(false);
    }
  }, [q, status, fromDate, toDate, error, t]);

  useEffect(() => {
    const timer = window.setTimeout(loadBills, 180);
    return () => window.clearTimeout(timer);
  }, [loadBills]);

  const openBill = async (id: number, printPaper: 'A4' | 'A5' | null = null) => {
    try {
      const res = await fetch(`/api/bills/${id}`, { cache: 'no-store' });
      if (!res.ok) throw new Error();
      const json = await res.json();
      setAutoPrintPaper(printPaper);
      setPreviewBill(json.bill);
    } catch {
      error(t('networkError'));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/bills/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        error(d.error || t('networkError'));
        return;
      }
      success(t('billDeletedToast'));
      setDeleteTarget(null);
      loadBills();
    } catch {
      error(t('networkError'));
    } finally {
      setDeleting(false);
    }
  };

  const totals = bills.reduce(
    (acc, b) => ({
      sales: acc.sales + b.grandTotal,
      paid: acc.paid + b.paidAmount,
      baki: acc.baki + b.remainingAmount,
    }),
    { sales: 0, paid: 0, baki: 0 }
  );

  return (
    <div className="space-y-4 overflow-x-hidden sm:space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="hidden text-2xl font-bold tracking-tight text-slate-900 md:block">
            {t('billsTitle')}
          </h1>
          <p className="text-sm text-slate-500">{t('billsSubtitle')}</p>
        </div>
        <Link href="/billing" className="btn-primary w-full sm:w-auto">
          <Plus className="h-4 w-4" /> {t('navNewBill')}
        </Link>
      </div>

      {/* Filters */}
      <div className="card p-3.5 sm:p-4">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-5">
          <div className="relative col-span-2 lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              className="input-base pl-9"
              placeholder={t('searchBillsPlaceholder')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          <select
            className="input-base col-span-2 sm:col-span-1"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="ALL">{t('allStatuses')}</option>
            <option value="CASH">{t('statusCash')}</option>
            <option value="PAID">{t('statusPaid')}</option>
            <option value="BAKI">{t('statusBakiFull')}</option>
            <option value="PARTIAL">{t('statusPartial')}</option>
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

        {(q || status !== 'ALL' || fromDate || toDate) && (
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={() => {
                setQ('');
                setStatus('ALL');
                setFromDate('');
                setToDate('');
              }}
              className="text-xs font-semibold text-slate-500 underline hover:text-slate-800"
            >
              {t('clearFilters')}
            </button>
          </div>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3">
        <div className="card p-3 sm:p-3.5">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            {t('matchingBills')}
          </p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">
            {bills.length}
          </p>
        </div>
        <div className="card p-3 sm:p-3.5">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            {t('totalBilled')}
          </p>
          <p className="mt-0.5 truncate text-lg font-bold tabular-nums text-slate-900">
            {formatINR(totals.sales)}
          </p>
        </div>
        <div className="card p-3 sm:p-3.5">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            {t('collectedPaid')}
          </p>
          <p className="mt-0.5 truncate text-lg font-bold tabular-nums text-emerald-700">
            {formatINR(totals.paid)}
          </p>
        </div>
        <div className="card p-3 sm:p-3.5">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            {t('remainingBaki')}
          </p>
          <p className="mt-0.5 truncate text-lg font-bold tabular-nums text-red-700">
            {formatINR(totals.baki)}
          </p>
        </div>
      </div>

      {/* Desktop Table */}
      <div className="card hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">{t('billNo')}</th>
                <th className="px-4 py-3">{t('date')}</th>
                <th className="px-4 py-3">{t('clientLabel')}</th>
                <th className="px-4 py-3">{t('status')}</th>
                <th className="px-4 py-3 text-right">{t('grandTotal')}</th>
                <th className="px-4 py-3 text-right">{t('statusBaki')}</th>
                <th className="px-4 py-3 text-right">{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && bills.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    {t('loadingBills')}
                  </td>
                </tr>
              ) : bills.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    {t('noBillsFound')}
                  </td>
                </tr>
              ) : (
                bills.map((bill) => (
                  <tr key={bill.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">
                      #{bill.billNumber}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {formatDateDDMMYYYY(bill.billDate)}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/clients/${bill.clientId}`}
                        className="font-semibold text-slate-900 hover:text-brand-700"
                      >
                        {bill.client?.name || '—'}
                      </Link>
                      {bill.client?.city && (
                        <p className="text-xs text-slate-400">
                          {bill.client.city}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          bill.paymentStatus === 'CASH'
                            ? 'bg-emerald-100 text-emerald-800'
                            : bill.paymentStatus === 'PAID'
                            ? 'bg-teal-100 text-teal-800'
                            : bill.paymentStatus === 'BAKI'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {translatePaymentStatus(bill.paymentStatus, t)}
                      </span>
                      {bill.paymentStatus === 'PARTIAL' && (
                        <p className="mt-1 text-[11px] tabular-nums text-slate-500">
                          {t('statusPaid')}: {formatINR(bill.paidAmount)}
                        </p>
                      )}
                      {bill.discountAmount > 0 && (
                        <p className="mt-0.5 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-amber-800">
                          {t('discountShort')}: {formatINR(bill.discountAmount)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                      {formatINR(bill.grandTotal)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-red-700">
                      {bill.remainingAmount > 0
                        ? formatINR(bill.remainingAmount)
                        : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openBill(bill.id, null)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <FileText className="h-3.5 w-3.5" /> {t('pdf')}
                        </button>
                        <button
                          type="button"
                          onClick={() => openBill(bill.id, 'A5')}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                        >
                          A5
                        </button>
                        <button
                          type="button"
                          onClick={() => openBill(bill.id, 'A4')}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                        >
                          A4
                        </button>
                        <Link
                          href={`/billing?editId=${bill.id}`}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(bill)}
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

      {/* Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {loading && bills.length === 0 ? (
          <div className="card p-6 text-center text-sm text-slate-500">
            {t('loadingBills')}
          </div>
        ) : bills.length === 0 ? (
          <div className="card p-6 text-center text-sm text-slate-500">
            {t('noBillsFound')}
          </div>
        ) : (
          bills.map((bill) => (
            <div key={bill.id} className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      #{bill.billNumber}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        bill.paymentStatus === 'CASH'
                          ? 'bg-emerald-100 text-emerald-800'
                          : bill.paymentStatus === 'PAID'
                          ? 'bg-teal-100 text-teal-800'
                          : bill.paymentStatus === 'BAKI'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {translatePaymentStatus(bill.paymentStatus, t)}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-sm font-semibold text-slate-800">
                    {bill.client?.name || '—'}
                  </p>
                  <p className="text-xs text-slate-400">
                    {formatDateDDMMYYYY(bill.billDate)}
                  </p>
                  {(bill.discountAmount > 0 || bill.paymentStatus === 'PARTIAL') && (
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] font-semibold tabular-nums">
                      {bill.paymentStatus === 'PARTIAL' && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
                          {t('alreadyPaidLabel')}: {formatINR(bill.paidAmount)}
                        </span>
                      )}
                      {bill.discountAmount > 0 && (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-800">
                          {t('discountShort')}: {formatINR(bill.discountAmount)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-base font-bold tabular-nums text-slate-900">
                    {formatINR(bill.grandTotal)}
                  </p>
                  {bill.remainingAmount > 0 && (
                    <p className="text-xs font-semibold tabular-nums text-red-700">
                      {t('statusBaki')}: {formatINR(bill.remainingAmount)}
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-3 grid grid-cols-5 gap-1.5 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => openBill(bill.id, null)}
                  className="btn-primary col-span-2 px-2 text-xs"
                >
                  <Share2 className="h-3.5 w-3.5" /> {t('pdf')}
                </button>
                <button
                  type="button"
                  onClick={() => openBill(bill.id, 'A5')}
                  className="btn-secondary col-span-1 px-2 text-xs"
                  title={t('printA5')}
                >
                  <Printer className="h-4 w-4" />
                </button>
                <Link
                  href={`/billing?editId=${bill.id}`}
                  className="btn-secondary col-span-1 px-2 text-xs"
                  title={t('edit')}
                >
                  <Pencil className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(bill)}
                  className="btn-secondary col-span-1 px-2 text-xs text-red-600"
                  title={t('delete')}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <BillPreviewModal
        open={Boolean(previewBill)}
        bill={previewBill}
        autoPrintPaper={autoPrintPaper}
        onClose={() => {
          setPreviewBill(null);
          setAutoPrintPaper(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`${t('deleteBillTitle')} #${deleteTarget?.billNumber || ''}`}
        message={t('deleteBillMsg')}
        confirmLabel={t('deleteBillBtn')}
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
