'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowDownLeft,
  Package,
  FilePlus2,
  FileText,
  Pencil,
  Trash2,
  Printer,
  Phone,
  MapPin,
  Share2,
} from 'lucide-react';
import type { ClientDetailResponse, FullBillViewDTO } from '@/types';
import { formatDateDDMMYYYY, formatINR } from '@/lib/format';
import { ClientFormModal } from '@/components/ClientFormModal';
import { JamaModal } from '@/components/JamaModal';
import { CrateModal } from '@/components/CrateModal';
import { StatementPreviewModal } from '@/components/StatementPreviewModal';
import { BillPreviewModal } from '@/components/BillPreviewModal';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useToast } from '@/components/ToastProvider';
import { useLanguage } from '@/context/LanguageContext';
import {
  translatePaymentMode,
  translatePaymentStatus,
} from '@/lib/translations';

export default function ClientDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id || '');
  const { success, error } = useToast();
  const { t } = useLanguage();

  const [detail, setDetail] = useState<ClientDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'ledger' | 'crates' | 'bills'>('ledger');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [editOpen, setEditOpen] = useState(false);
  const [jamaOpen, setJamaOpen] = useState(false);
  const [crateOpen, setCrateOpen] = useState(false);
  const [statementOpen, setStatementOpen] = useState(false);
  const [previewBill, setPreviewBill] = useState<FullBillViewDTO | null>(null);

  const [deleteLedgerId, setDeleteLedgerId] = useState<number | null>(null);
  const [deleteCrateId, setDeleteCrateId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (fromDate) qs.set('from', fromDate);
      if (toDate) qs.set('to', toDate);
      const url = `/api/clients/${id}${qs.toString() ? `?${qs.toString()}` : ''}`;
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || t('clientNotFound'));
      }
      const json: ClientDetailResponse = await res.json();
      setDetail(json);
    } catch (err) {
      error(err instanceof Error ? err.message : t('networkError'));
    } finally {
      setLoading(false);
    }
  }, [id, fromDate, toDate, error, t]);

  useEffect(() => {
    if (id) loadDetail();
  }, [id, loadDetail]);

  const openBill = async (billId: number) => {
    try {
      const res = await fetch(`/api/bills/${billId}`, { cache: 'no-store' });
      if (!res.ok) throw new Error();
      const json = await res.json();
      setPreviewBill(json.bill);
    } catch {
      error(t('networkError'));
    }
  };

  const confirmDeleteLedger = async () => {
    if (!deleteLedgerId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/ledger/${deleteLedgerId}`, {
        method: 'DELETE',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        error(json.error || t('networkError'));
        return;
      }
      success(t('entryDeleted'));
      setDeleteLedgerId(null);
      loadDetail();
    } catch {
      error(t('networkError'));
    } finally {
      setDeleting(false);
    }
  };

  const confirmDeleteCrate = async () => {
    if (!deleteCrateId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/crates/${deleteCrateId}`, {
        method: 'DELETE',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        error(json.error || t('networkError'));
        return;
      }
      success(t('crateDeleted'));
      setDeleteCrateId(null);
      loadDetail();
    } catch {
      error(t('networkError'));
    } finally {
      setDeleting(false);
    }
  };

  const fixedClientWithSummary = useMemo(() => {
    if (!detail) return null;
    return { ...detail.client, summary: detail.summary };
  }, [detail]);

  if (loading && !detail) {
    return (
      <div className="card p-10 text-center text-sm text-slate-500">
        {t('loadingKhata')}
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="card p-10 text-center">
        <p className="text-slate-600">{t('clientNotFound')}</p>
        <Link href="/clients" className="btn-secondary mt-4">
          {t('backToClients')}
        </Link>
      </div>
    );
  }

  const { client, summary, period } = detail;

  return (
    <div className="space-y-4 overflow-x-hidden sm:space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link
            href="/clients"
            className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-brand-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {t('backToClients')}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {client.name}
            </h1>
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-white hover:text-slate-900"
              title={t('edit')}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 sm:text-sm">
            {client.mobile && (
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3.5 w-3.5" /> {client.mobile}
              </span>
            )}
            {client.city && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> {client.city}
              </span>
            )}
            {client.notes && <span className="italic">“{client.notes}”</span>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <Link href={`/billing?clientId=${client.id}`} className="btn-primary">
            <FilePlus2 className="h-4 w-4" /> {t('navNewBill')}
          </Link>
          <button
            type="button"
            onClick={() => setJamaOpen(true)}
            className="btn-secondary"
          >
            <ArrowDownLeft className="h-4 w-4 text-emerald-600" />{' '}
            {t('addJamaUdhar')}
          </button>
          <button
            type="button"
            onClick={() => setCrateOpen(true)}
            className="btn-secondary"
          >
            <Package className="h-4 w-4 text-sky-600" /> {t('cratesBtn')}
          </button>
          <button
            type="button"
            onClick={() => setStatementOpen(true)}
            className="btn-secondary"
          >
            <Share2 className="h-4 w-4 text-brand-600" /> {t('statementPdf')}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3">
        <div className="card p-3.5 sm:p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {t('kulBakiLabel')}
          </p>
          <p
            className={`mt-1 truncate text-lg font-bold tabular-nums sm:text-2xl ${
              summary.currentBalance > 0
                ? 'text-red-700'
                : summary.currentBalance < 0
                ? 'text-emerald-700'
                : 'text-slate-900'
            }`}
          >
            {formatINR(summary.currentBalance)}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-500">
            {t('openingLabel')}: {formatINR(client.openingBalance)}
          </p>
        </div>

        <div className="card p-3.5 sm:p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {t('lastJamaReceived')}
          </p>
          <p className="mt-1 truncate text-lg font-bold tabular-nums text-emerald-700 sm:text-2xl">
            {formatINR(summary.lastJamaAmount)}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-500">
            {summary.lastJamaDate
              ? `${formatDateDDMMYYYY(summary.lastJamaDate)}${
                  summary.lastJamaMode
                    ? ` • ${translatePaymentMode(summary.lastJamaMode, t)}`
                    : ''
                }`
              : t('noPaymentYet')}
          </p>
        </div>

        <div className="card p-3.5 sm:p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {t('totalPendingCrates')}
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-sky-700 sm:text-2xl">
            {summary.totalPendingCrates}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-500">
            +{summary.totalCratesGiven} / -{summary.totalCratesReturned}
          </p>
        </div>

        <div className="card p-3.5 sm:p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {t('totalUdharJama')}
          </p>
          <div className="mt-1 space-y-0.5 text-xs font-semibold tabular-nums sm:text-sm">
            <p className="truncate text-red-700">
              {t('udhar')}: {formatINR(summary.totalUdhar)}
            </p>
            <p className="truncate text-emerald-700">
              {t('jama')}: {formatINR(summary.totalJama)}
            </p>
            {(summary.totalDiscount || 0) > 0 && (
              <p className="truncate text-xs text-amber-700">
                {t('discountShort')}: {formatINR(summary.totalDiscount || 0)}
              </p>
            )}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {summary.billCount} {t('bills')}
          </p>
        </div>
      </div>

      {/* Tabs + Date Range Filter */}
      <div className="card p-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="grid grid-cols-3 rounded-lg bg-slate-100 p-1 md:inline-flex">
            {(
              [
                {
                  id: 'ledger',
                  label: t('khataLedger'),
                  count: detail.ledger.length,
                },
                {
                  id: 'crates',
                  label: t('cratesBtn'),
                  count: detail.crates.length,
                },
                { id: 'bills', label: t('bills'), count: detail.bills.length },
              ] as const
            ).map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setTab(tabItem.id)}
                className={`min-h-[40px] rounded-md px-2.5 py-1.5 text-xs font-semibold transition sm:text-sm md:min-h-[34px] ${
                  tab === tabItem.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tabItem.label}{' '}
                <span className="ml-0.5 text-[11px] text-slate-400">
                  {tabItem.count}
                </span>
              </button>
            ))}
          </div>

          {tab !== 'bills' && (
            <div className="grid grid-cols-2 items-center gap-2 text-xs sm:flex sm:flex-wrap">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center">
                <label className="font-semibold text-slate-500">
                  {t('from')}:
                </label>
                <input
                  type="date"
                  className="input-base text-xs sm:w-auto"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center">
                <label className="font-semibold text-slate-500">
                  {t('to')}:
                </label>
                <input
                  type="date"
                  className="input-base text-xs sm:w-auto"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </div>
              {(fromDate || toDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                  }}
                  className="col-span-2 text-xs font-semibold text-slate-500 underline hover:text-slate-800 sm:col-span-1"
                >
                  {t('clear')}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Tab 1: Khata Ledger */}
      {tab === 'ledger' && (
        <div className="card overflow-hidden">
          {/* Mobile Ledger Cards */}
          <div className="divide-y divide-slate-100 md:hidden">
            <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700">
              <span>{t('openingBalanceRow')}</span>
              <span className="tabular-nums">
                {formatINR(period.openingBalance)}
              </span>
            </div>
            {detail.ledger.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-500">
                {t('noKhataEntries')}
              </p>
            ) : (
              detail.ledger.map((tx) => (
                <div key={tx.id} className="space-y-1.5 px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-500">
                        {formatDateDDMMYYYY(tx.date)}
                        {tx.paymentMode
                          ? ` • ${translatePaymentMode(tx.paymentMode, t)}`
                          : ''}
                      </p>
                      <p className="text-sm font-semibold text-slate-900">
                        {tx.notes ||
                          (tx.billNumber
                            ? `Bill #${tx.billNumber}`
                            : tx.type === 'JAMA'
                            ? t('paymentReceivedFallback')
                            : tx.type === 'DISCOUNT'
                            ? t('discountLabel')
                            : t('udhar'))}
                      </p>
                      {tx.type === 'DISCOUNT' && (
                        <span className="mt-0.5 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                          {t('discountLabel')}
                        </span>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <p
                        className={`text-sm font-bold tabular-nums ${
                          tx.type === 'UDHAR'
                            ? 'text-red-700'
                            : tx.type === 'DISCOUNT'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {tx.type === 'UDHAR' ? '+' : '-'}
                        {formatINR(tx.amount)}
                      </p>
                      <p className="text-[11px] font-semibold tabular-nums text-slate-500">
                        {t('balance')}: {formatINR(tx.runningBalance ?? 0)}
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    {tx.billId ? (
                      <button
                        type="button"
                        onClick={() => openBill(tx.billId!)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700"
                      >
                        <FileText className="h-3.5 w-3.5" /> {t('bills')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeleteLedgerId(tx.id)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> {t('delete')}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
            <div className="flex items-center justify-between border-t-2 border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-900">
              <span>{t('closingBalanceRow')}</span>
              <span className="tabular-nums">
                {formatINR(period.closingBalance)}
              </span>
            </div>
          </div>

          {/* Desktop Ledger Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">{t('date')}</th>
                  <th className="px-4 py-3">{t('particulars')}</th>
                  <th className="px-4 py-3 text-right">{t('udharDebit')}</th>
                  <th className="px-4 py-3 text-right">{t('jamaReceived')}</th>
                  <th className="px-4 py-3 text-right">{t('balance')}</th>
                  <th className="px-4 py-3 text-right">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="bg-slate-50/70 font-semibold text-slate-700">
                  <td className="px-4 py-2.5 text-xs">
                    {fromDate ? formatDateDDMMYYYY(fromDate) : 'Start'}
                  </td>
                  <td className="px-4 py-2.5">{t('openingBalanceRow')}</td>
                  <td className="px-4 py-2.5 text-right">—</td>
                  <td className="px-4 py-2.5 text-right">—</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {formatINR(period.openingBalance)}
                  </td>
                  <td className="px-4 py-2.5" />
                </tr>

                {detail.ledger.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-sm text-slate-500"
                    >
                      {t('noKhataEntries')}
                    </td>
                  </tr>
                ) : (
                  detail.ledger.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDateDDMMYYYY(tx.date)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {tx.notes ||
                            (tx.billNumber
                              ? `Bill #${tx.billNumber}`
                              : tx.type === 'JAMA'
                              ? t('paymentReceivedFallback')
                              : tx.type === 'DISCOUNT'
                              ? t('discountLabel')
                              : t('udhar'))}
                        </div>
                        {tx.type === 'DISCOUNT' && (
                          <span className="mt-0.5 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            {t('discountLabel')}
                          </span>
                        )}
                        {tx.paymentMode && (
                          <span className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            {translatePaymentMode(tx.paymentMode, t)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-red-700">
                        {tx.type === 'UDHAR' ? formatINR(tx.amount) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {tx.type === 'JAMA' ? (
                          <span className="text-emerald-700">
                            {formatINR(tx.amount)}
                          </span>
                        ) : tx.type === 'DISCOUNT' ? (
                          <span className="text-amber-700">
                            {formatINR(tx.amount)} ({t('discountShort')})
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                        {formatINR(tx.runningBalance ?? 0)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {tx.billId ? (
                          <button
                            type="button"
                            onClick={() => openBill(tx.billId!)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            <FileText className="h-3 w-3" /> {t('bills')}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteLedgerId(tx.id)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                            title={t('delete')}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                  <td colSpan={2} className="px-4 py-3">
                    {t('closingBalanceRow')}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-red-700">
                    {formatINR(period.totalUdhar)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-emerald-700">
                    {formatINR(period.totalJama)}
                    {(period.totalDiscount || 0) > 0 && (
                      <div className="text-[11px] font-semibold text-amber-700">
                        +{formatINR(period.totalDiscount || 0)} {t('discountShort')}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatINR(period.closingBalance)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Crates */}
      {tab === 'crates' && (
        <div className="card overflow-hidden">
          {/* Mobile Crate Cards */}
          <div className="divide-y divide-slate-100 md:hidden">
            <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700">
              <span>{t('openingCratesRow')}</span>
              <span className="tabular-nums">{period.openingCrates}</span>
            </div>
            {detail.crates.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-500">
                {t('noCrateEntries')}
              </p>
            ) : (
              detail.crates.map((cr) => (
                <div
                  key={cr.id}
                  className="flex items-center justify-between gap-2 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">
                      {formatDateDDMMYYYY(cr.date)}
                    </p>
                    <p className="text-sm font-semibold text-slate-900">
                      {cr.notes ||
                        (cr.billNumber ? `Bill #${cr.billNumber}` : t('cratesBtn'))}
                    </p>
                    <p className="text-xs tabular-nums">
                      {cr.cratesGiven > 0 && (
                        <span className="mr-2 font-semibold text-amber-700">
                          +{cr.cratesGiven}
                        </span>
                      )}
                      {cr.cratesReturned > 0 && (
                        <span className="font-semibold text-emerald-700">
                          -{cr.cratesReturned}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-bold tabular-nums text-sky-800">
                      {cr.runningPendingCrates ?? 0}
                    </span>
                    {!cr.billId && (
                      <button
                        type="button"
                        onClick={() => setDeleteCrateId(cr.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Crate Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">{t('date')}</th>
                  <th className="px-4 py-3">{t('particulars')}</th>
                  <th className="px-4 py-3 text-right">{t('cratesGiven')}</th>
                  <th className="px-4 py-3 text-right">{t('cratesReturned')}</th>
                  <th className="px-4 py-3 text-right">{t('pendingCrates')}</th>
                  <th className="px-4 py-3 text-right">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="bg-slate-50/70 font-semibold text-slate-700">
                  <td className="px-4 py-2.5 text-xs">
                    {fromDate ? formatDateDDMMYYYY(fromDate) : 'Start'}
                  </td>
                  <td className="px-4 py-2.5">{t('openingCratesRow')}</td>
                  <td className="px-4 py-2.5 text-right">—</td>
                  <td className="px-4 py-2.5 text-right">—</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {period.openingCrates}
                  </td>
                  <td />
                </tr>
                {detail.crates.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-sm text-slate-500"
                    >
                      {t('noCrateEntries')}
                    </td>
                  </tr>
                ) : (
                  detail.crates.map((cr) => (
                    <tr key={cr.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-slate-600">
                        {formatDateDDMMYYYY(cr.date)}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {cr.notes ||
                          (cr.billNumber ? `Bill #${cr.billNumber}` : t('cratesBtn'))}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-amber-700">
                        {cr.cratesGiven > 0 ? `+${cr.cratesGiven}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700">
                        {cr.cratesReturned > 0 ? `-${cr.cratesReturned}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-sky-800">
                        {cr.runningPendingCrates ?? 0}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {cr.billId ? (
                          <button
                            type="button"
                            onClick={() => openBill(cr.billId!)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            <FileText className="h-3 w-3" /> {t('bills')}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteCrateId(cr.id)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Client Bills */}
      {tab === 'bills' && (
        <div className="card overflow-hidden">
          <div className="divide-y divide-slate-100 md:hidden">
            {detail.bills.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-500">
                {t('noBillsForClient')}
              </p>
            ) : (
              detail.bills.map((b) => (
                <div key={b.id} className="space-y-2 px-4 py-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">
                          #{b.billNumber}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            b.paymentStatus === 'CASH'
                              ? 'bg-emerald-100 text-emerald-800'
                              : b.paymentStatus === 'PAID'
                              ? 'bg-teal-100 text-teal-800'
                              : b.paymentStatus === 'BAKI'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {translatePaymentStatus(b.paymentStatus, t)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {formatDateDDMMYYYY(b.billDate)}
                        {b.discountAmount > 0 && (
                          <span className="ml-2 font-semibold text-amber-700">
                            {t('discountShort')}: {formatINR(b.discountAmount)}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold tabular-nums text-slate-900">
                        {formatINR(b.grandTotal)}
                      </p>
                      {b.remainingAmount > 0 && (
                        <p className="text-xs font-semibold tabular-nums text-red-700">
                          {t('statusBaki')}: {formatINR(b.remainingAmount)}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => openBill(b.id)}
                      className="btn-secondary flex-1 py-1.5 text-xs"
                    >
                      <Printer className="h-3.5 w-3.5" /> {t('viewPrint')}
                    </button>
                    <Link
                      href={`/billing?editId=${b.id}`}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">{t('billNo')}</th>
                  <th className="px-4 py-3">{t('date')}</th>
                  <th className="px-4 py-3">{t('status')}</th>
                  <th className="px-4 py-3 text-right">{t('grandTotal')}</th>
                  <th className="px-4 py-3 text-right">{t('statusBaki')}</th>
                  <th className="px-4 py-3 text-right">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {detail.bills.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-sm text-slate-500"
                    >
                      {t('noBillsForClient')}
                    </td>
                  </tr>
                ) : (
                  detail.bills.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-bold text-slate-900">
                        #{b.billNumber}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatDateDDMMYYYY(b.billDate)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            b.paymentStatus === 'CASH'
                              ? 'bg-emerald-100 text-emerald-800'
                              : b.paymentStatus === 'PAID'
                              ? 'bg-teal-100 text-teal-800'
                              : b.paymentStatus === 'BAKI'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {translatePaymentStatus(b.paymentStatus, t)}
                        </span>
                        {b.discountAmount > 0 && (
                          <p className="mt-0.5 text-[10px] font-semibold text-amber-700">
                            {t('discountShort')}: {formatINR(b.discountAmount)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                        {formatINR(b.grandTotal)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-red-700">
                        {b.remainingAmount > 0 ? formatINR(b.remainingAmount) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openBill(b.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Printer className="h-3.5 w-3.5" /> {t('viewPrint')}
                          </button>
                          <Link
                            href={`/billing?editId=${b.id}`}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ClientFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        client={client}
        onSaved={loadDetail}
      />

      <JamaModal
        open={jamaOpen}
        onClose={() => setJamaOpen(false)}
        fixedClient={fixedClientWithSummary}
        onSaved={async () => {
          await loadDetail();
          router.refresh();
        }}
      />

      <CrateModal
        open={crateOpen}
        onClose={() => setCrateOpen(false)}
        client={client}
        currentPendingCrates={summary.totalPendingCrates}
        onSaved={loadDetail}
      />

      <StatementPreviewModal
        open={statementOpen}
        detail={detail}
        onClose={() => setStatementOpen(false)}
      />

      <BillPreviewModal
        open={Boolean(previewBill)}
        bill={previewBill}
        onClose={() => setPreviewBill(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteLedgerId)}
        title={t('deleteLedgerTitle')}
        message={t('deleteLedgerMsg')}
        confirmLabel={t('delete')}
        loading={deleting}
        onConfirm={confirmDeleteLedger}
        onClose={() => setDeleteLedgerId(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteCrateId)}
        title={t('deleteCrateTitle')}
        message={t('deleteCrateMsg')}
        confirmLabel={t('delete')}
        loading={deleting}
        onConfirm={confirmDeleteCrate}
        onClose={() => setDeleteCrateId(null)}
      />
    </div>
  );
}
