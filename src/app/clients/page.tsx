'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  UserPlus,
  BookOpen,
  ArrowDownLeft,
  Pencil,
  Trash2,
  FilePlus2,
  MapPin,
  Phone,
  Package,
} from 'lucide-react';
import type { ClientDTO } from '@/types';
import { formatDateDDMMYYYY, formatINR } from '@/lib/format';
import { ClientFormModal } from '@/components/ClientFormModal';
import { JamaModal } from '@/components/JamaModal';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useToast } from '@/components/ToastProvider';
import { useLanguage } from '@/context/LanguageContext';

export default function ClientsPage() {
  const { success, error } = useToast();
  const { t } = useLanguage();
  const [clients, setClients] = useState<ClientDTO[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientDTO | null>(null);
  const [jamaClient, setJamaClient] = useState<ClientDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClientDTO | null>(null);
  const [deleteMessage, setDeleteMessage] = useState('');
  const [forceDelete, setForceDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadClients = useCallback(
    async (q: string) => {
      setLoading(true);
      try {
        const url = q
          ? `/api/clients?q=${encodeURIComponent(q)}`
          : '/api/clients';
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error();
        const json = await res.json();
        setClients(json.clients || []);
      } catch {
        error(t('networkError'));
      } finally {
        setLoading(false);
      }
    },
    [error, t]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => loadClients(search), 180);
    return () => window.clearTimeout(timer);
  }, [search, loadClients]);

  const totalPendingBalance = clients.reduce(
    (sum, c) => sum + Math.max(0, c.summary?.currentBalance || 0),
    0
  );
  const totalPendingCrates = clients.reduce(
    (sum, c) => sum + Math.max(0, c.summary?.totalPendingCrates || 0),
    0
  );

  const handleDeleteClick = (client: ClientDTO) => {
    const billCount = client.summary?.billCount || 0;
    setDeleteTarget(client);
    if (billCount > 0) {
      setForceDelete(true);
      setDeleteMessage(
        `${client.name} (${billCount} ${t('bills')}) — ${t('deleteClientConfirmSimple')}`
      );
    } else {
      setForceDelete(false);
      setDeleteMessage(`${client.name}: ${t('deleteClientConfirmSimple')}`);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const url = forceDelete
        ? `/api/clients/${deleteTarget.id}?force=true`
        : `/api/clients/${deleteTarget.id}`;
      const res = await fetch(url, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        error(data.error || t('networkError'));
        return;
      }
      success(t('clientDeleted'));
      setDeleteTarget(null);
      loadClients(search);
    } catch {
      error(t('networkError'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4 overflow-x-hidden sm:space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="hidden text-2xl font-bold tracking-tight text-slate-900 md:block">
            {t('clientsTitle')}
          </h1>
          <p className="text-sm text-slate-500">{t('clientsSubtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingClient(null);
            setFormOpen(true);
          }}
          className="btn-primary w-full sm:w-auto"
        >
          <UserPlus className="h-4 w-4" />
          {t('newClient')}
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="card p-3 sm:p-4">
          <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">
            {t('totalClients')}
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 sm:text-xl">
            {clients.length}
          </p>
        </div>
        <div className="card p-3 sm:p-4">
          <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">
            {t('totalPendingBalance')}
          </p>
          <p className="mt-1 truncate text-base font-bold tabular-nums text-red-700 sm:text-xl">
            {formatINR(totalPendingBalance)}
          </p>
        </div>
        <div className="card p-3 sm:p-4">
          <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">
            {t('pendingCrates')}
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-sky-700 sm:text-xl">
            {totalPendingCrates}
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="card p-2.5 sm:p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            className="input-base border-0 bg-slate-50 pl-9 focus:bg-white"
            placeholder={t('searchClientsPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Desktop Table */}
      <div className="card hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">{t('clientName')}</th>
                <th className="px-4 py-3">
                  {t('mobileNumber')} / {t('cityLabel')}
                </th>
                <th className="px-4 py-3 text-right">{t('lastJama')}</th>
                <th className="px-4 py-3 text-right">{t('pendingCrates')}</th>
                <th className="px-4 py-3 text-right">
                  {t('totalPendingBalance')}
                </th>
                <th className="px-5 py-3 text-right">{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && clients.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    {t('loadingClients')}
                  </td>
                </tr>
              ) : clients.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    {t('noClientsFound')}
                  </td>
                </tr>
              ) : (
                clients.map((c) => {
                  const bal = c.summary?.currentBalance ?? c.openingBalance;
                  const crates =
                    c.summary?.totalPendingCrates ?? c.openingPendingCrates;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/clients/${c.id}`}
                          className="font-bold text-slate-900 hover:text-brand-700"
                        >
                          {c.name}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {c.summary?.billCount || 0} {t('bills')}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        <div>{c.mobile || '—'}</div>
                        <div className="text-xs text-slate-400">
                          {c.city || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        {c.summary && c.summary.lastJamaAmount > 0 ? (
                          <div>
                            <div className="font-semibold text-emerald-700">
                              {formatINR(c.summary.lastJamaAmount)}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {formatDateDDMMYYYY(c.summary.lastJamaDate)}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                            crates > 0
                              ? 'bg-sky-50 text-sky-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {crates}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold tabular-nums">
                        <span
                          className={
                            bal > 0
                              ? 'text-red-700'
                              : bal < 0
                              ? 'text-emerald-700'
                              : 'text-slate-600'
                          }
                        >
                          {formatINR(bal)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/clients/${c.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            {t('khata')}
                          </Link>
                          <button
                            type="button"
                            onClick={() => setJamaClient(c)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <ArrowDownLeft className="h-3.5 w-3.5" />
                            {t('jama')}
                          </button>
                          <Link
                            href={`/billing?clientId=${c.id}`}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-brand-700"
                            title={t('navNewBill')}
                          >
                            <FilePlus2 className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingClient(c);
                              setFormOpen(true);
                            }}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title={t('edit')}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteClick(c)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                            title={t('delete')}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {loading && clients.length === 0 ? (
          <div className="card p-6 text-center text-sm text-slate-500">
            {t('loadingClients')}
          </div>
        ) : clients.length === 0 ? (
          <div className="card p-6 text-center text-sm text-slate-500">
            {t('noClientsFound')}
          </div>
        ) : (
          clients.map((c) => {
            const bal = c.summary?.currentBalance ?? c.openingBalance;
            const crates =
              c.summary?.totalPendingCrates ?? c.openingPendingCrates;
            return (
              <div key={c.id} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/clients/${c.id}`} className="min-w-0 flex-1">
                    <h3 className="truncate text-base font-bold text-slate-900">
                      {c.name}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                      {c.mobile && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" /> {c.mobile}
                        </span>
                      )}
                      {c.city && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" /> {c.city}
                        </span>
                      )}
                    </div>
                  </Link>
                  <div className="shrink-0 text-right">
                    <p
                      className={`text-base font-bold tabular-nums ${
                        bal > 0
                          ? 'text-red-700'
                          : bal < 0
                          ? 'text-emerald-700'
                          : 'text-slate-700'
                      }`}
                    >
                      {formatINR(bal)}
                    </p>
                    <p className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700">
                      <Package className="h-3 w-3" /> {crates}{' '}
                      {t('cratesUnit')}
                    </p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-2 border-t border-slate-100 pt-3">
                  <Link
                    href={`/clients/${c.id}`}
                    className="btn-secondary col-span-2 px-2 text-xs"
                  >
                    <BookOpen className="h-3.5 w-3.5" /> {t('khata')}
                  </Link>
                  <button
                    type="button"
                    onClick={() => setJamaClient(c)}
                    className="btn-primary col-span-1 px-2 text-xs"
                    title={t('jama')}
                  >
                    <ArrowDownLeft className="h-4 w-4" />
                  </button>
                  <Link
                    href={`/billing?clientId=${c.id}`}
                    className="btn-secondary col-span-1 px-2 text-xs"
                    title={t('navNewBill')}
                  >
                    <FilePlus2 className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>

      <ClientFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        client={editingClient}
        onSaved={() => loadClients(search)}
      />

      <JamaModal
        open={Boolean(jamaClient)}
        onClose={() => setJamaClient(null)}
        fixedClient={jamaClient}
        onSaved={() => loadClients(search)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('deleteClientTitle')}
        message={deleteMessage}
        confirmLabel={forceDelete ? t('deleteClientWithHistory') : t('delete')}
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
