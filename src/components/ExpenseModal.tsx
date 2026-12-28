'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { Modal } from './Modal';
import type { ExpenseDTO } from '@/types';
import { EXPENSE_CATEGORIES } from '@/lib/validation';
import { getTodayISO } from '@/lib/format';
import { useToast } from './ToastProvider';
import { useLanguage } from '@/context/LanguageContext';
import { translateExpenseCategory } from '@/lib/translations';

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
  const { lang, t } = useLanguage();
  const wasOpenRef = useRef(false);

  const [date, setDate] = useState(getTodayISO());
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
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
      setFormError(null);
      setSaving(false);
    }
    wasOpenRef.current = open;
  }, [open, expense]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setFormError(t('errValidAmount'));
      error(t('errValidAmount'));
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
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error || t('networkError');
        setFormError(msg);
        error(msg);
        return;
      }
      success(expense ? t('expenseUpdated') : t('expenseAdded'));
      onSaved();
      onClose();
    } catch {
      setFormError(t('networkError'));
      error(t('networkError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={expense ? t('editExpenseTitle') : t('addExpenseTitle')}
      subtitle={t('expenseModalSubtitle')}
      maxWidth="md"
      footer={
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
            form="expense-form"
            disabled={saving}
            className="btn-primary flex-1 sm:flex-none"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving
              ? t('saving')
              : expense
              ? t('updateExpenseBtn')
              : t('addExpense')}
          </button>
        </div>
      }
    >
      <form id="expense-form" onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="label-base">{t('date')} *</label>
            <input
              type="date"
              className="input-base"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label-base">{t('amountRs')} *</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              className="input-base font-semibold tabular-nums"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
        </div>

        <div>
          <label className="label-base">{t('categoryLabel')} *</label>
          <select
            className="input-base"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {translateExpenseCategory(cat, lang)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label-base">
            {t('notes')} ({t('optional')})
          </label>
          <input
            type="text"
            className="input-base"
            placeholder={t('notesPlaceholderExpense')}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}
