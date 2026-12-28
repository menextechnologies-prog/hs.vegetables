'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, Loader2, AlertCircle } from 'lucide-react';
import type { ClientDTO } from '@/types';
import { formatINR, getTodayISO } from '@/lib/format';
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
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI' | 'Bank' | 'Other'>('Cash');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setClientId(
        fixedClient
          ? String(fixedClient.id)
          : clients[0]
          ? String(clients[0].id)
          : ''
      );
      setType(defaultType);
      setDate(getTodayISO());
      setAmount('');
      setPaymentMode('Cash');
      setNotes('');
      setFormError(null);
      setSaving(false);
    }
    wasOpenRef.current = open;
  }, [open, fixedClient, clients, defaultType]);

  useEffect(() => {
    if (open && fixedClient && !clientId) {
      setClientId(String(fixedClient.id));
    }
  }, [open, fixedClient, clientId]);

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

    const numericClientId = fixedClient
      ? Number(fixedClient.id)
      : parseInt(clientId, 10);

    if (!Number.isInteger(numericClientId) || numericClientId <= 0) {
      setFormError(t('errSelectClient'));
      toastError(t('errSelectClient'));
      return;
    }

    const parsedAmount = Number(String(amount).trim());
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError(t('errValidAmount'));
      toastError(t('errValidAmount'));
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setFormError(t('errValidDate'));
      toastError(t('errValidDate'));
      return;
    }

    setSaving(true);
    try {
      const payload = {
        clientId: numericClientId,
        date,
        type,
        amount: parsedAmount,
        paymentMode: type === 'JAMA' ? paymentMode : null,
        notes: notes.trim(),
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

      success(
        type === 'JAMA'
          ? `${t('jama')} ${formatINR(parsedAmount)} ✓`
          : `${t('udhar')} ${formatINR(parsedAmount)} ✓`
      );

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
        className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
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
                  {t('amountRs')} *
                </label>
                <input
                  id="ledger-amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  className={`input-base font-bold tabular-nums ${
                    type === 'JAMA'
                      ? 'focus:border-emerald-600 focus:ring-emerald-600/20'
                      : 'focus:border-red-600 focus:ring-red-600/20'
                  }`}
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setFormError(null);
                  }}
                  required
                />
              </div>
            </div>

            {Number.isFinite(Number(amount)) &&
              Number(amount) > 0 &&
              activeClient && (
                <div
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-semibold ${
                    type === 'JAMA'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-200 bg-red-50 text-red-700'
                  }`}
                >
                  <span>
                    {type === 'JAMA'
                      ? t('balanceAfterJama')
                      : t('balanceAfterUdhar')}
                  </span>
                  <span className="text-sm font-bold tabular-nums">
                    {formatINR(
                      type === 'JAMA'
                        ? activeBalance - Number(amount)
                        : activeBalance + Number(amount)
                    )}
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
