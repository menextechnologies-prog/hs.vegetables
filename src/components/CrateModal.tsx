'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { Modal } from './Modal';
import type { ClientDTO } from '@/types';
import { getTodayISO } from '@/lib/format';
import { useToast } from './ToastProvider';
import { useLanguage } from '@/context/LanguageContext';

interface CrateModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  client: ClientDTO;
  currentPendingCrates: number;
}

export function CrateModal({
  open,
  onClose,
  onSaved,
  client,
  currentPendingCrates,
}: CrateModalProps) {
  const { success, error } = useToast();
  const { t } = useLanguage();
  const wasOpenRef = useRef(false);

  const [date, setDate] = useState(getTodayISO());
  const [cratesGiven, setCratesGiven] = useState('0');
  const [cratesReturned, setCratesReturned] = useState('0');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setDate(getTodayISO());
      setCratesGiven('0');
      setCratesReturned('0');
      setNotes('');
      setFormError(null);
      setSaving(false);
    }
    wasOpenRef.current = open;
  }, [open]);

  const given = parseInt(cratesGiven || '0', 10) || 0;
  const returned = parseInt(cratesReturned || '0', 10) || 0;
  const previewPending = currentPendingCrates + given - returned;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (given <= 0 && returned <= 0) {
      const msg = `${t('cratesGiven')} / ${t('cratesReturned')}`;
      setFormError(msg);
      error(msg);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/crates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: client.id,
          date,
          cratesGiven: given,
          cratesReturned: returned,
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
      success(t('crateSaved'));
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
      title={t('updateCratesTitle')}
      subtitle={`${client.name} • ${t('currentPendingLabel')}: ${currentPendingCrates}`}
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
            form="crate-form"
            disabled={saving}
            className="btn-primary flex-1 sm:flex-none"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? t('saving') : t('saveCrates')}
          </button>
        </div>
      }
    >
      <form id="crate-form" onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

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

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-base">{t('cratesGiven')}</label>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              className="input-base font-semibold tabular-nums"
              value={cratesGiven}
              onChange={(e) => setCratesGiven(e.target.value)}
            />
          </div>
          <div>
            <label className="label-base">{t('cratesReturned')}</label>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              className="input-base font-semibold tabular-nums"
              value={cratesReturned}
              onChange={(e) => setCratesReturned(e.target.value)}
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-sm">
          <span className="font-medium text-sky-900">
            {t('newPendingCrates')}
          </span>
          <span className="text-base font-bold tabular-nums text-sky-900">
            {previewPending}
          </span>
        </div>

        <div>
          <label className="label-base">
            {t('notes')} ({t('optional')})
          </label>
          <input
            type="text"
            className="input-base"
            placeholder={t('notesPlaceholderCrate')}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}
