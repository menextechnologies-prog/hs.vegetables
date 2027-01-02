'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Plus,
  TrendingUp,
  ArrowDown,
  ArrowUp,
  ArrowDownLeft,
  Wallet,
  Box,
  Users,
  FileText,
  Printer,
  Calendar,
  ChevronDown,
  ArrowRight,
  ChevronRight,
  Sprout,
  Coins,
  PackageOpen,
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
import { useTopBar } from '@/context/TopBarContext';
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
  weeklySales?: Array<{
    date: string;
    totalSales: number;
    billCount: number;
  }>;
}

const GU_WEEKDAYS = ['રવિ', 'સોમ', 'મંગળ', 'બુધ', 'ગુરુ', 'શુક્ર', 'શનિ'];
const EN_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getWeekdayShort(iso: string, lang: 'en' | 'gu'): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const dt = new Date(
    Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10))
  );
  const idx = dt.getUTCDay();
  return lang === 'gu' ? GU_WEEKDAYS[idx] : EN_WEEKDAYS[idx];
}

function formatAxisTick(value: number): string {
  if (value <= 0) return '0';
  if (value >= 100000) {
    const l = value / 100000;
    return `${Number.isInteger(l) ? l : l.toFixed(1)}L`;
  }
  if (value >= 1000) {
    const k = value / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return String(Math.round(value));
}

function computeNiceMax(maxVal: number): number {
  if (maxVal <= 0) return 20000;
  const rawStep = maxVal / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  let niceFactor = 1;
  if (normalized <= 1) niceFactor = 1;
  else if (normalized <= 2) niceFactor = 2;
  else if (normalized <= 2.5) niceFactor = 2.5;
  else if (normalized <= 5) niceFactor = 5;
  else niceFactor = 10;
  return Math.max(niceFactor * magnitude * 4, Math.ceil(maxVal / (niceFactor * magnitude)) * (niceFactor * magnitude));
}

function formatDateHyphen(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return formatDateDDMMYYYY(iso);
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function formatCompactINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

const GU_MONTHS = [
  'જાન્યુઆરી',
  'ફેબ્રુઆરી',
  'માર્ચ',
  'એપ્રિલ',
  'મે',
  'જૂન',
  'જુલાઈ',
  'ઓગસ્ટ',
  'સપ્ટેમ્બર',
  'ઓક્ટોબર',
  'નવેમ્બર',
  'ડિસેમ્બર',
];

const EN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatLongDate(iso: string, lang: 'en' | 'gu'): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return formatDateDDMMYYYY(iso);
  const monthIdx = Math.max(0, Math.min(11, parseInt(m[2], 10) - 1));
  const monthName = lang === 'gu' ? GU_MONTHS[monthIdx] : EN_MONTHS[monthIdx];
  return `${m[3]} ${monthName}, ${m[1]}`;
}

export default function DashboardPage() {
  const { error } = useToast();
  const { lang, t } = useLanguage();
  const { setActions } = useTopBar();
  const [date, setDate] = useState(getTodayISO());
  const [weekOffset, setWeekOffset] = useState<0 | 1>(0);
  const [selectedBarIdx, setSelectedBarIdx] = useState<number>(6);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState<ClientDTO[]>([]);
  const [jamaOpen, setJamaOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [previewBill, setPreviewBill] = useState<FullBillViewDTO | null>(null);

  const loadDashboard = useCallback(
    async (targetDate: string, targetWeekOffset: number = 0) => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/dashboard?date=${targetDate}&weekOffset=${targetWeekOffset}`,
          {
            cache: 'no-store',
          }
        );
        if (!res.ok) throw new Error('Failed');
        const json = await res.json();
        setData(json);
        // Auto-select the day with highest sales (or latest day if all 0)
        const ws: Array<{ totalSales: number }> = json.weeklySales || [];
        if (ws.length > 0) {
          let bestIdx = ws.length - 1;
          let bestVal = ws[ws.length - 1].totalSales;
          for (let i = 0; i < ws.length; i++) {
            if (ws[i].totalSales > bestVal) {
              bestVal = ws[i].totalSales;
              bestIdx = i;
            }
          }
          setSelectedBarIdx(bestIdx);
        }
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
    loadDashboard(date, weekOffset);
  }, [date, weekOffset, loadDashboard]);

  const openJama = useCallback(async () => {
    await loadClients();
    setJamaOpen(true);
  }, [loadClients]);

  // Inject Date Picker + Action Pills into Desktop Top Bar (exact mockup layout)
  useEffect(() => {
    setActions(
      <div className="flex items-center gap-2">
        <div className="relative flex items-center">
          <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-slate-500" />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-label={t('date')}
            className="h-10 cursor-pointer rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <Link
          href="/billing"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1E9B4B] to-[#15803D] px-4 text-sm font-semibold text-white shadow-sm transition hover:brightness-105"
        >
          <Plus className="h-4 w-4" />
          {t('navNewBill')}
        </Link>

        <button
          type="button"
          onClick={openJama}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50/60 hover:text-emerald-800"
        >
          <ArrowDown className="h-4 w-4 text-emerald-600" />
          {t('addJama')}
        </button>

        <button
          type="button"
          onClick={() => setExpenseOpen(true)}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-amber-200/80 bg-[#FFF8EE] px-3.5 text-sm font-semibold text-amber-900 transition hover:bg-amber-100/70"
        >
          <ArrowUp className="h-4 w-4 text-amber-600" />
          {t('addExpense')}
        </button>
      </div>
    );
    return () => setActions(null);
  }, [date, setActions, t, openJama]);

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
  const weeklySales = data?.weeklySales || [];
  const maxWeeklySale = weeklySales.reduce(
    (m, d) => (d.totalSales > m ? d.totalSales : m),
    0
  );
  const chartMax = computeNiceMax(maxWeeklySale);
  const yTicks = [1, 0.75, 0.5, 0.25, 0].map((r) => Math.round(chartMax * r));
  const activeBarIdx =
    selectedBarIdx >= 0 && selectedBarIdx < weeklySales.length
      ? selectedBarIdx
      : Math.max(0, weeklySales.length - 1);

  const breakdownTotals = (data?.itemBreakdown || []).reduce(
    (acc, row) => ({
      qty: acc.qty + row.totalQty,
      weight: acc.weight + row.totalWeight,
      sales: acc.sales + row.totalSales,
    }),
    { qty: 0, weight: 0, sales: 0 }
  );

  return (
    <div className="relative overflow-x-hidden">
      {/* Subtle botanical vegetable watermark sketch in top-right (desktop) */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 right-2 hidden h-28 w-56 text-emerald-800/[0.11] md:block"
        viewBox="0 0 260 120"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Tomato outline */}
        <circle cx="52" cy="70" r="28" />
        <path d="M52 42c-4-6-10-8-14-6m14 6c4-6 10-8 14-6m-14 6v-9m-6 13c-6 4-8 12-6 18" />
        <path d="M35 60c-3 6-3 14 0 20" />
        {/* Onion outline */}
        <path d="M126 30c4 10 22 22 22 44a22 22 0 1 1-44 0c0-22 18-34 22-44z" />
        <path d="M126 32c-4 14-10 28-10 44 0 9 3 16 10 20m0-64c4 14 10 28 10 44 0 9-3 16-10 20m0-64v64" />
        {/* Leaf sprigs */}
        <path d="M188 92c8-24 22-48 40-62m-24 38c-12-4-20-14-18-26 12 2 20 12 18 26zm12-18c10-2 20 4 24 14-10 4-20 0-24-14zm-22 28c10 4 22 2 28-8-10-4-22-2-28 8z" />
      </svg>

      {/* Inline Heading + Mobile Date Picker Row */}
      <div className="relative z-10">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className="mt-0.5 hidden h-11 w-1.5 shrink-0 rounded-full bg-gradient-to-b from-[#0E5128] to-[#16A34A] md:block" />
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-[22px] font-bold leading-tight tracking-tight text-slate-900 sm:text-2xl md:text-[26px] md:font-extrabold">
                {t('dashTitle')}
                <span className="ml-1.5 md:hidden" aria-hidden="true">
                  👋
                </span>
              </h1>
              <p className="mt-0.5 truncate text-xs font-medium text-slate-500 sm:text-sm sm:text-slate-600">
                {isToday ? t('dashSubtitleToday') : t('dashSubtitleDate')}
                <span className="hidden sm:inline">
                  {' '}
                  •{' '}
                  <span className="font-semibold text-slate-700">
                    {formatLongDate(date, lang)}
                  </span>
                </span>
              </p>
            </div>
          </div>

          {/* Mobile Inline Date Picker beside Heading */}
          <label className="relative inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 shadow-sm transition active:bg-slate-50 sm:text-sm md:hidden">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-500 sm:h-4 sm:w-4" />
            <span className="tabular-nums">{formatDateHyphen(date)}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label={t('date')}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
        </div>

        {/* Mobile Quick Action Buttons Row (tight 14px below heading row) */}
        <div className="mt-3.5 grid grid-cols-3 gap-2 md:hidden">
          <Link
            href="/billing"
            className="inline-flex min-h-[42px] items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#0E5A2B] to-[#16803C] px-1.5 py-2 text-xs font-semibold text-white shadow-sm transition active:scale-[0.98] sm:px-2.5"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{t('navNewBill')}</span>
          </Link>
          <button
            type="button"
            onClick={openJama}
            className="inline-flex min-h-[42px] items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-emerald-200/80 bg-[#F3FBF5] px-1.5 py-2 text-xs font-semibold text-emerald-900 shadow-sm transition active:bg-emerald-100/70 sm:px-2.5"
          >
            <ArrowDown className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span className="truncate">{t('addJama')}</span>
          </button>
          <button
            type="button"
            onClick={() => setExpenseOpen(true)}
            className="inline-flex min-h-[42px] items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-amber-200/80 bg-[#FFF8EE] px-1.5 py-2 text-xs font-semibold text-amber-900 shadow-sm transition active:bg-amber-100/70 sm:px-2.5"
          >
            <ArrowUp className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span className="truncate">{t('addExpense')}</span>
          </button>
        </div>
      </div>

      {/* 4 Pastel-Tinted Primary KPI Cards */}
      <div className="relative z-10 mt-4 grid grid-cols-2 gap-3 sm:mt-5 lg:grid-cols-4 lg:gap-4">
        {/* 1. Today's Total Sales (Mint Green + Sparkline) */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-[#F3FBF5] via-[#F7FCF8] to-[#E5F6E9] p-3.5 shadow-[0_2px_10px_rgba(16,185,129,0.06)] sm:p-5">
          {/* Subtle curved sparkline decoration */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute -right-1 top-1/2 hidden h-14 w-24 -translate-y-1/2 opacity-70 sm:block"
            viewBox="0 0 100 50"
            fill="none"
          >
            <path
              d="M0 40 C 18 38, 25 22, 42 26 C 60 30, 68 12, 100 6"
              stroke="#16A34A"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M0 40 C 18 38, 25 22, 42 26 C 60 30, 68 12, 100 6 L100 50 L0 50 Z"
              fill="url(#salesSparkFill)"
            />
            <defs>
              <linearGradient id="salesSparkFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#16A34A" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#16A34A" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>

          <div className="relative z-10 flex flex-col items-start gap-2 sm:flex-row sm:gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100/90 text-emerald-700 sm:h-11 sm:w-11">
              <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-600 sm:text-xs">
                {isToday ? t('todayTotalSales') : t('totalSales')}
              </p>
              <p className="mt-0.5 truncate text-[19px] font-extrabold tabular-nums text-slate-900 sm:mt-1 sm:text-[23px]">
                {loading && !s ? '—' : formatINR(s?.totalSales || 0)}
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-semibold sm:mt-3 sm:gap-x-2.5 sm:text-xs">
            <span className="text-emerald-800">
              {t('statusCash')}: {formatINR(s?.cashSales || 0)}
            </span>
            <span className="hidden h-3 w-px bg-emerald-300/80 sm:inline-block" />
            <span className="text-red-600">
              {t('statusBaki')}: {formatINR(s?.bakiSales || 0)}
            </span>
          </div>
        </div>

        {/* 2. Today's Total Jama (Soft Sky Blue) */}
        <div className="flex flex-col justify-between rounded-2xl border border-blue-200/70 bg-gradient-to-br from-[#F2F8FF] to-[#E6F1FE] p-3.5 shadow-[0_2px_10px_rgba(37,99,235,0.06)] sm:p-5">
          <div className="flex flex-col items-start gap-2 sm:flex-row sm:gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100/90 text-blue-600 sm:h-11 sm:w-11">
              <ArrowDown className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-600 sm:text-xs">
                {isToday ? t('todayTotalJama') : t('totalJama')}
              </p>
              <p className="mt-0.5 truncate text-[19px] font-extrabold tabular-nums text-slate-900 sm:mt-1 sm:text-[23px]">
                {loading && !s ? '—' : formatINR(s?.totalJama || 0)}
              </p>
            </div>
          </div>

          <div className="mt-2.5 text-[10.5px] font-medium text-slate-600 sm:mt-3 sm:text-xs">
            <span>
              {s?.jamaCount || 0} {t('paymentsCollected')}
            </span>
            {(s?.totalDiscount || 0) > 0 && (
              <span className="ml-2 font-semibold text-amber-700">
                • {t('discountShort')}: {formatINR(s?.totalDiscount || 0)}
              </span>
            )}
          </div>
        </div>

        {/* 3. Today's Expenses (Soft Warm Peach / Cream) */}
        <div className="flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-gradient-to-br from-[#FFF9F0] to-[#FEF0DA] p-3.5 shadow-[0_2px_10px_rgba(217,119,6,0.06)] sm:p-5">
          <div className="flex flex-col items-start gap-2 sm:flex-row sm:gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100/90 text-amber-700 sm:h-11 sm:w-11">
              <Wallet className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-600 sm:text-xs">
                {isToday ? t('todayExpenses') : t('navExpenses')}
              </p>
              <p className="mt-0.5 truncate text-[19px] font-extrabold tabular-nums text-amber-900 sm:mt-1 sm:text-[23px]">
                {loading && !s ? '—' : formatINR(s?.totalExpenses || 0)}
              </p>
            </div>
          </div>

          <p className="mt-2.5 text-[10.5px] font-medium text-slate-600 sm:mt-3 sm:text-xs">
            {s?.expenseCount || 0} {t('expenseEntries')}
          </p>
        </div>

        {/* 4. Net Cash in Hand (Soft Lavender-Violet) */}
        <div className="flex flex-col justify-between rounded-2xl border border-violet-200/75 bg-gradient-to-br from-[#F7F4FF] to-[#EDE7FE] p-3.5 shadow-[0_2px_10px_rgba(124,58,237,0.06)] sm:p-5">
          <div className="flex flex-col items-start gap-2 sm:flex-row sm:gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100/90 text-violet-600 sm:h-11 sm:w-11">
              <Coins className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-600 sm:text-xs">
                {t('netCashInHand')}
              </p>
              <p
                className={`mt-0.5 truncate text-[19px] font-extrabold tabular-nums sm:mt-1 sm:text-[23px] ${
                  (s?.netCashInHand || 0) < 0
                    ? 'text-red-700'
                    : 'text-slate-900'
                }`}
              >
                {loading && !s ? '—' : formatINR(s?.netCashInHand || 0)}
              </p>
            </div>
          </div>

          <p className="mt-2.5 text-[10.5px] font-medium text-slate-600 sm:mt-3 sm:text-xs">
            {t('netCashFormula')}
          </p>
        </div>
      </div>

      {/* Quick Stat Pills (Mobile: Full-width Pink Market Baki + 2 compact pills; Desktop: 4-col row) */}
      <div className="relative z-10 mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 lg:grid-cols-4 lg:gap-3">
        <Link
          href="/clients"
          className="group col-span-2 flex items-center justify-between gap-2.5 rounded-2xl border border-red-200/70 bg-gradient-to-r from-[#FFF5F5] to-[#FEECEC] px-4 py-3 shadow-[0_1px_4px_rgba(220,38,38,0.06)] transition hover:border-red-300 hover:shadow-md lg:col-span-1 lg:border-slate-200/80 lg:bg-none lg:bg-white lg:p-3.5 lg:shadow-[0_1px_4px_rgba(15,23,42,0.04)]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/85 text-red-500 shadow-sm lg:bg-red-50 lg:shadow-none">
              <Users className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11.5px] font-semibold text-slate-600 sm:text-xs lg:font-medium lg:text-slate-500">
                {t('totalMarketBaki')}
              </p>
              <p className="truncate text-lg font-extrabold tabular-nums text-red-700 lg:text-base">
                {formatINR(s?.totalMarketBaki || 0)}
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-red-400 transition group-hover:translate-x-0.5 lg:h-4 lg:w-4 lg:text-slate-400 lg:group-hover:text-slate-700" />
        </Link>

        <Link
          href="/clients"
          className="group flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-3 py-3 shadow-[0_1px_4px_rgba(15,23,42,0.04)] transition hover:border-blue-200 hover:shadow-md sm:px-4"
        >
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 sm:h-10 sm:w-10">
              <Box className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[10.5px] font-medium text-slate-500 sm:text-xs">
                {t('pendingCrates')}
              </p>
              <p className="truncate text-[13.5px] font-extrabold tabular-nums text-slate-900 sm:text-base">
                {s?.totalMarketCrates || 0} {t('cratesUnit')}
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-700" />
        </Link>

        <Link
          href="/bills"
          className="group flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-3 py-3 shadow-[0_1px_4px_rgba(15,23,42,0.04)] transition hover:border-slate-300 hover:shadow-md sm:px-4"
        >
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 sm:h-10 sm:w-10">
              <FileText className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[10.5px] font-medium text-slate-500 sm:text-xs">
                {t('billsMade')}
              </p>
              <p className="truncate text-[13.5px] font-extrabold tabular-nums text-slate-900 sm:text-base">
                {s?.totalBills || 0}{' '}
                <span className="text-[10px] font-medium text-slate-500 sm:text-[11px]">
                  ({s?.cashBillCount || 0}C/{s?.bakiBillCount || 0}B/
                  {s?.partialBillCount || 0}P)
                </span>
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-700" />
        </Link>

        <Link
          href="/items"
          className="group hidden items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-[0_1px_4px_rgba(15,23,42,0.04)] transition hover:border-emerald-200 hover:shadow-md sm:px-4 lg:flex"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Sprout className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-slate-500 sm:text-xs">
                {t('sabziRates')}
              </p>
              <p className="truncate text-sm font-extrabold text-emerald-700 sm:text-base">
                {t('updateTodays')}
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-700" />
        </Link>
      </div>

      {/* Item-Wise Sales Breakdown Card */}
      <div className="relative z-10 mt-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.04)] sm:mt-5">
        <div className="flex items-center justify-between gap-2 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Box className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-slate-900 sm:text-[17px]">
                {isToday ? t('itemWiseSalesToday') : t('itemWiseSales')}
              </h2>
              <p className="text-xs text-slate-500">
                {t('itemWiseSubtitle')} {formatDateDDMMYYYY(date)}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
            {data?.itemBreakdown?.length || 0} {t('itemsCount')}
          </span>
        </div>

        {/* Mobile Cards (< md) with Sage-Green Column Header Strip */}
        <div className="px-3 pb-3.5 md:hidden">
          <div className="overflow-hidden rounded-xl border border-emerald-100">
            <div className="grid grid-cols-[1.5fr_0.7fr_0.85fr_0.95fr] items-center gap-1 bg-[#EAF6EC] px-3 py-2 text-[10.5px] font-bold text-emerald-950">
              <span className="truncate">{t('itemParticulars')}</span>
              <span className="text-right">{t('qty')}</span>
              <span className="text-right">{t('weight')}</span>
              <span className="text-right">{t('amount')}</span>
            </div>

            {!data || data.itemBreakdown.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-7 text-center">
                <PackageOpen className="mb-2 h-10 w-10 text-slate-300 stroke-[1.5]" />
                <p className="text-xs font-medium text-slate-500">
                  {t('noSalesForDate')}
                </p>
                <Link
                  href="/billing"
                  className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-emerald-500 bg-white px-4 py-1.5 text-xs font-bold text-emerald-700 shadow-sm transition active:bg-emerald-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('createFirstBill').replace(/\s*→$/, '')}
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.itemBreakdown.map((row) => (
                  <div
                    key={row.itemName}
                    className="grid grid-cols-[1.5fr_0.7fr_0.85fr_0.95fr] items-center gap-1 px-3 py-2.5 text-xs"
                  >
                    <span className="truncate font-semibold text-slate-900">
                      {row.itemName}
                    </span>
                    <span className="text-right tabular-nums text-slate-700">
                      {formatQty(row.totalQty)}
                    </span>
                    <span className="text-right tabular-nums text-slate-700">
                      {formatWeight(row.totalWeight)}
                    </span>
                    <span className="text-right font-bold tabular-nums text-slate-900">
                      {formatINR(row.totalSales)}
                    </span>
                  </div>
                ))}
                <div className="grid grid-cols-[1.5fr_0.7fr_0.85fr_0.95fr] items-center gap-1 border-t border-emerald-200 bg-[#EAF6EC] px-3 py-2.5 text-xs font-bold text-emerald-950">
                  <span>{t('total')}</span>
                  <span className="text-right tabular-nums">
                    {formatQty(breakdownTotals.qty)}
                  </span>
                  <span className="text-right tabular-nums">
                    {formatWeight(breakdownTotals.weight)}
                  </span>
                  <span className="text-right tabular-nums">
                    {formatINR(breakdownTotals.sales)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Desktop Table (md+) */}
        <div className="hidden px-5 pb-5 md:block">
          <div className="overflow-hidden rounded-xl border border-emerald-100">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-[#EAF6EC] text-xs font-bold text-emerald-950">
                  <th className="px-4 py-2.5">{t('itemParticulars')}</th>
                  <th className="px-4 py-2.5 text-right">{t('qtyDagina')}</th>
                  <th className="px-4 py-2.5 text-right">{t('weightKg')}</th>
                  <th className="px-4 py-2.5 text-right">{t('amountRs')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {!data || data.itemBreakdown.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center">
                      <div className="flex flex-col items-center justify-center">
                        <PackageOpen className="mb-2 h-11 w-11 text-slate-300 stroke-[1.5]" />
                        <p className="text-sm font-medium text-slate-500">
                          {t('noSalesForDate')}
                        </p>
                        <Link
                          href="/billing"
                          className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-emerald-600/70 bg-white px-4 py-2 text-sm font-semibold text-emerald-700 shadow-sm transition hover:bg-emerald-50"
                        >
                          <Plus className="h-4 w-4" />
                          {t('createFirstBill').replace(/\s*→$/, '')}
                        </Link>
                      </div>
                    </td>
                  </tr>
                ) : (
                  data.itemBreakdown.map((row) => (
                    <tr key={row.itemName} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {row.itemName}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                        {formatQty(row.totalQty)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                        {formatWeight(row.totalWeight)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                        {formatINR(row.totalSales)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {data && data.itemBreakdown.length > 0 && (
                <tfoot>
                  <tr className="border-t border-emerald-200 bg-[#EAF6EC] font-bold text-emerald-950">
                    <td className="px-4 py-2.5">{t('total')}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formatQty(breakdownTotals.qty)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formatWeight(breakdownTotals.weight)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formatINR(breakdownTotals.sales)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>

      {/* Real 7-Day Sales Bar Chart Card */}
      <div className="relative z-10 mt-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)] sm:mt-5 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-bold text-slate-900 sm:text-[17px]">
            {t('sevenDaySales')}
          </h2>
          <button
            type="button"
            onClick={() => setWeekOffset((prev) => (prev === 0 ? 1 : 0))}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 active:bg-slate-200"
          >
            <span>{weekOffset === 0 ? t('thisWeek') : t('lastWeek')}</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>
        </div>

        <div className="mt-5 flex gap-2">
          {/* Y-Axis Scale */}
          <div className="flex h-[156px] w-9 shrink-0 flex-col justify-between pb-6 text-right text-[10.5px] font-medium tabular-nums text-slate-400">
            {yTicks.map((tick) => (
              <span key={tick} className="leading-none">
                {formatAxisTick(tick)}
              </span>
            ))}
          </div>

          {/* Chart Grid & Bars */}
          <div className="relative flex-1">
            {/* Horizontal dashed grid lines */}
            <div className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
              {yTicks.map((tick) => (
                <div
                  key={tick}
                  className="w-full border-t border-dashed border-slate-200/80"
                />
              ))}
            </div>

            <div className="relative z-10 grid h-[156px] grid-cols-7 items-end gap-1.5 sm:gap-3">
              {(weeklySales.length === 7
                ? weeklySales
                : Array.from({ length: 7 }, (_, i) => ({
                    date: String(i),
                    totalSales: 0,
                    billCount: 0,
                  }))
              ).map((day, idx) => {
                const isSelected = idx === activeBarIdx;
                const pct =
                  chartMax > 0
                    ? Math.round((day.totalSales / chartMax) * 100)
                    : 0;
                const barHeightPct =
                  day.totalSales > 0 ? Math.max(8, Math.min(100, pct)) : 3;

                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => setSelectedBarIdx(idx)}
                    className="group flex h-full flex-col items-center justify-end focus:outline-none"
                    aria-label={`${formatDateDDMMYYYY(day.date)}: ${formatINR(day.totalSales)}`}
                  >
                    <div className="relative flex h-[132px] w-full items-end justify-center">
                      {isSelected && (
                        <span
                          className={`absolute z-20 whitespace-nowrap rounded-full bg-[#0E6B30] px-2 py-0.5 text-[10px] font-bold tabular-nums text-white shadow-sm ${
                            idx === 0
                              ? 'left-0'
                              : idx === 6
                              ? 'right-0'
                              : 'left-1/2 -translate-x-1/2'
                          }`}
                          style={{
                            bottom: `calc(${Math.min(barHeightPct, 82)}% + 6px)`,
                          }}
                        >
                          {formatCompactINR(day.totalSales)}
                        </span>
                      )}
                      <span
                        className={`w-full max-w-[26px] rounded-t-md transition-all duration-300 sm:max-w-[34px] ${
                          isSelected
                            ? 'bg-gradient-to-b from-[#16A34A] to-[#0B5A27] shadow-sm'
                            : day.totalSales > 0
                            ? 'bg-[#9BD8A7] group-hover:bg-[#6BC47D]'
                            : 'bg-slate-200/80'
                        }`}
                        style={{ height: `${barHeightPct}%` }}
                      />
                    </div>
                    <span
                      className={`mt-1.5 text-[10.5px] leading-none ${
                        isSelected
                          ? 'font-bold text-[#0E5A2B]'
                          : 'font-medium text-slate-500'
                      }`}
                    >
                      {weeklySales.length === 7
                        ? getWeekdayShort(day.date, lang)
                        : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Compact Split Summary Pills (Matching Mockup Panel 3) */}
      <div className="relative z-10 mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 md:hidden">
        <Link
          href="/bills"
          className="flex items-center gap-2.5 rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-[#F2FAF4] to-[#E6F5EA] p-3 shadow-[0_1px_4px_rgba(16,185,129,0.06)] active:bg-emerald-100/70"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <FileText className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[10.5px] font-semibold text-slate-600">
              {t('bills')} ({formatDateDDMMYYYY(date)})
            </p>
            <p className="truncate text-[13.5px] font-extrabold tabular-nums text-slate-900">
              {s?.totalBills || 0} {t('billsCountUnit')}
            </p>
          </div>
        </Link>

        <Link
          href="/clients"
          className="flex items-center gap-2.5 rounded-2xl border border-violet-200/75 bg-gradient-to-br from-[#F6F3FF] to-[#ECE6FE] p-3 shadow-[0_1px_4px_rgba(124,58,237,0.06)] active:bg-violet-100/70"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
            <ArrowDown className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[10.5px] font-semibold text-slate-600">
              {t('jamaCollected')}
            </p>
            <p className="truncate text-[13.5px] font-extrabold tabular-nums text-slate-900">
              {formatINR(s?.totalJama || 0)}
            </p>
          </div>
        </Link>
      </div>

      {/* Bottom 2-Column Split: Bills & Jama Collected (Always shown on desktop; shown on mobile when entries exist) */}
      <div
        className={`relative z-10 mt-4 grid-cols-1 gap-4 sm:mt-5 lg:grid-cols-2 lg:gap-5 ${
          (data?.recentBills?.length || 0) > 0 ||
          (data?.recentJama?.length || 0) > 0
            ? 'grid'
            : 'hidden md:grid'
        }`}
      >
        {/* Bills Card */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                {t('bills')} ({formatDateDDMMYYYY(date)})
              </h2>
            </div>
            <Link
              href="/bills"
              className="inline-flex min-h-[34px] items-center gap-1 text-xs font-bold text-emerald-700 hover:underline sm:text-sm"
            >
              {t('viewAll')} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {!data || data.recentBills.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
                <FileText className="mb-2 h-8 w-8 text-slate-300 stroke-[1.5]" />
                <p className="text-xs font-medium text-slate-500 sm:text-sm">
                  {t('noBillsOnDate')}
                </p>
              </div>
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

        {/* Jama Collected Card */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
            <div className="flex items-center gap-2">
              <ArrowDownLeft className="h-5 w-5 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                {t('jamaCollected')} ({formatDateDDMMYYYY(date)})
              </h2>
            </div>
            <Link
              href="/clients"
              className="inline-flex min-h-[34px] items-center gap-1 text-xs font-bold text-emerald-700 hover:underline sm:text-sm"
            >
              {t('clientKhata')} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {!data || data.recentJama.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
                <ArrowDown className="mb-2 h-8 w-8 text-slate-300 stroke-[1.5]" />
                <p className="text-xs font-medium text-slate-500 sm:text-sm">
                  {t('noJamaOnDate')}
                </p>
              </div>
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
        onSaved={() => loadDashboard(date, weekOffset)}
        clients={clients}
      />

      <ExpenseModal
        open={expenseOpen}
        onClose={() => setExpenseOpen(false)}
        onSaved={() => loadDashboard(date, weekOffset)}
      />

      <BillPreviewModal
        open={Boolean(previewBill)}
        bill={previewBill}
        onClose={() => setPreviewBill(null)}
      />
    </div>
  );
}
