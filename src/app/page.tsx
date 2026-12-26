'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Plus,
  IndianRupee,
  TrendingUp,
  ArrowDownLeft,
  Wallet,
  Package,
  Users,
  ReceiptText,
  Printer,
  Calendar,
  ArrowRight,
  Sprout,
} from 'lucide-react';
import {
  formatDateDDMMYYYY,
  formatINR,
  formatQty,
  formatWeight,
  getTodayISO,
} from '@/lib/format';
import type { ClientDTO, FullBillViewDTO } from '@/types';
import { JamaModal } from '@/components/JamaModal';
import { ExpenseModal } from '@/components/ExpenseModal';
import { BillPreviewModal } from '@/components/BillPreviewModal';
import { useToast } from '@/components/ToastProvider';

interface DashboardData {
  date: string;
  stats: {
    totalSales: number;
    cashSales: number;
    bakiSales: number;
    totalBills: number;
    cashBillCount: number;
    bakiBillCount: number;
    partialBillCount: number;
    totalJama: number;
    jamaCount: number;
    totalExpenses: number;
    expenseCount: number;
    netCashInHand: number;
    totalMarketBaki: number;
    totalMarketCrates: number;
    totalClients: number;
  };
  itemBreakdown: Array<{
    itemName: string;
    totalQty: number;
    totalWeight: number;
    totalSales: number;
    lineCount: number;
  }>;
  recentBills: Array<{
    id: number;
    billNumber: string;
    billDate: string;
    clientName: string;
    paymentStatus: string;
    grandTotal: number;
    remainingAmount: number;
  }>;
  recentJama: Array<{
    id: number;
    date: string;
    clientName: string;
    amount: number;
    paymentMode: string | null;
    notes: string;
  }>;
}

