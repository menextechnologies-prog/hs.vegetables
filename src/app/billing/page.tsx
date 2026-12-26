'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

  const editIdParam = searchParams.get('editId');
  const preselectClientId = searchParams.get('clientId');
  const editId = editIdParam && /^\d+$/.test(editIdParam) ? Number(editIdParam) : null;

  const [clients, setClients] = useState<ClientDTO[]>([]);
  const [vegetables, setVegetables] = useState<VegetableItemDTO[]>([]);
  const [loadingInit, setLoadingInit] = useState(true);

  // Client searchable dropdown
  const [selectedClient, setSelectedClient] = useState<ClientDTO | null>(null);
  const [clientQuery, setClientQuery] = useState('');
  const [clientMenuOpen, setClientMenuOpen] = useState(false);
  const [newClientModalOpen, setNewClientModalOpen] = useState(false);
  const clientDropdownRef = useRef<HTMLDivElement | null>(null);

  // For accurate live preview when editing an existing bill
  const [editOriginalSnapshot, setEditOriginalSnapshot] = useState<{
    previousBalance: number;
    lastJamaAmount: number;
    cratesBeforeBill: number;
  } | null>(null);

  // Bill metadata
  const [billNumber, setBillNumber] = useState('');
  const [billDate, setBillDate] = useState(getTodayISO());
  const [paymentStatus, setPaymentStatus] = useState<'Cash' | 'Baki' | 'Partial'>('Baki');
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI' | 'Bank' | 'Other'>('Cash');
  const [paidAmount, setPaidAmount] = useState('');
  const [cratesGiven, setCratesGiven] = useState('');
  const [cratesReturned, setCratesReturned] = useState('');
  const [notes, setNotes] = useState('');

  // Line items
  const [lines, setLines] = useState<DraftLine[]>([createEmptyLine(), createEmptyLine()]);
  const [activeSuggestRow, setActiveSuggestRow] = useState<string | null>(null);

  // Additional charges
  const [commMode, setCommMode] = useState<'amount' | 'percent'>('amount');
  const [commInput, setCommInput] = useState('');
  const [tolaiInput, setTolaiInput] = useState('');

  // Save & preview states
  const [saving, setSaving] = useState(false);
  const [savedBill, setSavedBill] = useState<FullBillViewDTO | null>(null);

  const loadMasterData = useCallback(async () => {
    const [clientsRes, itemsRes, billsMetaRes] = await Promise.all([
      fetch('/api/clients', { cache: 'no-store' }),
      fetch('/api/items?activeOnly=true', { cache: 'no-store' }),
      fetch('/api/settings', { cache: 'no-store' }),
    ]);

    const clientsJson = clientsRes.ok ? await clientsRes.json() : { clients: [] };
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
          const billRes = await fetch(`/api/bills/${editId}`, { cache: 'no-store' });
          if (!billRes.ok) {
            error('Could not find bill to edit.');
            router.push('/bills');
            return;
          }
          const { bill }: { bill: FullBillViewDTO } = await billRes.json();
          if (!active) return;

          setBillNumber(bill.billNumber);
          setBillDate(bill.billDate);
          setPaymentStatus(bill.paymentStatus);
          setPaymentMode(bill.paymentMode || 'Cash');
          setPaidAmount(
            bill.paymentStatus === 'Partial' ? String(bill.paidAmount) : ''
          );
          setCratesGiven(bill.cratesGiven > 0 ? String(bill.cratesGiven) : '');
          setCratesReturned(bill.cratesReturned > 0 ? String(bill.cratesReturned) : '');
          setNotes(bill.notes || '');

          if (bill.commissionPercent !== null && bill.commissionPercent !== undefined) {
            setCommMode('percent');
            setCommInput(String(bill.commissionPercent));
          } else {
            setCommMode('amount');
            setCommInput(bill.commissionAmount > 0 ? String(bill.commissionAmount) : '');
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

          const matched = clientList.find((c) => c.id === bill.clientId) || bill.client;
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
        error('Failed to load billing data.');
      } finally {
        if (active) setLoadingInit(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [editId, preselectClientId, loadMasterData, error, router]);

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

  // Live math calculations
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
    if (paymentStatus === 'Cash') {
      paidNum = grandTotal;
      remainingBaki = 0;
    } else if (paymentStatus === 'Baki') {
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
      commissionPercent: commMode === 'percent' && commInput !== '' ? commVal : null,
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

  const addLine = () => {
    setLines((prev) => [...prev, createEmptyLine()]);
  };

  const removeLine = (uid: string) => {
    setLines((prev) => (prev.length <= 1 ? [createEmptyLine()] : prev.filter((l) => l.uid !== uid)));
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
    setPaymentStatus('Baki');
    setPaymentMode('Cash');
    setPaidAmount('');
    setCratesGiven('');
    setCratesReturned('');
    setNotes('');
    setLines([createEmptyLine(), createEmptyLine()]);
    setCommMode('amount');
    setCommInput('');
    setTolaiInput('');
    if (editId) {
      router.replace('/billing');
    }
  };

  const handleSave = async (openPreviewAfter: boolean) => {
    if (!selectedClient) {
      error('Please select a customer first.');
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
      error('Add at least one vegetable item to the bill.');
      return;
    }

    for (const it of validItems) {
      if (!it.itemName) {
        error('Every filled row must have an item name.');
        return;
      }
      if (!Number.isFinite(it.weight) || it.weight <= 0) {
        error(`Enter weight (> 0 kg) for "${it.itemName}".`);
        return;
      }
      if (!Number.isFinite(it.rate) || it.rate < 0) {
        error(`Enter a valid rate for "${it.itemName}".`);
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
        paidAmount: paymentStatus === 'Partial' ? Number(paidAmount || 0) : 0,
        commissionPercent:
          commMode === 'percent' && commInput !== '' ? Number(commInput) : null,
        commissionAmount:
          commMode === 'amount' ? Number(commInput || 0) : computed.commissionAmount,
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
      const data = await res.json();
      if (!res.ok) {
        error(data.error || 'Could not save bill.');
        return;
      }

      success(
        editId
          ? `Bill #${data.bill.billNumber} updated!`
          : `Bill #${data.bill.billNumber} saved!`
      );

      if (openPreviewAfter) {
        setSavedBill(data.bill);
        if (!editId) {
          // Prepare fresh bill state behind the modal so closing starts clean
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
      error('Network error while saving bill.');
    } finally {
      setSaving(false);
    }
  };

  if (loadingInit) {
    return (
      <div className="card p-10 text-center text-sm text-slate-500">
        Loading billing workspace...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {editId && (
            <Link
              href="/bills"
              className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Bill History
            </Link>
          )}
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {editId ? `Edit Bill #${billNumber}` : 'New Wholesale Bill'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Amount is strictly calculated as <strong>Weight (kg) × Rate (₹/kg)</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!editId && (
            <button
              type="button"
              onClick={resetFormForNew}
              className="btn-secondary"
              disabled={saving}
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={() => handleSave(true)}
            disabled={saving}
            className="btn-primary"
          >
            <Save className="h-4 w-4" />
            {saving
              ? 'Saving...'
              : editId
              ? 'Update & Print / PDF'
              : 'Save & View PDF / Print'}
          </button>
        </div>
      </div>

      {/* Customer & Bill Metadata Card */}
      <div className="card p-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Customer Searchable Picker */}
          <div className="lg:col-span-6" ref={clientDropdownRef}>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Customer / Party *
              </label>
              <button
                type="button"
                onClick={() => setNewClientModalOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700"
              >
                <UserPlus className="h-3.5 w-3.5" /> + New Client
              </button>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="input-base pl-9 font-medium"
                placeholder="Search client by name or mobile number..."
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
                      No matching client.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setClientMenuOpen(false);
                          setNewClientModalOpen(true);
                        }}
                        className="font-bold text-brand-600 hover:underline"
                      >
                        Create new client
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
                        className="flex w-full items-center justify-between gap-2 border-b border-slate-50 px-3.5 py-2.5 text-left hover:bg-brand-50/60"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {c.name}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {[c.mobile, c.city].filter(Boolean).join(' • ') || 'No contact'}
                          </p>
                        </div>
                        <div className="shrink-0 text-right text-xs">
                          <p className="font-bold tabular-nums text-rose-700">
                            {formatINR(c.summary?.currentBalance ?? c.openingBalance)}
                          </p>
                          <p className="text-[11px] text-sky-700">
                            {c.summary?.totalPendingCrates ?? c.openingPendingCrates} cr
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {selectedClient && (
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                {selectedClient.city && (
                  <span className="text-slate-600">
                    City: <strong className="text-slate-900">{selectedClient.city}</strong>
                  </span>
                )}
                <span className="text-slate-600">
                  Prev Baki:{' '}
                  <strong className="tabular-nums text-rose-700">
                    {formatINR(computed.prevBal)}
                  </strong>
                </span>
                <span className="text-slate-600">
                  Last Jama:{' '}
                  <strong className="tabular-nums text-brand-700">
                    {formatINR(computed.lastJama)}
                  </strong>
                </span>
                <span className="text-slate-600">
                  Pending Crates:{' '}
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
              <label className="label-base">Bill No. *</label>
              <input
                type="text"
                className="input-base font-bold tabular-nums"
                value={billNumber}
                onChange={(e) => setBillNumber(e.target.value)}
              />
            </div>
            <div>
              <label className="label-base">Bill Date *</label>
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
            <label className="label-base">Payment Status *</label>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'Cash', label: 'Cash' },
                  { id: 'Baki', label: 'Baki' },
                  { id: 'Partial', label: 'Partial' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setPaymentStatus(st.id)}
                  className={`rounded-md py-1.5 text-xs font-bold transition ${
                    paymentStatus === st.id
                      ? st.id === 'Cash'
                        ? 'bg-brand-600 text-white shadow-sm'
                        : st.id === 'Baki'
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'bg-amber-500 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Conditional Partial Paid / Mode / Crates Row */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4 lg:grid-cols-6">
          {paymentStatus === 'Partial' && (
            <>
              <div>
                <label className="label-base">Paid Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={computed.grandTotal || undefined}
                  className="input-base tabular-nums font-semibold text-brand-700"
                  placeholder="0.00"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                />
              </div>
              <div>
                <label className="label-base">Remaining Baki</label>
                <div className="flex h-[38px] items-center rounded-lg border border-rose-200 bg-rose-50 px-3 text-sm font-bold tabular-nums text-rose-700">
                  {formatINR(computed.remainingBaki)}
                </div>
              </div>
            </>
          )}

          {paymentStatus !== 'Baki' && (
            <div>
              <label className="label-base">Payment Mode</label>
              <select
                className="input-base"
                value={paymentMode}
                onChange={(e) =>
                  setPaymentMode(e.target.value as 'Cash' | 'UPI' | 'Bank' | 'Other')
                }
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Bank">Bank</option>
                <option value="Other">Other</option>
              </select>
            </div>
          )}

          <div>
            <label className="label-base flex items-center gap-1">
              <Package className="h-3 w-3 text-sky-600" /> Crates Given (+)
            </label>
            <input
              type="number"
              min="0"
              step="1"
              className="input-base tabular-nums"
              placeholder="0"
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
              className="input-base tabular-nums"
              placeholder="0"
              value={cratesReturned}
              onChange={(e) => setCratesReturned(e.target.value)}
            />
          </div>

          <div
            className={
              paymentStatus === 'Partial'
                ? 'col-span-2 sm:col-span-4 lg:col-span-1'
                : paymentStatus === 'Cash'
                ? 'col-span-2 sm:col-span-1 lg:col-span-3'
                : 'col-span-2 sm:col-span-2 lg:col-span-4'
            }
          >
            <label className="label-base">Bill Notes (Optional)</label>
            <input
              type="text"
              className="input-base"
              placeholder="Tempo no., lot note..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Dynamic Line Items Table */}
      <div className="card overflow-visible">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Line Items (Particulars)
            </h2>
            <p className="text-xs text-slate-500">
              Type or choose a vegetable to auto-fill today&apos;s rate. Editable per bill.
            </p>
          </div>
          <button
            type="button"
            onClick={addLine}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> Add Row
          </button>
        </div>

        {/* Desktop Table Headers */}
        <div className="hidden grid-cols-12 gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 md:grid">
          <div className="col-span-4">Item / Particulars</div>
          <div className="col-span-2 text-right">Qty (Dagina)</div>
          <div className="col-span-2 text-right">Weight (kg)</div>
          <div className="col-span-2 text-right">Rate (₹/kg)</div>
          <div className="col-span-2 pr-8 text-right">Amount (₹)</div>
        </div>

        <div className="divide-y divide-slate-100">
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
                className="relative grid grid-cols-12 items-start gap-2 px-4 py-3 md:items-center md:px-5"
              >
                {/* Item Autocomplete */}
                <div className="relative col-span-12 md:col-span-4">
                  <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400 md:hidden">
                    Item #{idx + 1}
                  </label>
                  <input
                    type="text"
                    className="input-base font-medium"
                    placeholder="e.g., Chilli (Marcha)"
                    value={row.itemName}
                    onFocus={() => setActiveSuggestRow(row.uid)}
                    onBlur={() => {
                      window.setTimeout(() => {
                        setActiveSuggestRow((curr) =>
                          curr === row.uid ? null : curr
                        );
                      }, 160);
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
                          className="flex w-full items-center justify-between border-b border-slate-50 px-3 py-2 text-left text-xs hover:bg-brand-50"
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
                          {veg.defaultRate !== null && veg.defaultRate !== undefined && (
                            <span className="rounded bg-brand-50 px-1.5 py-0.5 font-bold tabular-nums text-brand-700">
                              ₹{veg.defaultRate.toFixed(2)}/kg
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Qty */}
                <div className="col-span-4 md:col-span-2">
                  <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400 md:hidden">
                    Qty (Dagina)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    className="input-base text-right tabular-nums"
                    placeholder="0.0"
                    value={row.qty}
                    onChange={(e) => updateLine(row.uid, { qty: e.target.value })}
                  />
                </div>

                {/* Weight */}
                <div className="col-span-4 md:col-span-2">
                  <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400 md:hidden">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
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

                {/* Rate */}
                <div className="col-span-4 md:col-span-2">
                  <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400 md:hidden">
                    Rate (₹/kg)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="input-base text-right font-medium tabular-nums"
                    placeholder="0.00"
                    value={row.rate}
                    onChange={(e) => updateLine(row.uid, { rate: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && idx === lines.length - 1) {
                        e.preventDefault();
                        addLine();
                      }
                    }}
                  />
                </div>

                {/* Amount + Remove */}
                <div className="col-span-12 flex items-center justify-between gap-2 pt-1 md:col-span-2 md:justify-end md:pt-0">
                  <span className="text-xs font-semibold text-slate-400 md:hidden">
                    Amount:
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="min-w-[82px] text-right text-sm font-bold tabular-nums text-slate-900">
                      {formatINR(row.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeLine(row.uid)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Remove row"
                      aria-label="Remove item row"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add row & Totals footer */}
        <div className="border-t-2 border-slate-200 bg-slate-50 px-5 py-3">
          <div className="grid grid-cols-12 items-center gap-2">
            <div className="col-span-12 flex items-center justify-between md:col-span-4">
              <span className="text-sm font-bold text-slate-900">
                Total ({lines.length} row{lines.length > 1 ? 's' : ''})
              </span>
              <button
                type="button"
                onClick={addLine}
                className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline md:hidden"
              >
                <Plus className="h-3.5 w-3.5" /> Add row
              </button>
            </div>
            <div className="col-span-4 text-left text-xs font-bold tabular-nums text-slate-700 md:col-span-2 md:text-right md:text-sm">
              <span className="text-slate-400 md:hidden">Qty: </span>
              {formatQty(computed.totalQty)}
            </div>
            <div className="col-span-4 text-center text-xs font-bold tabular-nums text-slate-700 md:col-span-2 md:text-right md:text-sm">
              <span className="text-slate-400 md:hidden">Wt: </span>
              {formatWeight(computed.totalWeight)} kg
            </div>
            <div className="hidden md:col-span-2 md:block" />
            <div className="col-span-4 text-right text-sm font-bold tabular-nums text-slate-900 md:col-span-2 md:pr-8 md:text-base">
              {formatINR(computed.itemsSubtotal)}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Split: Account Summary & Additional Charges */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Left: Client Account Summary Preview */}
        <div className="card p-5">
          <h3 className="text-sm font-bold text-slate-900">
            Client Account Summary (Bill Footer Preview)
          </h3>
          <p className="text-xs text-slate-500">
            {selectedClient
              ? `${selectedClient.name} • Date: ${formatDateDDMMYYYY(billDate)}`
              : 'Select a client to see live pending balance & crates.'}
          </p>

          <div className="mt-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between text-slate-600">
              <span>Last Jama Amount</span>
              <span className="font-semibold tabular-nums text-brand-700">
                {formatINR(computed.lastJama)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>Previous Balance (Aagla Baki)</span>
              <span className="font-semibold tabular-nums text-slate-900">
                {formatINR(computed.prevBal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>This Bill Unpaid (Baki)</span>
              <span className="font-semibold tabular-nums text-rose-700">
                +{formatINR(computed.remainingBaki)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-slate-900">
              <span>Total Pending Balance (Kul Baki)</span>
              <span
                className={`tabular-nums ${
                  computed.totalPendingAfter > 0
                    ? 'text-rose-700'
                    : 'text-brand-700'
                }`}
              >
                {formatINR(computed.totalPendingAfter)}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900">
              <span>Total Pending Crates After Bill</span>
              <span className="text-sm font-bold tabular-nums">
                {computed.cratesAfter}
                {(computed.cGiven > 0 || computed.cReturned > 0) && (
                  <span className="ml-1.5 font-normal text-sky-700">
                    ({computed.cratesBefore} +{computed.cGiven} -{computed.cReturned})
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Charges & Grand Total */}
        <div className="card p-5">
          <h3 className="text-sm font-bold text-slate-900">
            Additional Charges & Grand Total
          </h3>

          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Items Subtotal</span>
              <span className="font-bold tabular-nums text-slate-900">
                {formatINR(computed.itemsSubtotal)}
              </span>
            </div>

            {/* Commission with % toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-700">Commission</span>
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
                    className={`inline-flex items-center gap-0.5 rounded px-2 py-0.5 ${
                      commMode === 'amount'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500'
                    }`}
                    title="Fixed ₹ amount"
                  >
                    <IndianRupee className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (commMode === 'amount') {
                        setCommMode('percent');
                        setCommInput('');
                      }
                    }}
                    className={`inline-flex items-center gap-0.5 rounded px-2 py-0.5 ${
                      commMode === 'percent'
                        ? 'bg-white text-brand-700 shadow-sm'
                        : 'text-slate-500'
                    }`}
                    title="Calculate by % of Subtotal"
                  >
                    <Percent className="h-3 w-3" />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="input-base w-28 py-1.5 text-right font-semibold tabular-nums"
                  placeholder={commMode === 'percent' ? '%' : '0.00'}
                  value={commInput}
                  onChange={(e) => setCommInput(e.target.value)}
                />
                {commMode === 'percent' && (
                  <span className="min-w-[72px] text-right text-xs font-bold tabular-nums text-slate-600">
                    = {formatINR(computed.commissionAmount)}
                  </span>
                )}
              </div>
            </div>

            {/* Tolai */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-slate-700">
                Tolai (Weighing Charge)
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                className="input-base w-28 py-1.5 text-right font-semibold tabular-nums"
                placeholder="0.00"
                value={tolaiInput}
                onChange={(e) => setTolaiInput(e.target.value)}
              />
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl border border-brand-200 bg-brand-50 px-4 py-3">
              <span className="text-base font-bold text-brand-900">
                Grand Total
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
                className="btn-primary flex-1 py-2.5"
              >
                <Save className="h-4 w-4" />
                {saving
                  ? 'Saving...'
                  : editId
                  ? 'Update & Print / PDF'
                  : 'Save & View PDF / Print'}
              </button>
              {!editId && (
                <button
                  type="button"
                  onClick={() => handleSave(false)}
                  disabled={saving}
                  className="btn-secondary py-2.5"
                >
                  Save & New Bill
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quick "+ New Client" modal inside billing */}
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

      {/* Saved Bill PDF / Print / WhatsApp Preview Modal */}
      <BillPreviewModal
        open={Boolean(savedBill)}
        bill={savedBill}
        onClose={() => setSavedBill(null)}
      />
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense
      fallback={
        <div className="card p-10 text-center text-sm text-slate-500">
          Loading billing page...
        </div>
      }
    >
      <BillingWorkspace />
    </Suspense>
  );
}
