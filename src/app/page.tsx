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
import { useLanguage } from '@/context/LanguageContext';
import {
  translatePaymentMode,
  translatePaymentStatus,
} from '@/lib/translations';

interface DashboardData {
  date: string;
  stats: {
    totalSales: number;
    cashSales: number;
    bakiSales: number;
    totalBills: number;
    cashBillCount: number;
    paidBillCount?: number;
    bakiBillCount: number;
    partialBillCount: number;
    totalJama: number;
    totalDiscount?: number;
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
  const { t } = useLanguage();
  const [date, setDate] = useState(getTodayISO());
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState<ClientDTO[]>([]);
  const [jamaOpen, setJamaOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [previewBill, setPreviewBill] = useState<FullBillViewDTO | null>(null);

  const loadDashboard = useCallback(
    async (targetDate: string) => {
      setLoading(true);
      try {
        const res = await fetch(`/api/dashboard?date=${targetDate}`, {
          cache: 'no-store',
        });
        if (!res.ok) throw new Error('Failed');
        const json = await res.json();
        setData(json);
      } catch {
        error(t('networkError'));
      } finally {
        setLoading(false);
      }
    },
    [error, t]
  );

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
      error(t('networkError'));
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
    <div className="space-y-5 overflow-x-hidden">
      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="hidden text-2xl font-bold tracking-tight text-slate-900 md:block">
            {t('dashTitle')}
          </h1>
          <p className="text-sm text-slate-500">
            {isToday ? t('dashSubtitleToday') : t('dashSubtitleDate')} •{' '}
            <span className="font-semibold text-slate-700">
              {formatDateDDMMYYYY(date)}
            </span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <div className="relative col-span-2 flex items-center sm:col-span-1">
            <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="input-base pl-9 pr-3 text-sm font-medium sm:w-auto"
              aria-label={t('date')}
            />
          </div>
          <Link href="/billing" className="btn-primary col-span-2 sm:col-span-1">
            <Plus className="h-4 w-4" />
            {t('navNewBill')}
          </Link>
          <button type="button" onClick={openJama} className="btn-secondary">
            <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
            {t('addJama')}
          </button>
          <button
            type="button"
            onClick={() => setExpenseOpen(true)}
            className="btn-secondary"
          >
            <Wallet className="h-4 w-4 text-amber-600" />
            {t('addExpense')}
          </button>
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="card p-3.5 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {isToday ? t('todayTotalSales') : t('totalSales')}
              </p>
              <p className="mt-1.5 truncate text-lg font-bold tabular-nums text-slate-900 sm:text-2xl">
                {loading && !s ? '—' : formatINR(s?.totalSales || 0)}
              </p>
            </div>
            <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 sm:flex">
              <TrendingUp className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-2.5 flex flex-col gap-0.5 border-t border-slate-100 pt-2 text-[11px] font-medium sm:flex-row sm:flex-wrap sm:gap-x-3 sm:text-xs">
            <span className="text-emerald-700">
              {t('statusCash')}: {formatINR(s?.cashSales || 0)}
            </span>
            <span className="text-red-600">
              {t('statusBaki')}: {formatINR(s?.bakiSales || 0)}
            </span>
          </div>
        </div>

        <div className="card p-3.5 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {isToday ? t('todayTotalJama') : t('totalJama')}
              </p>
              <p className="mt-1.5 truncate text-lg font-bold tabular-nums text-emerald-700 sm:text-2xl">
                {loading && !s ? '—' : formatINR(s?.totalJama || 0)}
              </p>
            </div>
            <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 sm:flex">
              <ArrowDownLeft className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 border-t border-slate-100 pt-2 text-[11px] font-medium text-slate-500 sm:text-xs">
            {s?.jamaCount || 0} {t('paymentsCollected')}
            {(s?.totalDiscount || 0) > 0 && (
              <span className="mt-0.5 block font-semibold text-amber-700">
                {t('discountShort')}: {formatINR(s?.totalDiscount || 0)}
              </span>
            )}
          </p>
        </div>

        <div className="card p-3.5 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {isToday ? t('todayExpenses') : t('navExpenses')}
              </p>
              <p className="mt-1.5 truncate text-lg font-bold tabular-nums text-amber-700 sm:text-2xl">
                {loading && !s ? '—' : formatINR(s?.totalExpenses || 0)}
              </p>
            </div>
            <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 sm:flex">
              <Wallet className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 border-t border-slate-100 pt-2 text-[11px] font-medium text-slate-500 sm:text-xs">
            {s?.expenseCount || 0} {t('expenseEntries')}
          </p>
        </div>

        <div className="card border-brand-200 bg-gradient-to-br from-brand-50 to-white p-3.5 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-800">
                {t('netCashInHand')}
              </p>
              <p
                className={`mt-1.5 truncate text-lg font-bold tabular-nums sm:text-2xl ${
                  (s?.netCashInHand || 0) < 0 ? 'text-red-700' : 'text-slate-900'
                }`}
              >
                {loading && !s ? '—' : formatINR(s?.netCashInHand || 0)}
              </p>
            </div>
            <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm sm:flex">
              <IndianRupee className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 border-t border-brand-100 pt-2 text-[11px] font-medium text-brand-800/80 sm:text-xs">
            {t('netCashFormula')}
          </p>
        </div>
      </div>

      {/* Market Totals Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link
          href="/clients"
          className="card flex min-h-[64px] items-center gap-3 p-3.5 transition hover:border-slate-300"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
            <Users className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase text-slate-500">
              {t('totalMarketBaki')}
            </p>
            <p className="truncate text-sm font-bold tabular-nums text-red-700">
              {formatINR(s?.totalMarketBaki || 0)}
            </p>
          </div>
        </Link>

        <Link
          href="/clients"
          className="card flex min-h-[64px] items-center gap-3 p-3.5 transition hover:border-slate-300"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
            <Package className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase text-slate-500">
              {t('pendingCrates')}
            </p>
            <p className="truncate text-sm font-bold tabular-nums text-slate-900">
              {s?.totalMarketCrates || 0} {t('cratesUnit')}
            </p>
          </div>
        </Link>

        <Link
          href="/bills"
          className="card flex min-h-[64px] items-center gap-3 p-3.5 transition hover:border-slate-300"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <ReceiptText className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase text-slate-500">
              {t('billsMade')}
            </p>
            <p className="truncate text-sm font-bold tabular-nums text-slate-900">
              {s?.totalBills || 0}{' '}
              <span className="text-[11px] font-normal text-slate-500">
                ({s?.cashBillCount || 0}C/{s?.bakiBillCount || 0}B/
                {s?.partialBillCount || 0}P)
              </span>
            </p>
          </div>
        </Link>

        <Link
          href="/items"
          className="card flex min-h-[64px] items-center gap-3 p-3.5 transition hover:border-slate-300"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <Sprout className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase text-slate-500">
              {t('sabziRates')}
            </p>
            <p className="truncate text-sm font-bold text-slate-900">
              {t('updateTodays')}
            </p>
          </div>
        </Link>
      </div>

      {/* Item-Wise Sales Breakdown (Desktop table + Mobile cards) */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 sm:text-base">
              {isToday ? t('itemWiseSalesToday') : t('itemWiseSales')}
            </h2>
            <p className="text-xs text-slate-500">
              {t('itemWiseSubtitle')} {formatDateDDMMYYYY(date)}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
            {data?.itemBreakdown?.length || 0} {t('itemsCount')}
          </span>
        </div>

        {/* Mobile Cards (< md) */}
        <div className="divide-y divide-slate-100 md:hidden">
          {!data || data.itemBreakdown.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-slate-500">
              <p>{t('noSalesForDate')}</p>
              <Link
                href="/billing"
                className="mt-2 inline-block font-semibold text-brand-600 hover:underline"
              >
                {t('createFirstBill')}
              </Link>
            </div>
          ) : (
            <>
              {data.itemBreakdown.map((row) => (
                <div
                  key={row.itemName}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {row.itemName}
                    </p>
                    <p className="mt-0.5 text-xs tabular-nums text-slate-500">
                      {t('qty')}: {formatQty(row.totalQty)} • {t('weight')}:{' '}
                      {formatWeight(row.totalWeight)} kg
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-bold tabular-nums text-slate-900">
                    {formatINR(row.totalSales)}
                  </p>
                </div>
              ))}
              <div className="flex items-center justify-between bg-slate-50 px-4 py-3 text-sm font-bold text-slate-900">
                <span>
                  {t('total')} ({formatWeight(breakdownTotals.weight)} kg)
                </span>
                <span className="tabular-nums">
                  {formatINR(breakdownTotals.sales)}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Desktop Table (md+) */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">{t('itemParticulars')}</th>
                <th className="px-4 py-3 text-right">{t('qtyDagina')}</th>
                <th className="px-4 py-3 text-right">{t('weightKg')}</th>
                <th className="px-5 py-3 text-right">{t('amountRs')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!data || data.itemBreakdown.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-10 text-center text-sm text-slate-500"
                  >
                    {t('noSalesForDate')}{' '}
                    <Link
                      href="/billing"
                      className="font-semibold text-brand-600 hover:underline"
                    >
                      {t('createFirstBill')}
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
                  <td className="px-5 py-3">{t('total')}</td>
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
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
            <h2 className="text-sm font-bold text-slate-900">
              {t('bills')} ({formatDateDDMMYYYY(date)})
            </h2>
            <Link
              href="/bills"
              className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
            >
              {t('viewAll')} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {!data || data.recentBills.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-slate-500">
                {t('noBillsOnDate')}
              </p>
            ) : (
              data.recentBills.map((bill) => (
                <div
                  key={bill.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/60 sm:px-5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        #{bill.billNumber}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          bill.paymentStatus.toUpperCase() === 'CASH'
                            ? 'bg-emerald-100 text-emerald-800'
                            : bill.paymentStatus.toUpperCase() === 'PAID'
                            ? 'bg-teal-100 text-teal-800'
                            : bill.paymentStatus.toUpperCase() === 'BAKI'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {translatePaymentStatus(bill.paymentStatus, t)}
                      </span>
                    </div>
                    <p className="truncate text-xs text-slate-500">
                      {bill.clientName}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold tabular-nums text-slate-900">
                      {formatINR(bill.grandTotal)}
                    </p>
                    <button
                      type="button"
                      onClick={() => openBillPreview(bill.id)}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 md:h-8 md:w-8"
                      title={t('viewPrint')}
                    >
                      <Printer className="h-4 w-4 md:h-3.5 md:w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
            <h2 className="text-sm font-bold text-slate-900">
              {t('jamaCollected')} ({formatDateDDMMYYYY(date)})
            </h2>
            <Link
              href="/clients"
              className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
            >
              {t('clientKhata')} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {!data || data.recentJama.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-slate-500">
                {t('noJamaOnDate')}
              </p>
            ) : (
              data.recentJama.map((j) => (
                <div
                  key={j.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {j.clientName}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {translatePaymentMode(j.paymentMode || 'Cash', t)}
                      {j.notes ? ` • ${j.notes}` : ''}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-bold tabular-nums text-emerald-700">
                    +{formatINR(j.amount)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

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
