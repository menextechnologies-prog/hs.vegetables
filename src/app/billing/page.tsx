'use client';

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Plus,
  Trash2,
  Search,
  UserPlus,
  Percent,
  IndianRupee,
  Save,
  RotateCcw,
  ArrowLeft,
  Package,
  Loader2,
} from 'lucide-react';
import type { ClientDTO, FullBillViewDTO, VegetableItemDTO } from '@/types';
import {
  formatDateDDMMYYYY,
  formatINR,
  formatQty,
  formatWeight,
  getTodayISO,
  round2,
  round3,
} from '@/lib/format';
import { ClientFormModal } from '@/components/ClientFormModal';
import { BillPreviewModal } from '@/components/BillPreviewModal';
import { useToast } from '@/components/ToastProvider';
import { useLanguage } from '@/context/LanguageContext';
import { translatePaymentMode } from '@/lib/translations';

interface DraftLine {
  uid: string;
  vegetableItemId: number | null;
  itemName: string;
  qty: string;
  weight: string;
  rate: string;
}

function createEmptyLine(): DraftLine {
  return {
    uid: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    vegetableItemId: null,
    itemName: '',
    qty: '',
    weight: '',
    rate: '',
  };
}

function BillingWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { success, error } = useToast();
  const { t } = useLanguage();

  const editIdParam = searchParams.get('editId');
  const preselectClientId = searchParams.get('clientId');
  const editId =
    editIdParam && /^\d+$/.test(editIdParam) ? Number(editIdParam) : null;

  const [clients, setClients] = useState<ClientDTO[]>([]);
  const [vegetables, setVegetables] = useState<VegetableItemDTO[]>([]);
  const [loadingInit, setLoadingInit] = useState(true);

  const [selectedClient, setSelectedClient] = useState<ClientDTO | null>(null);
  const [clientQuery, setClientQuery] = useState('');
  const [clientMenuOpen, setClientMenuOpen] = useState(false);
  const [newClientModalOpen, setNewClientModalOpen] = useState(false);
  const clientDropdownRef = useRef<HTMLDivElement | null>(null);

  const [editOriginalSnapshot, setEditOriginalSnapshot] = useState<{
    previousBalance: number;
    lastJamaAmount: number;
    cratesBeforeBill: number;
  } | null>(null);

  const [billNumber, setBillNumber] = useState('');
  const [billDate, setBillDate] = useState(getTodayISO());
  const [paymentStatus, setPaymentStatus] = useState<
    'CASH' | 'BAKI' | 'PARTIAL'
  >('BAKI');
  const [paymentMode, setPaymentMode] = useState<
    'Cash' | 'UPI' | 'Bank' | 'Other'
  >('Cash');
  const [paidAmount, setPaidAmount] = useState('');
  const [cratesGiven, setCratesGiven] = useState('');
  const [cratesReturned, setCratesReturned] = useState('');
  const [notes, setNotes] = useState('');

  const [lines, setLines] = useState<DraftLine[]>([
    createEmptyLine(),
    createEmptyLine(),
  ]);
  const [activeSuggestRow, setActiveSuggestRow] = useState<string | null>(null);

  const [commMode, setCommMode] = useState<'amount' | 'percent'>('amount');
  const [commInput, setCommInput] = useState('');
  const [tolaiInput, setTolaiInput] = useState('');

  const [saving, setSaving] = useState(false);
  const [savedBill, setSavedBill] = useState<FullBillViewDTO | null>(null);

  const loadMasterData = useCallback(async () => {
    const [clientsRes, itemsRes, billsMetaRes] = await Promise.all([
      fetch('/api/clients', { cache: 'no-store' }),
      fetch('/api/items?activeOnly=true', { cache: 'no-store' }),
      fetch('/api/settings', { cache: 'no-store' }),
    ]);

    const clientsJson = clientsRes.ok
      ? await clientsRes.json()
      : { clients: [] };
    const itemsJson = itemsRes.ok ? await itemsRes.json() : { items: [] };
    const settingsJson = billsMetaRes.ok ? await billsMetaRes.json() : {};

    const clientList: ClientDTO[] = clientsJson.clients || [];
    setClients(clientList);
    setVegetables(itemsJson.items || []);

    return {
      clientList,
      nextBillNumber: settingsJson.previewNextBillNumber || '1001',
    };
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      setLoadingInit(true);
      try {
        const { clientList, nextBillNumber } = await loadMasterData();
        if (!active) return;

        if (editId) {
          const billRes = await fetch(`/api/bills/${editId}`, {
            cache: 'no-store',
          });
          if (!billRes.ok) {
            error(t('networkError'));
            router.push('/bills');
            return;
          }
          const { bill }: { bill: FullBillViewDTO } = await billRes.json();
          if (!active) return;

          const settledLaterCash = bill.settledCashAmount || 0;
          const initialPaidAtBilling = round2(
            Math.max(0, bill.paidAmount - settledLaterCash)
          );
          const editStatus: 'CASH' | 'BAKI' | 'PARTIAL' =
            bill.paymentStatus === 'PAID'
              ? initialPaidAtBilling <= 0.01
                ? 'BAKI'
                : 'PARTIAL'
              : bill.paymentStatus === 'CASH'
              ? 'CASH'
              : bill.paymentStatus === 'PARTIAL'
              ? 'PARTIAL'
              : 'BAKI';

          setBillNumber(bill.billNumber);
          setBillDate(bill.billDate);
          setPaymentStatus(editStatus);
          setPaymentMode(bill.paymentMode || 'Cash');
          setPaidAmount(
            editStatus === 'PARTIAL' ? String(initialPaidAtBilling) : ''
          );
          setCratesGiven(bill.cratesGiven > 0 ? String(bill.cratesGiven) : '');
          setCratesReturned(
            bill.cratesReturned > 0 ? String(bill.cratesReturned) : ''
          );
          setNotes(bill.notes || '');

          if (
            bill.commissionPercent !== null &&
            bill.commissionPercent !== undefined
          ) {
            setCommMode('percent');
            setCommInput(String(bill.commissionPercent));
          } else {
            setCommMode('amount');
            setCommInput(
              bill.commissionAmount > 0 ? String(bill.commissionAmount) : ''
            );
          }
          setTolaiInput(bill.tolaiAmount > 0 ? String(bill.tolaiAmount) : '');

          setLines(
            bill.items.length > 0
              ? bill.items.map((it, idx) => ({
                  uid: `edit-${it.id ?? idx}`,
                  vegetableItemId: it.vegetableItemId ?? null,
                  itemName: it.itemName,
                  qty: String(it.qty),
                  weight: String(it.weight),
                  rate: String(it.rate),
                }))
              : [createEmptyLine()]
          );

          const matched =
            clientList.find((c) => c.id === bill.clientId) || bill.client;
          setSelectedClient(matched);
          setClientQuery(matched.name);
          setEditOriginalSnapshot({
            previousBalance: bill.snapshot.previousBalance,
            lastJamaAmount: bill.snapshot.lastJamaAmount,
            cratesBeforeBill: bill.snapshot.cratesBeforeBill,
          });
        } else {
          setBillNumber(nextBillNumber);
          setEditOriginalSnapshot(null);
          if (preselectClientId) {
            const found = clientList.find(
              (c) => String(c.id) === preselectClientId
            );
            if (found) {
              setSelectedClient(found);
              setClientQuery(found.name);
            }
          }
        }
      } catch {
        error(t('networkError'));
      } finally {
        if (active) setLoadingInit(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [editId, preselectClientId, loadMasterData, error, router, t]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        clientDropdownRef.current &&
        !clientDropdownRef.current.contains(e.target as Node)
      ) {
        setClientMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const filteredClients = useMemo(() => {
    const q = clientQuery.trim().toLowerCase();
    if (!q || (selectedClient && q === selectedClient.name.toLowerCase())) {
      return clients.slice(0, 12);
    }
    return clients
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.mobile.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [clients, clientQuery, selectedClient]);

  const computed = useMemo(() => {
    const rowResults = lines.map((line) => {
      const qty = Math.max(0, Number(line.qty || 0) || 0);
      const weight = Math.max(0, Number(line.weight || 0) || 0);
      const rate = Math.max(0, Number(line.rate || 0) || 0);
      const amount = round2(weight * rate);
      return { ...line, qtyNum: qty, weightNum: weight, rateNum: rate, amount };
    });

    const totalQty = round2(rowResults.reduce((s, r) => s + r.qtyNum, 0));
    const totalWeight = round3(rowResults.reduce((s, r) => s + r.weightNum, 0));
    const itemsSubtotal = round2(rowResults.reduce((s, r) => s + r.amount, 0));

    const commVal = Math.max(0, Number(commInput || 0) || 0);
    const commissionAmount =
      commMode === 'percent'
        ? round2((itemsSubtotal * commVal) / 100)
        : round2(commVal);

    const tolaiAmount = round2(Math.max(0, Number(tolaiInput || 0) || 0));
    const grandTotal = round2(itemsSubtotal + commissionAmount + tolaiAmount);

    let paidNum = 0;
    let remainingBaki = 0;
    if (paymentStatus === 'CASH') {
      paidNum = grandTotal;
      remainingBaki = 0;
    } else if (paymentStatus === 'BAKI') {
      paidNum = 0;
      remainingBaki = grandTotal;
    } else {
      const raw = Math.max(0, Number(paidAmount || 0) || 0);
      paidNum = Math.min(grandTotal, round2(raw));
      remainingBaki = round2(grandTotal - paidNum);
    }

    const prevBal = editOriginalSnapshot
      ? editOriginalSnapshot.previousBalance
      : selectedClient?.summary?.currentBalance ??
        selectedClient?.openingBalance ??
        0;

    const lastJama = editOriginalSnapshot
      ? editOriginalSnapshot.lastJamaAmount
      : selectedClient?.summary?.lastJamaAmount ?? 0;

    const cratesBefore = editOriginalSnapshot
      ? editOriginalSnapshot.cratesBeforeBill
      : selectedClient?.summary?.totalPendingCrates ??
        selectedClient?.openingPendingCrates ??
        0;

    const cGiven = parseInt(cratesGiven || '0', 10) || 0;
    const cReturned = parseInt(cratesReturned || '0', 10) || 0;

    return {
      rows: rowResults,
      totalQty,
      totalWeight,
      itemsSubtotal,
      commissionPercent:
        commMode === 'percent' && commInput !== '' ? commVal : null,
      commissionAmount,
      tolaiAmount,
      grandTotal,
      paidNum,
      remainingBaki,
      prevBal,
      lastJama,
      totalPendingAfter: round2(prevBal + remainingBaki),
      cratesBefore,
      cratesAfter: cratesBefore + cGiven - cReturned,
      cGiven,
      cReturned,
    };
  }, [
    lines,
    commMode,
    commInput,
    tolaiInput,
    paymentStatus,
    paidAmount,
    selectedClient,
    editOriginalSnapshot,
    cratesGiven,
    cratesReturned,
  ]);

  const updateLine = (uid: string, patch: Partial<DraftLine>) => {
    setLines((prev) => prev.map((l) => (l.uid === uid ? { ...l, ...patch } : l)));
  };

  const addLine = () => setLines((prev) => [...prev, createEmptyLine()]);

  const removeLine = (uid: string) => {
    setLines((prev) =>
      prev.length <= 1 ? [createEmptyLine()] : prev.filter((l) => l.uid !== uid)
    );
  };

  const pickVegetable = (uid: string, veg: VegetableItemDTO) => {
    updateLine(uid, {
      vegetableItemId: veg.id,
      itemName: veg.name,
      rate:
        veg.defaultRate !== null && veg.defaultRate !== undefined
          ? String(veg.defaultRate)
          : '',
    });
    setActiveSuggestRow(null);
  };

  const resetFormForNew = async () => {
    const { nextBillNumber } = await loadMasterData();
    setSelectedClient(null);
    setClientQuery('');
    setEditOriginalSnapshot(null);
    setBillNumber(nextBillNumber);
    setBillDate(getTodayISO());
    setPaymentStatus('BAKI');
    setPaymentMode('Cash');
    setPaidAmount('');
    setCratesGiven('');
    setCratesReturned('');
    setNotes('');
    setLines([createEmptyLine(), createEmptyLine()]);
    setCommMode('amount');
    setCommInput('');
    setTolaiInput('');
    if (editId) router.replace('/billing');
  };

  const handleSave = async (openPreviewAfter: boolean) => {
    if (!selectedClient) {
      error(t('errSelectClient'));
      return;
    }

    const validItems = lines
      .filter((l) => l.itemName.trim() !== '' || Number(l.weight) > 0)
      .map((l) => ({
        vegetableItemId: l.vegetableItemId,
        itemName: l.itemName.trim(),
        qty: Math.max(0, Number(l.qty || 0) || 0),
        weight: Number(l.weight || 0),
        rate: Number(l.rate || 0),
      }));

    if (validItems.length === 0) {
      error(t('errAddOneItem'));
      return;
    }

    for (const it of validItems) {
      if (!it.itemName) {
        error(t('errAddOneItem'));
        return;
      }
      if (!Number.isFinite(it.weight) || it.weight <= 0) {
        error(`${it.itemName}: ${t('weightKg')} > 0`);
        return;
      }
      if (!Number.isFinite(it.rate) || it.rate < 0) {
        error(`${it.itemName}: ${t('ratePerKg')}`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        billNumber: billNumber.trim() || undefined,
        clientId: selectedClient.id,
        billDate,
        paymentStatus,
        paymentMode,
        paidAmount: paymentStatus === 'PARTIAL' ? Number(paidAmount || 0) : 0,
        commissionPercent:
          commMode === 'percent' && commInput !== '' ? Number(commInput) : null,
        commissionAmount:
          commMode === 'amount'
            ? Number(commInput || 0)
            : computed.commissionAmount,
        tolaiAmount: Number(tolaiInput || 0),
        cratesGiven: parseInt(cratesGiven || '0', 10) || 0,
        cratesReturned: parseInt(cratesReturned || '0', 10) || 0,
        notes: notes.trim(),
        items: validItems,
      };

      const url = editId ? `/api/bills/${editId}` : '/api/bills';
      const method = editId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        error(data.error || t('networkError'));
        return;
      }

      success(editId ? t('billUpdatedToast') : t('billSavedToast'));

      if (openPreviewAfter) {
        setSavedBill(data.bill);
        if (!editId) {
          await resetFormForNew();
        } else {
          await loadMasterData();
          setEditOriginalSnapshot({
            previousBalance: data.bill.snapshot.previousBalance,
            lastJamaAmount: data.bill.snapshot.lastJamaAmount,
            cratesBeforeBill: data.bill.snapshot.cratesBeforeBill,
          });
        }
      } else {
        await resetFormForNew();
      }
    } catch {
      error(t('networkError'));
    } finally {
      setSaving(false);
    }
  };

  if (loadingInit) {
    return (
      <div className="card p-10 text-center text-sm text-slate-500">
        {t('loadingBilling')}
      </div>
    );
  }

  return (
    <div className="space-y-4 overflow-x-hidden sm:space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {editId && (
            <Link
              href="/bills"
              className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> {t('backToBills')}
            </Link>
          )}
          <h1 className="hidden text-2xl font-bold tracking-tight text-slate-900 md:block">
            {editId ? `${t('editBillTitle')} #${billNumber}` : t('newBillTitle')}
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            {t('billingSubtitle')}
          </p>
        </div>

        <div className="hidden items-center gap-2 sm:flex">
          {!editId && (
            <button
              type="button"
              onClick={resetFormForNew}
              className="btn-secondary"
              disabled={saving}
            >
              <RotateCcw className="h-4 w-4" />
              {t('reset')}
            </button>
          )}
          <button
            type="button"
            onClick={() => handleSave(true)}
            disabled={saving}
            className="btn-primary"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {saving
              ? t('saving')
              : editId
              ? t('updateAndPrint')
              : t('saveAndViewPdf')}
          </button>
        </div>
      </div>

      {/* Customer & Bill Metadata Card (1-col / 2-col stacked on mobile) */}
      <div className="card p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Customer Picker */}
          <div className="lg:col-span-6" ref={clientDropdownRef}>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                {t('customerParty')} *
              </label>
              <button
                type="button"
                onClick={() => setNewClientModalOpen(true)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-brand-50 px-2.5 text-xs font-bold text-brand-700 hover:bg-brand-100"
              >
                <UserPlus className="h-3.5 w-3.5" /> + {t('newClient')}
              </button>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="input-base pl-9 font-medium"
                placeholder={t('searchCustomerPlaceholder')}
                value={clientQuery}
                onFocus={() => setClientMenuOpen(true)}
                onChange={(e) => {
                  setClientQuery(e.target.value);
                  setClientMenuOpen(true);
                  if (selectedClient && e.target.value !== selectedClient.name) {
                    setSelectedClient(null);
                    setEditOriginalSnapshot(null);
                  }
                }}
              />

              {clientMenuOpen && (
                <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
                  {filteredClients.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500">
                      {t('noMatchingClient')}{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setClientMenuOpen(false);
                          setNewClientModalOpen(true);
                        }}
                        className="font-bold text-brand-600 hover:underline"
                      >
                        {t('createNewClientLink')}
                      </button>
                    </div>
                  ) : (
                    filteredClients.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSelectedClient(c);
                          setClientQuery(c.name);
                          setEditOriginalSnapshot(null);
                          setClientMenuOpen(false);
                        }}
                        className="flex min-h-[48px] w-full items-center justify-between gap-2 border-b border-slate-50 px-3.5 py-2.5 text-left hover:bg-brand-50/60"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {c.name}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {[c.mobile, c.city].filter(Boolean).join(' • ') ||
                              '—'}
                          </p>
                        </div>
                        <div className="shrink-0 text-right text-xs">
                          <p className="font-bold tabular-nums text-red-700">
                            {formatINR(
                              c.summary?.currentBalance ?? c.openingBalance
                            )}
                          </p>
                          <p className="text-[11px] text-sky-700">
                            {c.summary?.totalPendingCrates ??
                              c.openingPendingCrates}{' '}
                            cr
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {selectedClient && (
              <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:flex sm:flex-wrap sm:items-center sm:gap-x-4">
                {selectedClient.city && (
                  <span className="truncate text-slate-600">
                    {t('cityLabel')}:{' '}
                    <strong className="text-slate-900">
                      {selectedClient.city}
                    </strong>
                  </span>
                )}
                <span className="truncate text-slate-600">
                  {t('prevBakiShort')}:{' '}
                  <strong className="tabular-nums text-red-700">
                    {formatINR(computed.prevBal)}
                  </strong>
                </span>
                <span className="truncate text-slate-600">
                  {t('lastJama')}:{' '}
                  <strong className="tabular-nums text-emerald-700">
                    {formatINR(computed.lastJama)}
                  </strong>
                </span>
                <span className="truncate text-slate-600">
                  {t('pendingCrates')}:{' '}
                  <strong className="tabular-nums text-sky-800">
                    {computed.cratesBefore}
                  </strong>
                </span>
              </div>
            )}
          </div>

          {/* Bill Number & Date */}
          <div className="grid grid-cols-2 gap-3 lg:col-span-3">
            <div>
              <label className="label-base">{t('billNo')} *</label>
              <input
                type="text"
                className="input-base font-bold tabular-nums"
                value={billNumber}
                onChange={(e) => setBillNumber(e.target.value)}
              />
            </div>
            <div>
              <label className="label-base">{t('billDate')} *</label>
              <input
                type="date"
                className="input-base"
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
              />
            </div>
          </div>

          {/* Payment Status */}
          <div className="lg:col-span-3">
            <label className="label-base">{t('paymentStatus')} *</label>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'CASH', labelKey: 'statusCash' },
                  { id: 'BAKI', labelKey: 'statusBaki' },
                  { id: 'PARTIAL', labelKey: 'statusPartial' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setPaymentStatus(st.id)}
                  className={`min-h-[44px] rounded-md py-1.5 text-xs font-bold transition md:min-h-[34px] ${
                    paymentStatus === st.id
                      ? st.id === 'CASH'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : st.id === 'BAKI'
                        ? 'bg-red-600 text-white shadow-sm'
                        : 'bg-amber-500 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t(st.labelKey)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Conditional Partial / Mode / Crates Row */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4 lg:grid-cols-6">
          {paymentStatus === 'PARTIAL' && (
            <>
              <div>
                <label className="label-base">{t('paidAmount')}</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  max={computed.grandTotal || undefined}
                  className="input-base font-semibold tabular-nums text-emerald-700"
                  placeholder="0.00"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                />
              </div>
              <div>
                <label className="label-base">{t('remainingBaki')}</label>
                <div className="flex min-h-[44px] items-center rounded-lg border border-red-200 bg-red-50 px-3 text-sm font-bold tabular-nums text-red-700 md:min-h-[38px]">
                  {formatINR(computed.remainingBaki)}
                </div>
              </div>
            </>
          )}

          {paymentStatus !== 'BAKI' && (
            <div className="col-span-2 sm:col-span-1">
              <label className="label-base">{t('paymentMode')}</label>
              <select
                className="input-base"
                value={paymentMode}
                onChange={(e) =>
                  setPaymentMode(
                    e.target.value as 'Cash' | 'UPI' | 'Bank' | 'Other'
                  )
                }
              >
                {(['Cash', 'UPI', 'Bank', 'Other'] as const).map((m) => (
                  <option key={m} value={m}>
                    {translatePaymentMode(m, t)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="label-base flex items-center gap-1">
              <Package className="h-3 w-3 shrink-0 text-sky-600" />
              <span className="truncate">{t('cratesGiven')}</span>
            </label>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              className="input-base tabular-nums"
              placeholder="0"
              value={cratesGiven}
              onChange={(e) => setCratesGiven(e.target.value)}
            />
          </div>

          <div>
            <label className="label-base truncate">{t('cratesReturned')}</label>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              className="input-base tabular-nums"
              placeholder="0"
              value={cratesReturned}
              onChange={(e) => setCratesReturned(e.target.value)}
            />
          </div>

          <div className="col-span-2 sm:col-span-4 lg:col-span-2">
            <label className="label-base">
              {t('billNotesLabel')} ({t('optional')})
            </label>
            <input
              type="text"
              className="input-base"
              placeholder={t('billNotesPlaceholder')}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Line Items Card — Compact Cards on Mobile, 12-Col Table on Desktop */}
      <div className="card overflow-visible">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900">
              {t('lineItemsTitle')}
            </h2>
            <p className="text-xs text-slate-500">{t('lineItemsSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={addLine}
            className="btn-secondary hidden px-3 py-1.5 text-xs md:inline-flex"
          >
            <Plus className="h-3.5 w-3.5" /> {t('addItem')}
          </button>
        </div>

        {/* Desktop Table Header */}
        <div className="hidden grid-cols-12 gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 md:grid">
          <div className="col-span-4">{t('itemParticulars')}</div>
          <div className="col-span-2 text-right">{t('qtyDagina')}</div>
          <div className="col-span-2 text-right">{t('weightKg')}</div>
          <div className="col-span-2 text-right">{t('ratePerKg')}</div>
          <div className="col-span-2 pr-8 text-right">{t('amountRs')}</div>
        </div>

        <div className="space-y-3 p-3 md:space-y-0 md:divide-y md:divide-slate-100 md:p-0">
          {computed.rows.map((row, idx) => {
            const q = row.itemName.trim().toLowerCase();
            const matches = vegetables
              .filter(
                (v) =>
                  !q ||
                  v.name.toLowerCase().includes(q) ||
                  v.gujaratiName.toLowerCase().includes(q)
              )
              .slice(0, 8);

            return (
              <div
                key={row.uid}
                className="relative rounded-xl border border-slate-200 bg-slate-50/50 p-3 md:grid md:grid-cols-12 md:items-center md:gap-2 md:rounded-none md:border-0 md:bg-transparent md:px-5 md:py-3"
              >
                {/* Mobile Card Header */}
                <div className="mb-2 flex items-center justify-between md:hidden">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    #{idx + 1} {t('item')}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeLine(row.uid)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 bg-white text-red-500 hover:bg-red-50"
                    aria-label={t('delete')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Item Autocomplete */}
                <div className="relative mb-2.5 md:col-span-4 md:mb-0">
                  <input
                    type="text"
                    className="input-base font-medium"
                    placeholder="Chilli (Marcha) / મરચા"
                    value={row.itemName}
                    onFocus={() => setActiveSuggestRow(row.uid)}
                    onBlur={() => {
                      window.setTimeout(() => {
                        setActiveSuggestRow((curr) =>
                          curr === row.uid ? null : curr
                        );
                      }, 180);
                    }}
                    onChange={(e) => {
                      updateLine(row.uid, {
                        itemName: e.target.value,
                        vegetableItemId: null,
                      });
                      setActiveSuggestRow(row.uid);
                    }}
                  />

                  {activeSuggestRow === row.uid && matches.length > 0 && (
                    <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
                      {matches.map((veg) => (
                        <button
                          key={veg.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            pickVegetable(row.uid, veg);
                          }}
                          className="flex min-h-[44px] w-full items-center justify-between border-b border-slate-50 px-3 py-2 text-left text-xs hover:bg-brand-50"
                        >
                          <span>
                            <span className="font-semibold text-slate-900">
                              {veg.name}
                            </span>
                            {veg.gujaratiName && (
                              <span className="ml-1.5 font-gujarati text-slate-500">
                                {veg.gujaratiName}
                              </span>
                            )}
                          </span>
                          {veg.defaultRate !== null &&
                            veg.defaultRate !== undefined && (
                              <span className="rounded bg-brand-50 px-1.5 py-0.5 font-bold tabular-nums text-brand-700">
                                ₹{veg.defaultRate.toFixed(2)}/kg
                              </span>
                            )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Numeric Fields Grid (3-col on mobile, spans on desktop) */}
                <div className="grid grid-cols-3 gap-2 md:col-span-6 md:grid-cols-6">
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-500 md:hidden">
                      {t('qty')}
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      min="0"
                      className="input-base text-right tabular-nums"
                      placeholder="0.0"
                      value={row.qty}
                      onChange={(e) =>
                        updateLine(row.uid, { qty: e.target.value })
                      }
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-500 md:hidden">
                      {t('weightKg')}
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.001"
                      min="0"
                      className="input-base text-right font-medium tabular-nums"
                      placeholder="0.000"
                      value={row.weight}
                      onChange={(e) =>
                        updateLine(row.uid, { weight: e.target.value })
                      }
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-500 md:hidden">
                      {t('rate')} (₹)
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      className="input-base text-right font-medium tabular-nums"
                      placeholder="0.00"
                      value={row.rate}
                      onChange={(e) =>
                        updateLine(row.uid, { rate: e.target.value })
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && idx === lines.length - 1) {
                          e.preventDefault();
                          addLine();
                        }
                      }}
                    />
                  </div>
                </div>

                {/* Amount + Desktop Remove */}
                <div className="mt-2.5 flex items-center justify-between border-t border-slate-200/70 pt-2 md:col-span-2 md:mt-0 md:justify-end md:border-0 md:pt-0">
                  <span className="text-xs font-semibold text-slate-500 md:hidden">
                    {t('amountRs')}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="min-w-[82px] text-right text-sm font-bold tabular-nums text-slate-900">
                      {formatINR(row.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeLine(row.uid)}
                      className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 md:inline-flex"
                      title={t('delete')}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Full-width Mobile "+ Add Item" Button */}
          <button
            type="button"
            onClick={addLine}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand-300 bg-brand-50/70 text-sm font-bold text-brand-700 transition hover:bg-brand-50 md:hidden"
          >
            <Plus className="h-5 w-5" />
            {t('addItem')}
          </button>
        </div>

        {/* Totals Footer */}
        <div className="border-t-2 border-slate-200 bg-slate-50 px-4 py-3 md:px-5">
          <div className="grid grid-cols-3 items-center gap-2 md:grid-cols-12">
            <div className="hidden text-sm font-bold text-slate-900 md:col-span-4 md:block">
              {t('total')} ({lines.length}{' '}
              {lines.length === 1 ? t('rowWord') : t('rowsWord')})
            </div>
            <div className="text-xs font-bold tabular-nums text-slate-700 md:col-span-2 md:text-right md:text-sm">
              <span className="block text-[10px] font-semibold uppercase text-slate-400 md:hidden">
                {t('qty')}
              </span>
              {formatQty(computed.totalQty)}
            </div>
            <div className="text-center text-xs font-bold tabular-nums text-slate-700 md:col-span-2 md:text-right md:text-sm">
              <span className="block text-[10px] font-semibold uppercase text-slate-400 md:hidden">
                {t('weight')}
              </span>
              {formatWeight(computed.totalWeight)} kg
            </div>
            <div className="hidden md:col-span-2 md:block" />
            <div className="text-right text-sm font-bold tabular-nums text-slate-900 md:col-span-2 md:pr-8 md:text-base">
              <span className="block text-[10px] font-semibold uppercase text-slate-400 md:hidden">
                {t('itemsSubtotal')}
              </span>
              {formatINR(computed.itemsSubtotal)}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Split: Account Summary & Charges */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
        {/* Right (first on mobile for quick checkout) Charges & Grand Total */}
        <div className="card order-1 p-4 sm:p-5 lg:order-2">
          <h3 className="text-sm font-bold text-slate-900">
            {t('chargesAndGrandTotal')}
          </h3>

          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">{t('itemsSubtotal')}</span>
              <span className="font-bold tabular-nums text-slate-900">
                {formatINR(computed.itemsSubtotal)}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-700">
                  {t('commission')}
                </span>
                <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      if (commMode === 'percent') {
                        setCommMode('amount');
                        setCommInput(
                          computed.commissionAmount > 0
                            ? String(computed.commissionAmount)
                            : ''
                        );
                      }
                    }}
                    className={`inline-flex min-h-[34px] items-center rounded px-2.5 ${
                      commMode === 'amount'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    <IndianRupee className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (commMode === 'amount') {
                        setCommMode('percent');
                        setCommInput('');
                      }
                    }}
                    className={`inline-flex min-h-[34px] items-center rounded px-2.5 ${
                      commMode === 'percent'
                        ? 'bg-white text-brand-700 shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    <Percent className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  className="input-base w-28 text-right font-semibold tabular-nums"
                  placeholder={commMode === 'percent' ? '%' : '0.00'}
                  value={commInput}
                  onChange={(e) => setCommInput(e.target.value)}
                />
                {commMode === 'percent' && (
                  <span className="min-w-[70px] text-right text-xs font-bold tabular-nums text-slate-600">
                    = {formatINR(computed.commissionAmount)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-slate-700">{t('tolaiFull')}</span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                className="input-base w-28 text-right font-semibold tabular-nums"
                placeholder="0.00"
                value={tolaiInput}
                onChange={(e) => setTolaiInput(e.target.value)}
              />
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl border border-brand-200 bg-brand-50 px-4 py-3">
              <span className="text-base font-bold text-brand-900">
                {t('grandTotal')}
              </span>
              <span className="text-2xl font-bold tabular-nums text-brand-800">
                {formatINR(computed.grandTotal)}
              </span>
            </div>

            <div className="flex flex-col gap-2 pt-2 sm:flex-row">
              <button
                type="button"
                onClick={() => handleSave(true)}
                disabled={saving}
                className="btn-primary min-h-[48px] flex-1"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {saving
                  ? t('saving')
                  : editId
                  ? t('updateAndPrint')
                  : t('saveAndViewPdf')}
              </button>
              {!editId && (
                <button
                  type="button"
                  onClick={() => handleSave(false)}
                  disabled={saving}
                  className="btn-secondary min-h-[44px]"
                >
                  {t('saveAndNewBill')}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Left: Client Account Summary Preview */}
        <div className="card order-2 p-4 sm:p-5 lg:order-1">
          <h3 className="text-sm font-bold text-slate-900">
            {t('accountSummaryPreview')}
          </h3>
          <p className="text-xs text-slate-500">
            {selectedClient
              ? `${selectedClient.name} • ${t('date')}: ${formatDateDDMMYYYY(billDate)}`
              : t('selectClientPreviewHint')}
          </p>

          <div className="mt-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between text-slate-600">
              <span>{t('lastJama')}</span>
              <span className="font-semibold tabular-nums text-emerald-700">
                {formatINR(computed.lastJama)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>{t('previousBalance')}</span>
              <span className="font-semibold tabular-nums text-slate-900">
                {formatINR(computed.prevBal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>{t('thisBillUnpaid')}</span>
              <span className="font-semibold tabular-nums text-red-700">
                +{formatINR(computed.remainingBaki)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-slate-900">
              <span>{t('totalPendingBalance')}</span>
              <span
                className={`tabular-nums ${
                  computed.totalPendingAfter > 0
                    ? 'text-red-700'
                    : 'text-emerald-700'
                }`}
              >
                {formatINR(computed.totalPendingAfter)}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900">
              <span>{t('pendingCratesAfterBill')}</span>
              <span className="text-sm font-bold tabular-nums">
                {computed.cratesAfter}
                {(computed.cGiven > 0 || computed.cReturned > 0) && (
                  <span className="ml-1.5 font-normal text-sky-700">
                    ({computed.cratesBefore} +{computed.cGiven} -
                    {computed.cReturned})
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>
      </div>

      <ClientFormModal
        open={newClientModalOpen}
        onClose={() => setNewClientModalOpen(false)}
        onSaved={(newClient) => {
          setClients((prev) =>
            [...prev, newClient].sort((a, b) => a.name.localeCompare(b.name))
          );
          setSelectedClient(newClient);
          setClientQuery(newClient.name);
          setEditOriginalSnapshot(null);
        }}
      />

      <BillPreviewModal
        open={Boolean(savedBill)}
        bill={savedBill}
        onClose={() => setSavedBill(null)}
      />
    </div>
  );
}

export default function BillingPage() {
  const { t } = useLanguage();
  return (
    <Suspense
      fallback={
        <div className="card p-10 text-center text-sm text-slate-500">
          {t('loadingBilling')}
        </div>
      }
    >
      <BillingWorkspace />
    </Suspense>
  );
}
