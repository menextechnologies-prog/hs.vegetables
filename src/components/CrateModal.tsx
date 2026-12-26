'use client';

import React, { useEffect, useState } from 'react';
import { Modal } from './Modal';
import type { ClientDTO } from '@/types';
import { getTodayISO } from '@/lib/format';
import { useToast } from './ToastProvider';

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
  const [date, setDate] = useState(getTodayISO());
  const [cratesGiven, setCratesGiven] = useState('0');
  const [cratesReturned, setCratesReturned] = useState('0');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDate(getTodayISO());
    setCratesGiven('0');
    setCratesReturned('0');
    setNotes('');
  }, [open]);

  const given = parseInt(cratesGiven || '0', 10) || 0;
  const returned = parseInt(cratesReturned || '0', 10) || 0;
  const previewPending = currentPendingCrates + given - returned;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (given <= 0 && returned <= 0) {
      error('Enter crates given or crates returned.');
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
      const data = await res.json();
      if (!res.ok) {
        error(data.error || 'Could not update crates.');
        return;
      }
      success('Crate entry saved.');
      onSaved();
      onClose();
    } catch {
      error('Network error while saving crate entry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Update Crates / Bardana"
      subtitle={`${client.name} • Current Pending: ${currentPendingCrates} crates`}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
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

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-base">Crates Given (+)</label>
            <input
              type="number"
              min="0"
              step="1"
              className="input-base tabular-nums font-semibold"
              value={cratesGiven}
              onChange={(e) => setCratesGiven(e.target.value)}
            />
          </div>
          <div>
            <label className="label-base">Crates Returned (-)</label>
            <input
              type="number"
              min="0"
              step="1"
              className="input-base tabular-nums font-semibold"
              value={cratesReturned}
              onChange={(e) => setCratesReturned(e.target.value)}
              autoFocus
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-sm">
          <span className="font-medium text-sky-900">New Pending Crates</span>
          <span className="text-base font-bold tabular-nums text-sky-900">
            {previewPending}
          </span>
        </div>

        <div>
          <label className="label-base">Notes (Optional)</label>
          <input
            type="text"
            className="input-base"
            placeholder="e.g., 10 empty crates returned by tempo"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : 'Save Crates'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