export default function DashboardPage() {
  const { error } = useToast();
  const [date, setDate] = useState(getTodayISO());
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState<ClientDTO[]>([]);
  const [jamaOpen, setJamaOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [previewBill, setPreviewBill] = useState<FullBillViewDTO | null>(null);

  const loadDashboard = useCallback(async (targetDate: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard?date=${targetDate}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed');
      const json = await res.json();
      setData(json);
    } catch {
      error('Could not load dashboard summary.');
    } finally {
      setLoading(false);
    }
  }, [error]);

  const loadClients = useCallback(async () => {
    try {
      const res = await fetch('/api/clients', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        setClients(json.clients || []);
      }
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    loadDashboard(date);
  }, [date, loadDashboard]);

  const openJama = async () => {
    await loadClients();
    setJamaOpen(true);
  };

  const openBillPreview = async (billId: number) => {
    try {
      const res = await fetch(`/api/bills/${billId}`, { cache: 'no-store' });
      if (!res.ok) throw new Error();
      const json = await res.json();
      setPreviewBill(json.bill);
    } catch {
      error('Could not load bill preview.');
    }
  };

  const isToday = date === getTodayISO();
  const s = data?.stats;

  const breakdownTotals = (data?.itemBreakdown || []).reduce(
    (acc, row) => ({
      qty: acc.qty + row.totalQty,
      weight: acc.weight + row.totalWeight,
      sales: acc.sales + row.totalSales,
    }),
    { qty: 0, weight: 0, sales: 0 }
  );

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Aaj Ka Hisab
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {isToday ? "Today's live mandi summary" : 'Daily summary'} •{' '}
            <span className="font-semibold text-slate-700">
              {formatDateDDMMYYYY(date)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center">
            <Calendar className="pointer-events-none absolute left-2.5 h-4 w-4 text-slate-400" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="input-base w-auto py-2 pl-9 pr-3 text-sm font-medium"
              aria-label="Dashboard date"
            />
          </div>
          <Link href="/billing" className="btn-primary">
            <Plus className="h-4 w-4" />
            New Bill
          </Link>
          <button type="button" onClick={openJama} className="btn-secondary">
            <ArrowDownLeft className="h-4 w-4 text-brand-600" />
            Add Jama
          </button>
          <button
            type="button"
            onClick={() => setExpenseOpen(true)}
            className="btn-secondary"
          >
            <Wallet className="h-4 w-4 text-amber-600" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {isToday ? "Today's Total Sales" : 'Total Sales'}
              </p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
                {loading && !s ? '—' : formatINR(s?.totalSales || 0)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <TrendingUp className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2.5 text-xs font-medium">
            <span className="text-brand-700">
              Cash: {formatINR(s?.cashSales || 0)}
            </span>
            <span className="text-rose-600">
              Baki: {formatINR(s?.bakiSales || 0)}
            </span>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {isToday ? "Today's Total Jama" : 'Total Jama'}
              </p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-brand-700">
                {loading && !s ? '—' : formatINR(s?.totalJama || 0)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ArrowDownLeft className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 border-t border-slate-100 pt-2.5 text-xs font-medium text-slate-500">
            {s?.jamaCount || 0} payment(s) collected
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {isToday ? "Today's Expenses" : 'Expenses'}
              </p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-amber-700">
                {loading && !s ? '—' : formatINR(s?.totalExpenses || 0)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Wallet className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 border-t border-slate-100 pt-2.5 text-xs font-medium text-slate-500">
            {s?.expenseCount || 0} expense entr{s?.expenseCount === 1 ? 'y' : 'ies'}
          </p>
        </div>

        <div className="card border-brand-200 bg-gradient-to-br from-brand-50 to-white p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-800">
                Net Cash in Hand
              </p>
              <p
                className={`mt-2 text-2xl font-bold tabular-nums ${
                  (s?.netCashInHand || 0) < 0 ? 'text-rose-700' : 'text-slate-900'
                }`}
              >
                {loading && !s ? '—' : formatINR(s?.netCashInHand || 0)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <IndianRupee className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 border-t border-brand-100 pt-2.5 text-xs font-medium text-brand-800/80">
            Cash Sales + Jama − Expenses
          </p>
        </div>
      </div>

      {/* Market Totals Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link
          href="/clients"
          className="card flex items-center gap-3 p-4 transition hover:border-slate-300"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
            <Users className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase text-slate-500">
              Total Market Baki
            </p>
            <p className="truncate text-sm font-bold tabular-nums text-rose-700">
              {formatINR(s?.totalMarketBaki || 0)}
            </p>
          </div>
        </Link>

        <Link
          href="/clients"
          className="card flex items-center gap-3 p-4 transition hover:border-slate-300"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
            <Package className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase text-slate-500">
              Pending Crates
            </p>
            <p className="truncate text-sm font-bold tabular-nums text-slate-900">
              {s?.totalMarketCrates || 0} crates
            </p>
          </div>
        </Link>

        <Link
          href="/bills"
          className="card flex items-center gap-3 p-4 transition hover:border-slate-300"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <ReceiptText className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase text-slate-500">
              Bills Made
            </p>
            <p className="truncate text-sm font-bold tabular-nums text-slate-900">
              {s?.totalBills || 0}{' '}
              <span className="text-xs font-normal text-slate-500">
                ({s?.cashBillCount || 0}C / {s?.bakiBillCount || 0}B /{' '}
                {s?.partialBillCount || 0}P)
              </span>
            </p>
          </div>
        </Link>

        <Link
          href="/items"
          className="card flex items-center gap-3 p-4 transition hover:border-slate-300"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <Sprout className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase text-slate-500">
              Sabzi Rates
            </p>
            <p className="truncate text-sm font-bold text-slate-900">
              Update Today&apos;s
            </p>
          </div>
        </Link>
      </div>

      {/* Item-Wise Sales Breakdown */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isToday ? "Today's Item-Wise Sales Breakdown" : 'Item-Wise Sales Breakdown'}
            </h2>
            <p className="text-xs text-slate-500">
              Vegetables sold on {formatDateDDMMYYYY(date)} grouped by item.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
            {data?.itemBreakdown?.length || 0} items
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">Vegetable / Item</th>
                <th className="px-4 py-3 text-right">Qty (Dagina)</th>
                <th className="px-4 py-3 text-right">Weight (kg)</th>
                <th className="px-5 py-3 text-right">Sales Amount (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!data || data.itemBreakdown.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-10 text-center text-sm text-slate-500"
                  >
                    No vegetable sales recorded for {formatDateDDMMYYYY(date)}.{' '}
                    <Link
                      href="/billing"
                      className="font-semibold text-brand-600 hover:underline"
                    >
                      Create your first bill →
                    </Link>
                  </td>
                </tr>
              ) : (
                data.itemBreakdown.map((row) => (
                  <tr key={row.itemName} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-semibold text-slate-900">
                      {row.itemName}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {formatQty(row.totalQty)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {formatWeight(row.totalWeight)}
                    </td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {formatINR(row.totalSales)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {data && data.itemBreakdown.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                  <td className="px-5 py-3">Total</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatQty(breakdownTotals.qty)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatWeight(breakdownTotals.weight)}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums">
                    {formatINR(breakdownTotals.sales)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Recent Bills & Jama Split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-slate-900">
              Bills ({formatDateDDMMYYYY(date)})
            </h2>
            <Link
              href="/bills"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {!data || data.recentBills.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-slate-500">
                No bills on this date.
              </p>
            ) : (
              data.recentBills.map((bill) => (
                <div
                  key={bill.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/60"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        #{bill.billNumber}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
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
                    <p className="truncate text-xs text-slate-500">
                      {bill.clientName}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <p className="text-sm font-bold tabular-nums text-slate-900">
                      {formatINR(bill.grandTotal)}
                    </p>
                    <button
                      type="button"
                      onClick={() => openBillPreview(bill.id)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      title="View / Print Bill"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-slate-900">
              Jama Collected ({formatDateDDMMYYYY(date)})
            </h2>
            <Link
              href="/clients"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
            >
              Client Khata <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {!data || data.recentJama.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-slate-500">
                No Jama payments collected on this date.
              </p>
            ) : (
              data.recentJama.map((j) => (
                <div
                  key={j.id}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {j.clientName}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {j.paymentMode || 'Cash'}
                      {j.notes ? ` • ${j.notes}` : ''}
                    </p>
                  </div>
                  <p className="text-sm font-bold tabular-nums text-brand-700">
                    +{formatINR(j.amount)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Quick Action Modals */}
      <JamaModal
        open={jamaOpen}
        onClose={() => setJamaOpen(false)}
        onSaved={() => loadDashboard(date)}
        clients={clients}
      />

      <ExpenseModal
        open={expenseOpen}
        onClose={() => setExpenseOpen(false)}
        onSaved={() => loadDashboard(date)}
      />

      <BillPreviewModal
        open={Boolean(previewBill)}
        bill={previewBill}
        onClose={() => setPreviewBill(null)}
      />
    </div>
  );
}
