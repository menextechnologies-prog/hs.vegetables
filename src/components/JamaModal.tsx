'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ReceiptText,
} from 'lucide-react';
import type { ClientDTO, PendingBillDTO } from '@/types';
import {
  formatDateDDMMYYYY,
  formatINR,
  getTodayISO,
  round2,
} from '@/lib/format';
import { useToast } from './ToastProvider';
import { useLanguage } from '@/context/LanguageContext';
import { translatePaymentMode } from '@/lib/translations';

interface JamaModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
  fixedClient?: ClientDTO | null;
  clients?: ClientDTO[];
  defaultType?: 'JAMA' | 'UDHAR';
}

export function JamaModal({
  open,
  onClose,
  onSaved,
  fixedClient = null,
  clients = [],
  defaultType = 'JAMA',
}: JamaModalProps) {
  const { success, error: toastError } = useToast();
  const { t } = useLanguage();
  const wasOpenRef = useRef(false);

  const [clientId, setClientId] = useState<string>('');
  const [type, setType] = useState<'JAMA' | 'UDHAR'>(defaultType);
  const [date, setDate] = useState(getTodayISO());
  const [amount, setAmount] = useState('');
  const [discount, setDiscount] = useState('');
  const [amountManuallyEdited, setAmountManuallyEdited] = useState(false);
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI' | 'Bank' | 'Other'>('Cash');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Pending bills for selected client
  const [pendingBills, setPendingBills] = useState<PendingBillDTO[]>([]);
  const [loadingBills, setLoadingBills] = useState(false);
  const [selectedBillIds, setSelectedBillIds] = useState<number[]>([]);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      const initialClient = fixedClient
        ? String(fixedClient.id)
        : clients[0]
        ? String(clients[0].id)
        : '';
      setClientId(initialClient);
      setType(defaultType);
      setDate(getTodayISO());
      setAmount('');
      setDiscount('');
      setAmountManuallyEdited(false);
      setPaymentMode('Cash');
      setNotes('');
      setFormError(null);
      setSaving(false);
      setPendingBills([]);
      setSelectedBillIds([]);
    }
    wasOpenRef.current = open;
  }, [open, fixedClient, clients, defaultType]);

  useEffect(() => {
    if (open && fixedClient && !clientId) {
      setClientId(String(fixedClient.id));
    }
  }, [open, fixedClient, clientId]);

  const effectiveClientId = fixedClient
    ? Number(fixedClient.id)
    : parseInt(clientId, 10) || 0;

  const fetchPendingBills = useCallback(async (cid: number) => {
    if (!cid) {
      setPendingBills([]);
      setSelectedBillIds([]);
      return;
    }
    setLoadingBills(true);
    try {
      const res = await fetch(`/api/clients/${cid}/pending-bills`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        setPendingBills([]);
        return;
      }
      const data = await res.json();
      setPendingBills(data.pendingBills || []);
      setSelectedBillIds([]);
    } catch {
      setPendingBills([]);
    } finally {
      setLoadingBills(false);
    }
  }, []);

  useEffect(() => {
    if (open && type === 'JAMA' && effectiveClientId > 0) {
      fetchPendingBills(effectiveClientId);
    } else if (!open || effectiveClientId <= 0) {
      setPendingBills([]);
      setSelectedBillIds([]);
    }
  }, [open, type, effectiveClientId, fetchPendingBills]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, saving, onClose]);

  const selectedBillsTotal = useMemo(() => {
    if (selectedBillIds.length === 0) return 0;
    const idSet = new Set(selectedBillIds);
    return round2(
      pendingBills
        .filter((b) => idSet.has(b.id))
        .reduce((sum, b) => sum + b.remainingAmount, 0)
    );
  }, [pendingBills, selectedBillIds]);

  const parsedAmount = Math.max(0, Number(String(amount).trim() || 0) || 0);
  const parsedDiscount = Math.max(0, Number(String(discount).trim() || 0) || 0);
  const totalSettled = round2(parsedAmount + parsedDiscount);
  const remainingOnSelected = round2(
    Math.max(0, selectedBillsTotal - totalSettled)
  );
  const allSelected =
    pendingBills.length > 0 && selectedBillIds.length === pendingBills.length;

  const autoFillAmountForSelection = (nextTotal: number, nextDisc: number) => {
    if (nextTotal <= 0) {
      setAmount('');
      return;
    }
    const suggested = round2(Math.max(0, nextTotal - nextDisc));
    setAmount(suggested.toFixed(2));
  };

  const toggleBill = (billId: number) => {
    setFormError(null);
    setAmountManuallyEdited(false);
    setSelectedBillIds((prev) => {
      const next = prev.includes(billId)
        ? prev.filter((id) => id !== billId)
        : [...prev, billId];
      const nextSet = new Set(next);
      const nextTotal = round2(
        pendingBills
          .filter((b) => nextSet.has(b.id))
          .reduce((sum, b) => sum + b.remainingAmount, 0)
      );
      autoFillAmountForSelection(nextTotal, parsedDiscount);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setFormError(null);
    setAmountManuallyEdited(false);
    if (allSelected) {
      setSelectedBillIds([]);
      setAmount('');
    } else {
      const ids = pendingBills.map((b) => b.id);
      setSelectedBillIds(ids);
      const total = round2(
        pendingBills.reduce((sum, b) => sum + b.remainingAmount, 0)
      );
      autoFillAmountForSelection(total, parsedDiscount);
    }
  };

  const handleDiscountChange = (val: string) => {
    setDiscount(val);
    setFormError(null);
    if (selectedBillIds.length > 0 && !amountManuallyEdited) {
      const nextDisc = Math.max(0, Number(String(val).trim() || 0) || 0);
      autoFillAmountForSelection(selectedBillsTotal, nextDisc);
    }
  };

  if (!open) return null;

  const activeClient =
    fixedClient || clients.find((c) => String(c.id) === clientId) || null;
  const activeBalance =
    activeClient?.summary?.currentBalance ?? activeClient?.openingBalance ?? 0;

  const handleTypeSwitch = (nextType: 'JAMA' | 'UDHAR') => {
    setType(nextType);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!Number.isInteger(effectiveClientId) || effectiveClientId <= 0) {
      setFormError(t('errSelectClient'));
      toastError(t('errSelectClient'));
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setFormError(t('errValidDate'));
      toastError(t('errValidDate'));
      return;
    }

    const amt = round2(Number(String(amount).trim() || 0));
    const disc = round2(Number(String(discount).trim() || 0));

    if (type === 'UDHAR') {
      if (!Number.isFinite(amt) || amt <= 0) {
        setFormError(t('errValidAmount'));
        toastError(t('errValidAmount'));
        return;
      }
    } else {
      if (!Number.isFinite(amt) || amt < 0 || !Number.isFinite(disc) || disc < 0) {
        setFormError(t('errValidAmount'));
        toastError(t('errValidAmount'));
        return;
      }
      if (amt <= 0 && disc <= 0) {
        setFormError(t('errValidAmount'));
        toastError(t('errValidAmount'));
        return;
      }
    }

    setSaving(true);
    try {
      const payload =
        type === 'UDHAR'
          ? {
              clientId: effectiveClientId,
              date,
              type: 'UDHAR' as const,
              amount: amt,
              paymentMode: null,
              notes: notes.trim(),
            }
          : {
              clientId: effectiveClientId,
              date,
              type: 'JAMA' as const,
              amount: amt,
              discountAmount: disc,
              paymentMode,
              notes: notes.trim(),
              selectedBillIds,
            };

      const res = await fetch('/api/ledger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error || t('networkError');
        setFormError(msg);
        toastError(msg);
        return;
      }

      if (type === 'UDHAR') {
        success(`${t('udhar')} ${formatINR(amt)} ✓`);
      } else {
        const clearedCount = (data.settledBills || []).filter(
          (b: { newStatus: string }) => b.newStatus === 'PAID'
        ).length;
        const msgParts = [];
        if (amt > 0) msgParts.push(`${t('jama')} ${formatINR(amt)}`);
        if (disc > 0) msgParts.push(`${t('discountShort')} ${formatINR(disc)}`);
        if (clearedCount > 0) {
          msgParts.push(`${clearedCount} ${t('statusPaid')}`);
        }
        success(msgParts.join(' • ') + ' ✓');
      }

      await Promise.resolve(onSaved());
      onClose();
    } catch {
      setFormError(t('networkError'));
      toastError(t('networkError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-[70] flex items-end justify-center bg-slate-900/50 p-2 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={() => {
        if (!saving) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ledger-modal-title"
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Header with Title, Close & Green/Red Tabs */}
        <div className="shrink-0 border-b border-slate-200 bg-white px-4 pb-3 pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                id="ledger-modal-title"
                className="truncate text-base font-bold text-slate-900 sm:text-lg"
              >
                {t('addLedgerEntryTitle')}
              </h2>
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {activeClient ? (
                  <>
                    {activeClient.name} • {t('totalPendingBalance')}:{' '}
                    <span
                      className={`font-semibold tabular-nums ${
                        activeBalance > 0
                          ? 'text-red-600'
                          : activeBalance < 0
                          ? 'text-emerald-700'
                          : 'text-slate-700'
                      }`}
                    >
                      {formatINR(activeBalance)}
                    </span>
                  </>
                ) : (
                  t('selectClientLedger')
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              aria-label={t('close')}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={type === 'JAMA'}
              onClick={() => handleTypeSwitch('JAMA')}
              className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                type === 'JAMA'
                  ? 'border border-emerald-600 bg-emerald-600 text-white shadow-sm'
                  : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              {t('jamaReceived')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={type === 'UDHAR'}
              onClick={() => handleTypeSwitch('UDHAR')}
              className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-red-500/40 ${
                type === 'UDHAR'
                  ? 'border border-red-600 bg-red-600 text-white shadow-sm'
                  : 'border border-red-200 bg-red-50 text-red-600 hover:bg-red-100'
              }`}
            >
              {t('udharDebit')}
            </button>
          </div>
        </div>

        {/* Scrollable Middle Form Body + Sticky Bottom Footer */}
        <form
          id="ledger-entry-form"
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 space-y-4 overflow-y-auto p-4 pb-6">
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{formError}</span>
              </div>
            )}

            {!fixedClient && (
              <div>
                <label htmlFor="ledger-client" className="label-base">
                  {t('clientLabel')} *
                </label>
                <select
                  id="ledger-client"
                  className="input-base"
                  value={clientId}
                  onChange={(e) => {
                    setClientId(e.target.value);
                    setAmount('');
                    setDiscount('');
                    setAmountManuallyEdited(false);
                    setSelectedBillIds([]);
                    setFormError(null);
                  }}
                >
                  <option value="">{t('selectClientOpt')}</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.city ? ` (${c.city})` : ''} —{' '}
                      {formatINR(c.summary?.currentBalance ?? 0)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Pending Bills Selector (Jama tab only) */}
            {type === 'JAMA' && effectiveClientId > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <ReceiptText className="h-4 w-4 text-slate-600" />
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                      {t('pendingBills')} ({pendingBills.length})
                    </span>
                  </div>
                  {pendingBills.length > 0 && (
                    <label className="flex min-h-[32px] cursor-pointer items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      {allSelected ? t('deselectAll') : t('selectAll')}
                    </label>
                  )}
                </div>

                {loadingBills ? (
                  <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {t('loadingPendingBills')}
                  </div>
                ) : pendingBills.length === 0 ? (
                  <p className="py-2 text-xs text-slate-500">
                    {t('noPendingBills')}
                  </p>
                ) : (
                  <div className="max-h-44 space-y-2 overflow-y-auto pr-0.5">
                    {pendingBills.map((bill) => {
                      const checked = selectedBillIds.includes(bill.id);
                      return (
                        <label
                          key={bill.id}
                          className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 transition ${
                            checked
                              ? 'border-emerald-500 bg-emerald-50/80 shadow-sm'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleBill(bill.id)}
                            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900">
                                #{bill.billNumber}
                              </span>
                              <span className="text-xs font-bold tabular-nums text-red-700">
                                {formatINR(bill.remainingAmount)}
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-2 text-[11px] text-slate-500">
                              <span>{formatDateDDMMYYYY(bill.billDate)}</span>
                              <span className="tabular-nums">
                                {t('total')}: {formatINR(bill.grandTotal)}
                                {bill.paidAmount > 0
                                  ? ` • ${t('alreadyPaidLabel')}: ${formatINR(
                                      bill.paidAmount
                                    )}`
                                  : ''}
                                {bill.discountAmount > 0
                                  ? ` • ${t('discountShort')}: ${formatINR(
                                      bill.discountAmount
                                    )}`
                                  : ''}
                              </span>
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}

                {selectedBillIds.length === 0 && pendingBills.length > 0 && (
                  <p className="mt-2 text-[11px] font-medium text-slate-500">
                    {t('onAccountJama')}
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="ledger-date" className="label-base">
                  {t('date')} *
                </label>
                <input
                  id="ledger-date"
                  type="date"
                  className="input-base"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setFormError(null);
                  }}
                  required
                />
              </div>
              <div>
                <label htmlFor="ledger-amount" className="label-base">
                  {type === 'JAMA'
                    ? `${t('amountReceived')} (₹)`
                    : `${t('amountRs')} *`}
                </label>
                <input
                  id="ledger-amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  className={`input-base font-bold tabular-nums ${
                    type === 'JAMA'
                      ? 'focus:border-emerald-600 focus:ring-emerald-600/20'
                      : 'focus:border-red-600 focus:ring-red-600/20'
                  }`}
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setAmountManuallyEdited(true);
                    setFormError(null);
                  }}
                />
              </div>
            </div>

            {/* Discount / Kasar field for Jama */}
            {type === 'JAMA' && (
              <div>
                <label htmlFor="ledger-discount" className="label-base">
                  {t('discountLabel')} (₹) — {t('optional')}
                </label>
                <input
                  id="ledger-discount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  className="input-base font-semibold tabular-nums text-amber-800 focus:border-amber-500 focus:ring-amber-500/20"
                  placeholder="0.00"
                  value={discount}
                  onChange={(e) => handleDiscountChange(e.target.value)}
                />
              </div>
            )}

            {/* Live Settlement Summary Box (Jama) */}
            {type === 'JAMA' &&
              (selectedBillIds.length > 0 || totalSettled > 0) && (
                <div className="space-y-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs">
                  {selectedBillIds.length > 0 && (
                    <div className="flex items-center justify-between text-slate-700">
                      <span>
                        {t('selectedBillsTotal')} ({selectedBillIds.length})
                      </span>
                      <span className="font-bold tabular-nums">
                        {formatINR(selectedBillsTotal)}
                      </span>
                    </div>
                  )}
                  {parsedDiscount > 0 && (
                    <div className="flex items-center justify-between text-amber-800">
                      <span>{t('discountLabel')}</span>
                      <span className="font-bold tabular-nums">
                        - {formatINR(parsedDiscount)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-emerald-800">
                    <span>
                      {t('amountReceived')} ({translatePaymentMode(paymentMode, t)})
                    </span>
                    <span className="font-bold tabular-nums">
                      {formatINR(parsedAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-emerald-200 pt-1.5 text-sm font-bold text-slate-900">
                    <span>{t('totalSettled')}</span>
                    <span className="tabular-nums text-emerald-700">
                      {formatINR(totalSettled)}
                    </span>
                  </div>
                  {selectedBillIds.length > 0 ? (
                    <div className="flex items-center justify-between pt-0.5 font-semibold">
                      <span className="text-slate-700">
                        {t('remainingOnSelected')}
                      </span>
                      {remainingOnSelected <= 0.01 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                          <CheckCircle2 className="h-3 w-3" />
                          {t('billsWillBeCleared')}
                        </span>
                      ) : (
                        <span className="tabular-nums text-red-700">
                          {formatINR(remainingOnSelected)}
                        </span>
                      )}
                    </div>
                  ) : (
                    activeClient && (
                      <div className="flex items-center justify-between pt-0.5 font-semibold text-slate-700">
                        <span>{t('balanceAfterJama')}</span>
                        <span className="tabular-nums text-emerald-800">
                          {formatINR(round2(activeBalance - totalSettled))}
                        </span>
                      </div>
                    )
                  )}
                </div>
              )}

            {/* Live balance preview for Udhar */}
            {type === 'UDHAR' && parsedAmount > 0 && activeClient && (
              <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                <span>{t('balanceAfterUdhar')}</span>
                <span className="text-sm font-bold tabular-nums">
                  {formatINR(round2(activeBalance + parsedAmount))}
                </span>
              </div>
            )}

            {type === 'JAMA' && (
              <div>
                <label className="label-base">{t('paymentMode')}</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['Cash', 'UPI', 'Bank', 'Other'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPaymentMode(mode)}
                      className={`min-h-[44px] rounded-lg border py-2 text-xs font-semibold transition md:min-h-[38px] ${
                        paymentMode === mode
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {translatePaymentMode(mode, t)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label htmlFor="ledger-notes" className="label-base">
                {t('notes')} ({t('optional')})
              </label>
              <input
                id="ledger-notes"
                type="text"
                className="input-base"
                placeholder={
                  type === 'JAMA'
                    ? t('notesPlaceholderJama')
                    : t('notesPlaceholderUdhar')
                }
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          {/* Sticky Bottom Footer */}
          <div className="sticky bottom-0 shrink-0 border-t border-slate-200 bg-white p-3">
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="btn-secondary flex-1 sm:flex-none"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white transition focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none md:min-h-[38px] ${
                  type === 'JAMA'
                    ? 'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500/40'
                    : 'bg-red-600 hover:bg-red-700 focus:ring-red-500/40'
                }`}
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {saving
                  ? t('saving')
                  : type === 'JAMA'
                  ? t('saveJama')
                  : t('saveUdhar')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
