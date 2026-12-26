'use client';

import React, { useEffect, useState } from 'react';
import { Modal } from './Modal';
import type { ClientDTO } from '@/types';
import { formatINR, getTodayISO } from '@/lib/format';
import { useToast } from './ToastProvider';

interface JamaModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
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
  const { success, error } = useToast();
  const [clientId, setClientId] = useState<string>('');
  const [type, setType] = useState<'JAMA' | 'UDHAR'>(defaultType);
  const [date, setDate] = useState(getTodayISO());
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI' | 'Bank' | 'Other'>('Cash');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setClientId(fixedClient ? String(fixedClient.id) : clients[0] ? String(clients[0].id) : '');
    setType(defaultType);
    setDate(getTodayISO());
    setAmount('');
    setPaymentMode('Cash');
    setNotes('');
  }, [open, fixedClient, clients, defaultType]);

  const activeClient =
    fixedClient || clients.find((c) => String(c.id) === clientId) || null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericClientId = parseInt(clientId, 10);
    if (!numericClientId) {
      error('Please select a client.');
      return;
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      error('Enter a valid amount greater than 0.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/ledger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: numericClientId,
          date,
          type,
          amount: amt,
          paymentMode,
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        error(data.error || 'Failed to record entry.');
        return;
      }
      success(
        type === 'JAMA'
          ? `Jama of ${formatINR(amt)} recorded.`
          : `Udhar entry of ${formatINR(amt)} recorded.`
      );
      onSaved();
      onClose();
    } catch {
      error('Network error while recording payment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={type === 'JAMA' ? 'Record Jama (Payment Received)' : 'Add Manual Udhar Entry'}
      subtitle={
        activeClient
          ? `${activeClient.name} • Pending: ${formatINR(
              activeClient.summary?.currentBalance ?? activeClient.openingBalance
            )}`
          : 'Select a client to update their Khata ledger.'
      }
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setType('JAMA')}
            className={`rounded-md py-1.5 text-sm font-semibold transition ${
              type === 'JAMA'
                ? 'bg-brand-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Jama (Received)
          </button>
          <button
            type="button"
            onClick={() => setType('UDHAR')}
            className={`rounded-md py-1.5 text-sm font-semibold transition ${
              type === 'UDHAR'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Udhar (Debit)
          </button>
        </div>

        {!fixedClient && (
          <div>
            <label className="label-base">Client *</label>
            <select
              className="input-base"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              required
            >
              <option value="">-- Select Client --</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.city ? ` (${c.city})` : ''} — Bal:{' '}
                  {formatINR(c.summary?.currentBalance ?? 0)}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="label-base">Date *</label>
            <input
              type="date"
              className="input-base"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label-base">Amount (₹) *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              className="input-base tabular-nums font-semibold"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              autoFocus
            />
          </div>
        </div>

        {type === 'JAMA' && (
          <div>
            <label className="label-base">Payment Mode</label>
            <div className="grid grid-cols-4 gap-2">
              {(['Cash', 'UPI', 'Bank', 'Other'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPaymentMode(mode)}
                  className={`rounded-lg border py-2 text-xs font-semibold transition ${
                    paymentMode === mode
                      ? 'border-brand-600 bg-brand-50 text-brand-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="label-base">Notes (Optional)</label>
          <input
            type="text"
            className="input-base"
            placeholder={
              type === 'JAMA'
                ? 'e.g., GPay ref, cash received in mandi'
                : 'e.g., Old khata adjustment'
            }
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="btn-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className={type === 'JAMA' ? 'btn-primary' : 'btn-danger'}
          >
            {saving
              ? 'Saving...'
              : type === 'JAMA'
              ? 'Save Jama'
              : 'Save Udhar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
