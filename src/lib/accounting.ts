import { eq, asc, and, ne } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  clients,
  bills,
  billItems,
  ledgerTransactions,
  crateTransactions,
  shopSettings,
  type Bill,
  type BillItem,
  type Client,
  type ShopSettings,
} from '@/db/schema';
import { round2, round3 } from '@/lib/format';

export interface ClientSummary {
  clientId: number;
  currentBalance: number;
  totalUdhar: number;
  totalJama: number;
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
    currentBalance: round2(client.openingBalance + totalUdhar - totalJama),
    totalUdhar: round2(totalUdhar),
    totalJama: round2(totalJama),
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

/**
 * Determines if a transaction chronologically precedes a given bill.
 * Used so reprinting an older bill shows the exact Previous Balance,
 * Last Jama, and Pending Crates as of that bill (while dynamically reflecting
 * edits/deletes of earlier records).
 */
function isBeforeBill(
  txDate: string,
  txCreatedAt: string,
  txBillId: number | null,
  bill: Bill
): boolean {
  if (txDate < bill.billDate) return true;
  if (txDate > bill.billDate) return false;
  // Same date: compare creation time, breaking ties by bill id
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
    }
  }

  const previousBalance = round2(client.openingBalance + udharBefore - jamaBefore);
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

  return {
    ...bill,
    client,
    items,
    snapshot,
    settings,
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
  paymentStatus: 'Cash' | 'Baki' | 'Partial';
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

  let paidAmount = 0;
  let remainingAmount = 0;

  if (input.paymentStatus === 'Cash') {
    paidAmount = grandTotal;
    remainingAmount = 0;
  } else if (input.paymentStatus === 'Baki') {
    paidAmount = 0;
    remainingAmount = grandTotal;
  } else {
    const rawPaid = round2(Math.max(0, Number(input.paidAmount || 0)));
    paidAmount = Math.min(grandTotal, rawPaid);
    remainingAmount = round2(grandTotal - paidAmount);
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
    paidAmount,
    remainingAmount,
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
