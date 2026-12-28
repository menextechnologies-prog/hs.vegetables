'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { Modal } from './Modal';
import type { ClientDTO } from '@/types';
import { useToast } from './ToastProvider';
import { useLanguage } from '@/context/LanguageContext';

interface ClientFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: (client: ClientDTO) => void;
  client?: ClientDTO | null;
}

export function ClientFormModal({
  open,
  onClose,
  onSaved,
  client = null,
}: ClientFormModalProps) {
  const { success, error } = useToast();
  const { t } = useLanguage();
  const wasOpenRef = useRef(false);

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [city, setCity] = useState('');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [openingPendingCrates, setOpeningPendingCrates] = useState('0');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      if (client) {
        setName(client.name);
        setMobile(client.mobile);
        setCity(client.city);
        setOpeningBalance(String(client.openingBalance ?? 0));
        setOpeningPendingCrates(String(client.openingPendingCrates ?? 0));
        setNotes(client.notes || '');
      } else {
        setName('');
        setMobile('');
        setCity('');
        setOpeningBalance('0');
        setOpeningPendingCrates('0');
        setNotes('');
      }
      setFormError(null);
      setSaving(false);
    }
    wasOpenRef.current = open;
  }, [open, client]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      const msg = `${t('clientName')} *`;
      setFormError(msg);
      error(msg);
      return;
    }

    setSaving(true);
    try {
      const url = client ? `/api/clients/${client.id}` : '/api/clients';
      const method = client ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          mobile: mobile.trim(),
          city: city.trim(),
          openingBalance: Number(openingBalance || 0),
          openingPendingCrates: parseInt(openingPendingCrates || '0', 10) || 0,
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
      success(client ? t('clientUpdated') : t('clientSaved'));
      onSaved(data.client);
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
      title={client ? t('editClientTitle') : t('newClientTitle')}
      subtitle={t('clientModalSubtitle')}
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
            form="client-form"
            disabled={saving}
            className="btn-primary flex-1 sm:flex-none"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving
              ? t('saving')
              : client
              ? t('saveChanges')
              : t('addClientBtn')}
          </button>
        </div>
      }
    >
      <form id="client-form" onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div>
          <label className="label-base">{t('clientName')} *</label>
          <input
            type="text"
            className="input-base"
            placeholder="Rameshbhai Patel"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="label-base">{t('mobileNumber')}</label>
            <input
              type="tel"
              inputMode="tel"
              className="input-base"
              placeholder="9825012345"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              maxLength={15}
            />
          </div>
          <div>
            <label className="label-base">{t('cityArea')}</label>
            <input
              type="text"
              className="input-base"
              placeholder="Surat / Navsari"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-base">{t('openingBalance')}</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              className="input-base tabular-nums"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
            />
            <p className="mt-1 text-[11px] text-slate-500">
              {t('openingBalanceHint')}
            </p>
          </div>
          <div>
            <label className="label-base">{t('openingPendingCrates')}</label>
            <input
              type="number"
              inputMode="numeric"
              step="1"
              className="input-base tabular-nums"
              value={openingPendingCrates}
              onChange={(e) => setOpeningPendingCrates(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="label-base">
            {t('notes')} ({t('optional')})
          </label>
          <textarea
            className="input-base min-h-[72px]"
            placeholder={t('notesPlaceholderClient')}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}
