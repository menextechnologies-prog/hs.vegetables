'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Plus,
  Printer,
  FileText,
  Pencil,
  Trash2,
  Share2,
} from 'lucide-react';
import type { BillDTO, FullBillViewDTO } from '@/types';
import { formatDateDDMMYYYY, formatINR } from '@/lib/format';
import { BillPreviewModal } from '@/components/BillPreviewModal';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useToast } from '@/components/ToastProvider';

export default function BillsPage() {
  const { success, error } = useToast();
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
      error('Could not load bills.');
    } finally {
      setLoading(false);
    }
  }, [q, status, fromDate, toDate, error]);

  useEffect(() => {
    const t = window.setTimeout(loadBills, 180);
    return () => window.clearTimeout(t);
  }, [loadBills]);

  const openBill = async (id: number, printPaper: 'A4' | 'A5' | null = null) => {
    try {
      const res = await fetch(`/api/bills/${id}`, { cache: 'no-store' });
      if (!res.ok) throw new Error();
      const json = await res.json();
      setAutoPrintPaper(printPaper);
      setPreviewBill(json.bill);
    } catch {
      error('Could not open bill.');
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
        error(d.error || 'Could not delete bill.');
        return;
      }
      success(
        `Bill #${deleteTarget.billNumber} deleted & client Khata/crates recalculated.`
      );
      setDeleteTarget(null);
      loadBills();
    } catch {
      error('Network error.');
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
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Bill History
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Search, filter, view PDF, print (A4/A5), share on WhatsApp, edit, or delete bills.
          </p>
        </div>
        <Link href="/billing" className="btn-primary self-start sm:self-auto">
          <Plus className="h-4 w-4" /> New Bill
        </Link>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              className="input-base pl-9"
              placeholder="Search bill no., customer name, mobile..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          <select
            className="input-base"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by payment status"
          >
            <option value="ALL">All Statuses</option>
            <option value="Cash">Cash</option>
            <option value="Baki">Baki (Udhar)</option>
            <option value="Partial">Partial</option>
          </select>

          <input
            type="date"
            className="input-base"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="From date"
          />
          <input
            type="date"
            className="input-base"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="To date"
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
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            Matching Bills
          </p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">
            {bills.length}
          </p>
        </div>
        <div className="card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            Total Billed
          </p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">
            {formatINR(totals.sales)}
          </p>
        </div>
        <div className="card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            Collected (Cash/Paid)
          </p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-brand-700">
            {formatINR(totals.paid)}
          </p>
        </div>
        <div className="card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            Remaining Baki
          </p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-rose-700">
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
                <th className="px-4 py-3">Bill No</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Grand Total</th>
                <th className="px-4 py-3 text-right">Baki</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && bills.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Loading bills...
                  </td>
                </tr>
              ) : bills.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No bills found.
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
                        {bill.client?.name || 'Unknown'}
                      </Link>
                      {bill.client?.city && (
                        <p className="text-xs text-slate-400">{bill.client.city}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          bill.paymentStatus === 'Cash'
                            ? 'bg-emerald-100 text-emerald-800'
                            : bill.paymentStatus === 'Baki'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {bill.paymentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                      {formatINR(bill.grandTotal)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-rose-700">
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
                          title="View PDF & WhatsApp"
                        >
                          <FileText className="h-3.5 w-3.5" /> PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => openBill(bill.id, 'A5')}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                          title="Quick Print A5"
                        >
                          A5
                        </button>
                        <button
                          type="button"
                          onClick={() => openBill(bill.id, 'A4')}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                          title="Quick Print A4"
                        >
                          A4
                        </button>
                        <Link
                          href={`/billing?editId=${bill.id}`}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="Edit Bill"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(bill)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete Bill"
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
            Loading bills...
          </div>
        ) : bills.length === 0 ? (
          <div className="card p-6 text-center text-sm text-slate-500">
            No matching bills.
          </div>
        ) : (
          bills.map((bill) => (
            <div key={bill.id} className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      #{bill.billNumber}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        bill.paymentStatus === 'Cash'
                          ? 'bg-emerald-100 text-emerald-800'
                          : bill.paymentStatus === 'Baki'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {bill.paymentStatus}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm font-semibold text-slate-700">
                    {bill.client?.name || 'Unknown'}
                  </p>
                  <p className="text-xs text-slate-400">
                    {formatDateDDMMYYYY(bill.billDate)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-base font-bold tabular-nums text-slate-900">
                    {formatINR(bill.grandTotal)}
                  </p>
                  {bill.remainingAmount > 0 && (
                    <p className="text-xs font-semibold tabular-nums text-rose-700">
                      Baki: {formatINR(bill.remainingAmount)}
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => openBill(bill.id, null)}
                  className="btn-primary flex-1 py-1.5 text-xs"
                >
                  <Share2 className="h-3.5 w-3.5" /> PDF / WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => openBill(bill.id, 'A5')}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  <Printer className="h-3.5 w-3.5" />
                </button>
                <Link
                  href={`/billing?editId=${bill.id}`}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(bill)}
                  className="btn-secondary px-3 py-1.5 text-xs text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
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
        title={`Delete Bill #${deleteTarget?.billNumber || ''}`}
        message="Deleting this bill will automatically remove its linked Udhar ledger entry and crate record, recalculating the client's Khata balance and pending crates."
        confirmLabel="Delete Bill"
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
