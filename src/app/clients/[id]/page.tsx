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

export default function ClientDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id || '');
  const { success, error } = useToast();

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
        throw new Error(d.error || 'Client not found');
      }
      const json: ClientDetailResponse = await res.json();
      setDetail(json);
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to load client khata.');
    } finally {
      setLoading(false);
    }
  }, [id, fromDate, toDate, error]);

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
      error('Could not load bill.');
    }
  };

  const confirmDeleteLedger = async () => {
    if (!deleteLedgerId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/ledger/${deleteLedgerId}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok) {
        error(json.error || 'Cannot delete entry.');
        return;
      }
      success('Entry deleted & Khata recalculated.');
      setDeleteLedgerId(null);
      loadDetail();
    } catch {
      error('Network error.');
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
      const json = await res.json();
      if (!res.ok) {
        error(json.error || 'Cannot delete crate entry.');
        return;
      }
      success('Crate entry deleted.');
      setDeleteCrateId(null);
      loadDetail();
    } catch {
      error('Network error.');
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
        Loading client Khata...
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="card p-10 text-center">
        <p className="text-slate-600">Client not found.</p>
        <Link href="/clients" className="btn-secondary mt-4">
          Back to Clients
        </Link>
      </div>
    );
  }

  const { client, summary, period } = detail;

  return (
    <div className="space-y-5">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link
            href="/clients"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-brand-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Clients
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {client.name}
            </h1>
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-white hover:text-slate-900"
              title="Edit Client Profile"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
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

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/billing?clientId=${client.id}`}
            className="btn-primary"
          >
            <FilePlus2 className="h-4 w-4" /> New Bill
          </Link>
          <button
            type="button"
            onClick={() => setJamaOpen(true)}
            className="btn-secondary"
          >
            <ArrowDownLeft className="h-4 w-4 text-emerald-600" /> Add Jama / Udhar
          </button>
          <button
            type="button"
            onClick={() => setCrateOpen(true)}
            className="btn-secondary"
          >
            <Package className="h-4 w-4 text-sky-600" /> Crates
          </button>
          <button
            type="button"
            onClick={() => setStatementOpen(true)}
            className="btn-secondary"
          >
            <Share2 className="h-4 w-4 text-brand-600" /> Statement PDF
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Kul Baki (Pending Balance)
          </p>
          <p
            className={`mt-1 text-xl font-bold tabular-nums sm:text-2xl ${
              summary.currentBalance > 0
                ? 'text-rose-700'
                : summary.currentBalance < 0
                ? 'text-brand-700'
                : 'text-slate-900'
            }`}
          >
            {formatINR(summary.currentBalance)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Opening: {formatINR(client.openingBalance)}
          </p>
        </div>

        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Last Jama Received
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-brand-700 sm:text-2xl">
            {formatINR(summary.lastJamaAmount)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {summary.lastJamaDate
              ? `${formatDateDDMMYYYY(summary.lastJamaDate)}${
                  summary.lastJamaMode ? ` • ${summary.lastJamaMode}` : ''
                }`
              : 'No payment yet'}
          </p>
        </div>

        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Total Pending Crates
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-sky-700 sm:text-2xl">
            {summary.totalPendingCrates}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Given: {summary.totalCratesGiven} • Returned: {summary.totalCratesReturned}
          </p>
        </div>

        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Total Udhar / Jama
          </p>
          <div className="mt-1 space-y-0.5 text-xs font-semibold tabular-nums sm:text-sm">
            <p className="text-rose-700">Udhar: {formatINR(summary.totalUdhar)}</p>
            <p className="text-brand-700">Jama: {formatINR(summary.totalJama)}</p>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {summary.billCount} total bill(s)
          </p>
        </div>
      </div>

      {/* Tabs + Date Range Filter */}
      <div className="card p-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'ledger', label: 'Khata Ledger', count: detail.ledger.length },
                { id: 'crates', label: 'Crates / Bardana', count: detail.crates.length },
                { id: 'bills', label: 'Bills', count: detail.bills.length },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  tab === t.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}{' '}
                <span className="ml-1 text-[11px] text-slate-400">{t.count}</span>
              </button>
            ))}
          </div>

          {tab !== 'bills' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="font-semibold text-slate-500">From:</label>
              <input
                type="date"
                className="input-base w-auto py-1.5 text-xs"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
              <label className="font-semibold text-slate-500">To:</label>
              <input
                type="date"
                className="input-base w-auto py-1.5 text-xs"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
              {(fromDate || toDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                  }}
                  className="text-xs font-semibold text-slate-500 underline hover:text-slate-800"
                >
                  Clear
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Tab 1: Khata Ledger */}
      {tab === 'ledger' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Particulars</th>
                  <th className="px-4 py-3 text-right">Udhar (Debit)</th>
                  <th className="px-4 py-3 text-right">Jama (Credit)</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="bg-slate-50/70 font-semibold text-slate-700">
                  <td className="px-4 py-2.5 text-xs">
                    {fromDate ? formatDateDDMMYYYY(fromDate) : 'Start'}
                  </td>
                  <td className="px-4 py-2.5">Opening Balance (Aagla Baki)</td>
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
                      No Khata entries in this date range.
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
                              ? 'Payment Received'
                              : 'Udhar')}
                        </div>
                        {tx.paymentMode && (
                          <span className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            {tx.paymentMode}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-rose-700">
                        {tx.type === 'UDHAR' ? formatINR(tx.amount) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-brand-700">
                        {tx.type === 'JAMA' ? formatINR(tx.amount) : '—'}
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
                            title="View Bill"
                          >
                            <FileText className="h-3 w-3" /> Bill
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteLedgerId(tx.id)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete manual entry"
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
                    Closing Balance (Kul Baki)
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-rose-700">
                    {formatINR(period.totalUdhar)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-brand-700">
                    {formatINR(period.totalJama)}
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

      {/* Tab 2: Crates / Bardana */}
      {tab === 'crates' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Details</th>
                  <th className="px-4 py-3 text-right">Given (+)</th>
                  <th className="px-4 py-3 text-right">Returned (-)</th>
                  <th className="px-4 py-3 text-right">Pending Crates</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="bg-slate-50/70 font-semibold text-slate-700">
                  <td className="px-4 py-2.5 text-xs">
                    {fromDate ? formatDateDDMMYYYY(fromDate) : 'Start'}
                  </td>
                  <td className="px-4 py-2.5">Opening Pending Crates</td>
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
                      No crate transactions recorded.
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
                          (cr.billNumber ? `Bill #${cr.billNumber}` : 'Crate update')}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-amber-700">
                        {cr.cratesGiven > 0 ? `+${cr.cratesGiven}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-brand-700">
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
                            <FileText className="h-3 w-3" /> Bill
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteCrateId(cr.id)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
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
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Bill No</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Grand Total</th>
                  <th className="px-4 py-3 text-right">Baki</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {detail.bills.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-sm text-slate-500"
                    >
                      No bills created for {client.name} yet.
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
                            b.paymentStatus === 'Cash'
                              ? 'bg-emerald-100 text-emerald-800'
                              : b.paymentStatus === 'Baki'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {b.paymentStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                        {formatINR(b.grandTotal)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-rose-700">
                        {b.remainingAmount > 0 ? formatINR(b.remainingAmount) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openBill(b.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Printer className="h-3.5 w-3.5" /> View / Print
                          </button>
                          <Link
                            href={`/billing?editId=${b.id}`}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
                            title="Edit Bill"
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
        title="Delete Khata Entry"
        message="This will remove the manual ledger entry and recalculate the client's pending balance."
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDeleteLedger}
        onClose={() => setDeleteLedgerId(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteCrateId)}
        title="Delete Crate Entry"
        message="This will remove the manual crate entry and recalculate pending crates."
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDeleteCrate}
        onClose={() => setDeleteCrateId(null)}
      />
    </div>
  );
}
