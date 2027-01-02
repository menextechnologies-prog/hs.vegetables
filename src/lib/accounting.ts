import { eq, asc, and, ne } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  clients,
  bills,
  billItems,
  billPayments,
  ledgerTransactions,
  crateTransactions,
  shopSettings,
  type Bill,
  type BillItem,
  type Client,
  type ShopSettings,
} from '@/db/schema';
import { round2, round3 } from '@/lib/format';

export type BillStatus = 'CASH' | 'PAID' | 'PARTIAL' | 'BAKI';

export interface ClientSummary {
  clientId: number;
  currentBalance: number;
  totalUdhar: number;
  totalJama: number;
  totalDiscount: number;
  totalPendingCrates: number;
  totalCratesGiven: number;
  totalCratesReturned: number;
  lastJamaAmount: number;
  lastJamaDate: string | null;
  lastJamaMode: string | null;
  billCount: number;
}

export interface BillAccountSnapshot {
  lastJamaAmount: number;
  lastJamaDate: string | null;
  previousBalance: number;
  billUnpaidAmount: number;
  totalPendingBalance: number;
  cratesBeforeBill: number;
  totalPendingCrates: number;
}

export interface FullBillView extends Bill {
  client: Client;
  items: BillItem[];
  snapshot: BillAccountSnapshot;
  settings: ShopSettings;
  settledCashAmount: number;
  settledDiscountAmount: number;
  settlementCount: number;
}

export function normalizeBillStatus(raw: string | null | undefined): BillStatus {
  const upper = String(raw || '').trim().toUpperCase();
  if (upper === 'CASH') return 'CASH';
  if (upper === 'PAID') return 'PAID';
  if (upper === 'PARTIAL') return 'PARTIAL';
  return 'BAKI';
}

export function getOrCreateShopSettings(): ShopSettings {
  const db = getDb();
  const row = db
    .select()
    .from(shopSettings)
    .where(eq(shopSettings.id, 1))
    .get();
  if (row) return row;

  const now = new Date().toISOString();
  const created: ShopSettings = {
    id: 1,
    shopName: 'H.S. Vegetable',
    shopSubtitle: 'Wholesale Vegetable Merchant & Commission Agent',
    address: 'Shop No. 12, APMC Market Yard, Sardar Patel Subzi Mandi',
    mobiles: '98250 12345, 98250 67890',
    billPrefix: '',
    nextBillNumber: 1001,
    defaultLanguage: 'en',
    defaultPaperSize: 'A5',
    showLogoOnBill: false,
    updatedAt: now,
  };
  db.insert(shopSettings).values(created).onConflictDoNothing().run();
  return created;
}

