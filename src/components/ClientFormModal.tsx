'use client';

import React, { useEffect, useState } from 'react';
import { Modal } from './Modal';
import type { ClientDTO } from '@/types';
import { useToast } from './ToastProvider';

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
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [city, setCity] = useState('');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [openingPendingCrates, setOpeningPendingCrates] = useState('0');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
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
  }, [open, client]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      error('Please enter client name.');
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
      const data = await res.json();
      if (!res.ok) {
        error(data.error || 'Could not save client.');
        return;
      }
      success(client ? 'Client updated.' : 'Client added.');
      onSaved(data.client);
      onClose();
    } catch {
      error('Network error while saving client.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={client ? 'Edit Client Profile' : 'New Client Profile'}
      subtitle="Add customer details, opening balance (aagla baki), and opening pending crates."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label-base">Client Name *</label>
          <input
            type="text"
            className="input-base"
            placeholder="e.g., Rameshbhai Patel"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="label-base">Mobile Number</label>
            <input
              type="tel"
              className="input-base"
              placeholder="10-digit WhatsApp no."
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              maxLength={15}
            />
          </div>
          <div>
            <label className="label-base">City / Area</label>
            <input
              type="text"
              className="input-base"
              placeholder="e.g., Surat / Navsari"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="label-base">Opening Balance (₹)</label>
            <input
              type="number"
              step="0.01"
              className="input-base tabular-nums"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Positive = Udhar (client owes you).
            </p>
          </div>
          <div>
            <label className="label-base">Opening Pending Crates</label>
            <input
              type="number"
              step="1"
              className="input-base tabular-nums"
              value={openingPendingCrates}
              onChange={(e) => setOpeningPendingCrates(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="label-base">Notes (Optional)</label>
          <textarea
            className="input-base min-h-[68px]"
            placeholder="Shop address, reference, or credit notes..."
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
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : client ? 'Save Changes' : 'Add Client'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
