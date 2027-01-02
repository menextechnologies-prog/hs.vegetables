import { NextRequest, NextResponse } from 'next/server';
import { eq, desc, inArray } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  bills,
  billItems,
  billPayments,
  clients,
  ledgerTransactions,
  crateTransactions,
  shopSettings,
} from '@/db/schema';
import {
  computeBillTotals,
  generateNextBillNumber,
  getFullBillView,
  getOrCreateShopSettings,
  isBillNumberTaken,
  normalizeBillStatus,
} from '@/lib/accounting';
import { billInputSchema } from '@/lib/validation';
import { handleApiError, parsePositiveInt } from '@/lib/api-utils';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const q = (req.nextUrl.searchParams.get('q') || '').trim().toLowerCase();
    const statusParam = (req.nextUrl.searchParams.get('status') || '').trim().toUpperCase();
    const from = req.nextUrl.searchParams.get('from') || '';
    const to = req.nextUrl.searchParams.get('to') || '';
    const clientIdParam = req.nextUrl.searchParams.get('clientId');
    const clientId = clientIdParam ? parsePositiveInt(clientIdParam) : null;

    const allClients = db.select().from(clients).all();
    const clientMap = new Map(allClients.map((c) => [c.id, c]));

    let rows = db
      .select()
      .from(bills)
      .orderBy(desc(bills.billDate), desc(bills.id))
      .all()
      .map((b) => ({
        ...b,
        paymentStatus: normalizeBillStatus(b.paymentStatus),
      }));

    if (clientId) {
      rows = rows.filter((b) => b.clientId === clientId);
    }
    if (statusParam && ['CASH', 'PAID', 'PARTIAL', 'BAKI'].includes(statusParam)) {
      rows = rows.filter((b) => b.paymentStatus === statusParam);
    }
    if (from) {
      rows = rows.filter((b) => b.billDate >= from);
    }
    if (to) {
      rows = rows.filter((b) => b.billDate <= to);
    }

    const enriched = rows
      .map((bill) => ({
        ...bill,
        client: clientMap.get(bill.clientId) || null,
      }))
      .filter((bill) => {
        if (!q) return true;
        return (
          bill.billNumber.toLowerCase().includes(q) ||
          (bill.client?.name || '').toLowerCase().includes(q) ||
          (bill.client?.mobile || '').toLowerCase().includes(q) ||
          (bill.client?.city || '').toLowerCase().includes(q)
        );
      });

    const ids = enriched.map((b) => b.id);
    const itemCountMap = new Map<number, number>();
    const settlementCountMap = new Map<number, number>();
    if (ids.length > 0) {
      const items = db
        .select({ billId: billItems.billId })
        .from(billItems)
        .where(inArray(billItems.billId, ids))
        .all();
      for (const row of items) {
        itemCountMap.set(row.billId, (itemCountMap.get(row.billId) || 0) + 1);
      }

      const payments = db
        .select({ billId: billPayments.billId })
        .from(billPayments)
        .where(inArray(billPayments.billId, ids))
        .all();
      for (const row of payments) {
        settlementCountMap.set(
          row.billId,
          (settlementCountMap.get(row.billId) || 0) + 1
        );
      }
    }

    const withCounts = enriched.map((b) => ({
      ...b,
      itemCount: itemCountMap.get(b.id) || 0,
      settlementCount: settlementCountMap.get(b.id) || 0,
    }));

    const nextBill = generateNextBillNumber();

    return NextResponse.json({
      bills: withCounts,
      nextBillNumber: nextBill.billNumber,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = billInputSchema.parse(body);
    const db = getDb();

    const client = db
      .select()
      .from(clients)
      .where(eq(clients.id, data.clientId))
      .get();
    if (!client) {
      return NextResponse.json(
        { error: 'Selected client not found' },
        { status: 404 }
      );
    }

    const settings = getOrCreateShopSettings();
    const generated = generateNextBillNumber();
    const finalBillNumber = data.billNumber?.trim() || generated.billNumber;

    if (isBillNumberTaken(finalBillNumber)) {
      return NextResponse.json(
        {
          error: `Bill number "${finalBillNumber}" already exists. Please use a different number.`,
        },
        { status: 409 }
      );
    }

    const totals = computeBillTotals({
      items: data.items,
      commissionPercent: data.commissionPercent,
      commissionAmount: data.commissionAmount,
      tolaiAmount: data.tolaiAmount,
      paymentStatus: data.paymentStatus,
      paidAmount: data.paidAmount,
    });

    const now = new Date().toISOString();

    const createdId = db.transaction((tx) => {
      const [insertedBill] = tx
        .insert(bills)
        .values({
          billNumber: finalBillNumber,
          clientId: data.clientId,
          billDate: data.billDate,
          paymentStatus: totals.normalizedStatus,
          paymentMode: data.paymentMode,
          totalQty: totals.totalQty,
          totalWeight: totals.totalWeight,
          itemsSubtotal: totals.itemsSubtotal,
          commissionPercent: totals.commissionPercent,
          commissionAmount: totals.commissionAmount,
          tolaiAmount: totals.tolaiAmount,
          grandTotal: totals.grandTotal,
          paidAmount: totals.paidAmount,
          discountAmount: 0,
          remainingAmount: totals.remainingAmount,
          cratesGiven: data.cratesGiven,
          cratesReturned: data.cratesReturned,
          notes: data.notes,
          createdAt: now,
          updatedAt: now,
        })
        .returning()
        .all();

      for (const item of totals.items) {
        tx.insert(billItems)
          .values({
            billId: insertedBill.id,
            vegetableItemId: item.vegetableItemId,
            itemName: item.itemName,
            qty: item.qty,
            weight: item.weight,
            rate: item.rate,
            amount: item.amount,
            sortOrder: item.sortOrder,
          })
          .run();
      }

      if (totals.remainingAmount > 0) {
        const noteParts = [
          `Bill #${finalBillNumber} (${totals.normalizedStatus})`,
        ];
        if (totals.normalizedStatus === 'PARTIAL' && totals.paidAmount > 0) {
          noteParts.push(
            `Total ₹${totals.grandTotal.toFixed(2)}, Paid ₹${totals.paidAmount.toFixed(2)}`
          );
        }
        tx.insert(ledgerTransactions)
          .values({
            clientId: data.clientId,
            billId: insertedBill.id,
            relatedLedgerId: null,
            date: data.billDate,
            type: 'UDHAR',
            amount: totals.remainingAmount,
            paymentMode: null,
            notes: noteParts.join(' - '),
            createdAt: now,
          })
          .run();
      }

      if (data.cratesGiven > 0 || data.cratesReturned > 0) {
        tx.insert(crateTransactions)
          .values({
            clientId: data.clientId,
            billId: insertedBill.id,
            date: data.billDate,
            cratesGiven: data.cratesGiven,
            cratesReturned: data.cratesReturned,
            notes: `Bill #${finalBillNumber}`,
            createdAt: now,
          })
          .run();
      }

      let candidate = finalBillNumber;
      if (settings.billPrefix && candidate.startsWith(settings.billPrefix)) {
        candidate = candidate.slice(settings.billPrefix.length);
      }
      const trailingDigits = candidate.match(/(\d+)$/);
      if (trailingDigits) {
        const usedNum = parseInt(trailingDigits[1], 10);
        if (Number.isFinite(usedNum) && usedNum >= settings.nextBillNumber) {
          tx.update(shopSettings)
            .set({ nextBillNumber: usedNum + 1, updatedAt: now })
            .where(eq(shopSettings.id, 1))
            .run();
        }
      }

      return insertedBill.id;
    });

    const fullBill = getFullBillView(createdId);
    const nextBill = generateNextBillNumber();

    return NextResponse.json(
      { bill: fullBill, nextBillNumber: nextBill.billNumber },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