export function generateNextBillNumber(): {
  billNumber: string;
  numericValue: number;
  prefix: string;
} {
  const db = getDb();
  const settings = getOrCreateShopSettings();
  const prefix = settings.billPrefix || '';

  const allBills = db.select({ billNumber: bills.billNumber }).from(bills).all();
  let maxNum = settings.nextBillNumber - 1;

  for (const row of allBills) {
    let candidate = row.billNumber;
    if (prefix && candidate.startsWith(prefix)) {
      candidate = candidate.slice(prefix.length);
    }
    const trailingDigits = candidate.match(/(\d+)$/);
    if (trailingDigits) {
      const parsed = parseInt(trailingDigits[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }

  const nextNum = Math.max(settings.nextBillNumber, maxNum + 1);
  const formatted = prefix
    ? `${prefix}${String(nextNum).padStart(4, '0')}`
    : String(nextNum);

  return {
    billNumber: formatted,
    numericValue: nextNum,
    prefix,
  };
}

export function computeClientSummary(client: Client): ClientSummary {
  const db = getDb();

  const ledgerRows = db
    .select()
    .from(ledgerTransactions)
    .where(eq(ledgerTransactions.clientId, client.id))
    .all();

  let totalUdhar = 0;
  let totalJama = 0;
  let totalDiscount = 0;
  let lastJamaRow: (typeof ledgerRows)[number] | null = null;

  for (const tx of ledgerRows) {
    if (tx.type === 'UDHAR') {
      totalUdhar += tx.amount;
    } else if (tx.type === 'JAMA') {
      totalJama += tx.amount;
      if (
        !lastJamaRow ||
        tx.date > lastJamaRow.date ||
        (tx.date === lastJamaRow.date && tx.id > lastJamaRow.id)
      ) {
        lastJamaRow = tx;
      }
    } else if (tx.type === 'DISCOUNT') {
      totalDiscount += tx.amount;
    }
  }

  const crateRows = db
    .select()
    .from(crateTransactions)
    .where(eq(crateTransactions.clientId, client.id))
    .all();

  let totalCratesGiven = 0;
  let totalCratesReturned = 0;
  for (const cr of crateRows) {
    totalCratesGiven += cr.cratesGiven;
    totalCratesReturned += cr.cratesReturned;
  }

  const billRows = db
    .select({ id: bills.id })
    .from(bills)
    .where(eq(bills.clientId, client.id))
    .all();

  return {
    clientId: client.id,
    currentBalance: round2(
      client.openingBalance + totalUdhar - totalJama - totalDiscount
    ),
    totalUdhar: round2(totalUdhar),
    totalJama: round2(totalJama),
    totalDiscount: round2(totalDiscount),
    totalPendingCrates:
      client.openingPendingCrates + totalCratesGiven - totalCratesReturned,
    totalCratesGiven,
    totalCratesReturned,
    lastJamaAmount: lastJamaRow ? round2(lastJamaRow.amount) : 0,
    lastJamaDate: lastJamaRow ? lastJamaRow.date : null,
    lastJamaMode: lastJamaRow ? lastJamaRow.paymentMode : null,
    billCount: billRows.length,
  };
}

export function getClientSummaryById(clientId: number): ClientSummary | null {
  const db = getDb();
  const client = db
    .select()
    .from(clients)
    .where(eq(clients.id, clientId))
    .get();
  if (!client) return null;
  return computeClientSummary(client);
}

function isBeforeBill(
  txDate: string,
  txCreatedAt: string,
  txBillId: number | null,
  bill: Bill
): boolean {
  if (txDate < bill.billDate) return true;
  if (txDate > bill.billDate) return false;
  if (txCreatedAt < bill.createdAt) return true;
  if (txCreatedAt > bill.createdAt) return false;
  if (txBillId !== null && txBillId < bill.id) return true;
  return false;
}

export function computeBillAccountSnapshot(
  bill: Bill,
  client: Client
): BillAccountSnapshot {
  const db = getDb();

  const ledgerRows = db
    .select()
    .from(ledgerTransactions)
    .where(eq(ledgerTransactions.clientId, client.id))
    .all();

  let udharBefore = 0;
  let jamaBefore = 0;
  let discountBefore = 0;
  let lastJamaRow: (typeof ledgerRows)[number] | null = null;

  for (const tx of ledgerRows) {
    if (tx.billId === bill.id) continue;
    if (!isBeforeBill(tx.date, tx.createdAt, tx.billId, bill)) continue;

    if (tx.type === 'UDHAR') {
      udharBefore += tx.amount;
    } else if (tx.type === 'JAMA') {
      jamaBefore += tx.amount;
      if (
        !lastJamaRow ||
        tx.date > lastJamaRow.date ||
        (tx.date === lastJamaRow.date && tx.id > lastJamaRow.id)
      ) {
        lastJamaRow = tx;
      }
    } else if (tx.type === 'DISCOUNT') {
      discountBefore += tx.amount;
    }
  }

  const previousBalance = round2(
    client.openingBalance + udharBefore - jamaBefore - discountBefore
  );
  const billUnpaidAmount = round2(bill.remainingAmount);
  const totalPendingBalance = round2(previousBalance + billUnpaidAmount);

  const crateRows = db
    .select()
    .from(crateTransactions)
    .where(eq(crateTransactions.clientId, client.id))
    .all();

  let cratesGivenBefore = 0;
  let cratesReturnedBefore = 0;
  for (const cr of crateRows) {
    if (cr.billId === bill.id) continue;
    if (!isBeforeBill(cr.date, cr.createdAt, cr.billId, bill)) continue;
    cratesGivenBefore += cr.cratesGiven;
    cratesReturnedBefore += cr.cratesReturned;
  }

  const cratesBeforeBill =
    client.openingPendingCrates + cratesGivenBefore - cratesReturnedBefore;
  const totalPendingCrates =
    cratesBeforeBill + (bill.cratesGiven || 0) - (bill.cratesReturned || 0);

  return {
    lastJamaAmount: lastJamaRow ? round2(lastJamaRow.amount) : 0,
    lastJamaDate: lastJamaRow ? lastJamaRow.date : null,
    previousBalance,
    billUnpaidAmount,
    totalPendingBalance,
    cratesBeforeBill,
    totalPendingCrates,
  };
}

export function getBillSettlementTotals(billId: number): {
  settledCash: number;
  settledDiscount: number;
  count: number;
} {
  const db = getDb();
  const rows = db
    .select()
    .from(billPayments)
    .where(eq(billPayments.billId, billId))
    .all();

  let settledCash = 0;
  let settledDiscount = 0;
  for (const r of rows) {
    settledCash += r.amountPaid;
    settledDiscount += r.discountApplied;
  }

  return {
    settledCash: round2(settledCash),
    settledDiscount: round2(settledDiscount),
    count: rows.length,
  };
}

export function getFullBillView(billId: number): FullBillView | null {
  const db = getDb();
  const bill = db.select().from(bills).where(eq(bills.id, billId)).get();
  if (!bill) return null;

  const client = db
    .select()
    .from(clients)
    .where(eq(clients.id, bill.clientId))
    .get();
  if (!client) return null;

  const items = db
    .select()
    .from(billItems)
    .where(eq(billItems.billId, bill.id))
    .orderBy(asc(billItems.sortOrder), asc(billItems.id))
    .all();

  const snapshot = computeBillAccountSnapshot(bill, client);
  const settings = getOrCreateShopSettings();
  const settlements = getBillSettlementTotals(bill.id);

  return {
    ...bill,
    paymentStatus: normalizeBillStatus(bill.paymentStatus),
    client,
    items,
    snapshot,
    settings,
    settledCashAmount: settlements.settledCash,
    settledDiscountAmount: settlements.settledDiscount,
    settlementCount: settlements.count,
  };
}

export function computeBillTotals(input: {
  items: Array<{
    vegetableItemId?: number | null;
    itemName: string;
    qty: number;
    weight: number;
    rate: number;
  }>;
  commissionPercent?: number | null;
  commissionAmount?: number;
  tolaiAmount?: number;
  paymentStatus: 'CASH' | 'BAKI' | 'PARTIAL' | 'PAID';
  paidAmount?: number;
}) {
  const computedItems = input.items.map((item, index) => {
    const qty = round2(Math.max(0, Number(item.qty || 0)));
    const weight = round3(Math.max(0, Number(item.weight || 0)));
    const rate = round2(Math.max(0, Number(item.rate || 0)));
    const amount = round2(weight * rate);
    return {
      vegetableItemId: item.vegetableItemId ?? null,
      itemName: item.itemName.trim(),
      qty,
      weight,
      rate,
      amount,
      sortOrder: index,
    };
  });

  const totalQty = round2(computedItems.reduce((sum, i) => sum + i.qty, 0));
  const totalWeight = round3(
    computedItems.reduce((sum, i) => sum + i.weight, 0)
  );
  const itemsSubtotal = round2(
    computedItems.reduce((sum, i) => sum + i.amount, 0)
  );

  const commissionPercent =
    input.commissionPercent !== null &&
    input.commissionPercent !== undefined &&
    Number.isFinite(input.commissionPercent)
      ? round2(Math.max(0, input.commissionPercent))
      : null;

  const commissionAmount =
    commissionPercent !== null
      ? round2((itemsSubtotal * commissionPercent) / 100)
      : round2(Math.max(0, Number(input.commissionAmount || 0)));

  const tolaiAmount = round2(Math.max(0, Number(input.tolaiAmount || 0)));
  const grandTotal = round2(itemsSubtotal + commissionAmount + tolaiAmount);

  const status = normalizeBillStatus(input.paymentStatus);
  let initialPaid = 0;
  let initialRemaining = 0;

  if (status === 'CASH' || status === 'PAID') {
    initialPaid = grandTotal;
    initialRemaining = 0;
  } else if (status === 'BAKI') {
    initialPaid = 0;
    initialRemaining = grandTotal;
  } else {
    const rawPaid = round2(Math.max(0, Number(input.paidAmount || 0)));
    initialPaid = Math.min(grandTotal, rawPaid);
    initialRemaining = round2(grandTotal - initialPaid);
  }

  return {
    items: computedItems,
    totalQty,
    totalWeight,
    itemsSubtotal,
    commissionPercent,
    commissionAmount,
    tolaiAmount,
    grandTotal,
    paidAmount: initialPaid,
    remainingAmount: initialRemaining,
    normalizedStatus: status === 'PAID' ? 'CASH' : status,
  };
}

export function isBillNumberTaken(
  billNumber: string,
  excludeBillId?: number
): boolean {
  const db = getDb();
  const row = excludeBillId
    ? db
        .select({ id: bills.id })
        .from(bills)
        .where(
          and(eq(bills.billNumber, billNumber), ne(bills.id, excludeBillId))
        )
        .get()
    : db
        .select({ id: bills.id })
        .from(bills)
        .where(eq(bills.billNumber, billNumber))
        .get();
  return Boolean(row);
}

/**
 * Recomputes a bill's payment status cleanly from its totals and settlements.
 * Residual <= ₹0.01 is treated as 0 and cleared ('PAID' if settled via Jama/Discount).
 */
export function resolveBillStatusAfterSettlement(params: {
  grandTotal: number;
  paidAmount: number;
  discountAmount: number;
  hasSettlements: boolean;
}): {
  paidAmount: number;
  discountAmount: number;
  remainingAmount: number;
  paymentStatus: BillStatus;
} {
  const paidAmount = round2(Math.max(0, params.paidAmount));
  const discountAmount = round2(Math.max(0, params.discountAmount));
  let remainingAmount = round2(
    Math.max(0, params.grandTotal - paidAmount - discountAmount)
  );

  let paymentStatus: BillStatus;
  if (remainingAmount <= 0.01) {
    remainingAmount = 0;
    paymentStatus = params.hasSettlements || discountAmount > 0 ? 'PAID' : 'CASH';
  } else if (paidAmount + discountAmount > 0) {
    paymentStatus = 'PARTIAL';
  } else {
    paymentStatus = 'BAKI';
  }

  return { paidAmount, discountAmount, remainingAmount, paymentStatus };
}
