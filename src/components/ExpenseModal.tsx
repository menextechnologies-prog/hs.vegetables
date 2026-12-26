'use client';

import React, { useEffect, useState } from 'react';
import { Modal } from './Modal';
import type { ExpenseDTO } from '@/types';
import { EXPENSE_CATEGORIES } from '@/lib/validation';
import { getTodayISO } from '@/lib/format';
import { useToast } from './ToastProvider';

interface ExpenseModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  expense?: ExpenseDTO | null;
}

export function ExpenseModal({
  open,
  onClose,
  onSaved,
  expense = null,
}: ExpenseModalProps) {
  const { success, error } = useToast();
  const [date, setDate] = useState(getTodayISO());
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (expense) {
      setDate(expense.date);
      setCategory(expense.category);
      setAmount(String(expense.amount));
      setNotes(expense.notes || '');
    } else {
      setDate(getTodayISO());
      setCategory(EXPENSE_CATEGORIES[0]);
      setAmount('');
      setNotes('');
    }
  }, [open, expense]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      error('Enter a valid expense amount.');
      return;
    }

    setSaving(true);
    try {
      const url = expense ? `/api/expenses/${expense.id}` : '/api/expenses';
      const method = expense ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date,
          category,
          amount: amt,
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        error(data.error || 'Could not save expense.');
        return;
      }
      success(expense ? 'Expense updated.' : 'Expense added.');
      onSaved();
      onClose();
    } catch {
      error('Network error while saving expense.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={expense ? 'Edit Shop Expense' : 'Add Daily Expense'}
      subtitle="Expenses are deducted automatically from Today's Net Cash in Hand."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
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

        <div>
          <label className="label-base">Category *</label>
          <select
            className="input-base"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label-base">Notes (Optional)</label>
          <input
            type="text"
            className="input-base"
            placeholder="e.g., Tempo bhada, morning labour, chai"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : expense ? 'Update Expense' : 'Add Expense'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
