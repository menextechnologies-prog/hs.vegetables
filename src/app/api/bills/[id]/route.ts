import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  bills,
  billItems,
  billPayments,
  clients,
  ledgerTransactions,
  crateTransactions,
} from '@/db/schema';
import {
  computeBillTotals,
  getBillSettlementTotals,
  getFullBillView,
  isBillNumberTaken,
  resolveBillStatusAfterSettlement,
} from '@/lib/accounting';
import { billInputSchema } from '@/lib/validation';
import { handleApiError, parsePositiveInt } from '@/lib/api-utils';
import { round2 } from '@/lib/format';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const id = parsePositiveInt(context.params.id);
    if (!id) {
      return NextResponse.json({ error: 'Invalid bill ID' }, { status: 400 });
    }

    const fullBill = getFullBillView(id);
    if (!fullBill) {
      return NextResponse.json({ error: 'Bill not found' }, { status: 404 });
    }

    return NextResponse.json({ bill: fullBill });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const id = parsePositiveInt(context.params.id);
    if (!id) {
      return NextResponse.json({ error: 'Invalid bill ID' }, { status: 400 });
    }

    const body = await req.json();
    const data = billInputSchema.parse(body);
    const db = getDb();

    const existing = db.select().from(bills).where(eq(bills.id, id)).get();
    if (!existing) {
      return NextResponse.json({ error: 'Bill not found' }, { status: 404 });
    }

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

    const finalBillNumber = data.billNumber?.trim() || existing.billNumber;
    if (isBillNumberTaken(finalBillNumber, id)) {
      return NextResponse.json(
        { error: `Bill number "${finalBillNumber}" is already used.` },
        { status: 409 }
      );
    }

    const settlements = getBillSettlementTotals(id);
    if (settlements.count > 0 && existing.clientId !== data.clientId) {
      return NextResponse.json(
        {
          error:
            'Cannot change customer on a bill that has Jama settlements. Delete the linked Jama entry first.',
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

    // If bill already has Jama/Discount settlements linked, preserve them safely
    const combinedPaid = round2(totals.paidAmount + settlements.settledCash);
    const combinedDiscount = round2(settlements.settledDiscount);

    if (
      settlements.count > 0 &&
      combinedPaid + combinedDiscount > totals.grandTotal + 0.01
    ) {
      return NextResponse.json(
        {
          error: `This bill already has ₹${round2(
            settlements.settledCash + settlements.settledDiscount
          ).toFixed(
            2
          )} settled via Jama/Discount. Delete the linked Jama entry before reducing the bill total or marking it paid.`,
        },
        { status: 409 }
      );
    }

    const finalPayment = resolveBillStatusAfterSettlement({
      grandTotal: totals.grandTotal,
      paidAmount: combinedPaid,
      discountAmount: combinedDiscount,
      hasSettlements: settlements.count > 0,
    });

    // The UDHAR ledger row represents the original unpaid credit at billing time
    const originalCreditUdhar = round2(
      Math.max(0, totals.grandTotal - totals.paidAmount)
    );

    const now = new Date().toISOString();
    const ledgerTimestamp = existing.createdAt;

    db.transaction((tx) => {
      tx.update(bills)
        .set({
          billNumber: finalBillNumber,
          clientId: data.clientId,
          billDate: data.billDate,
          paymentStatus: finalPayment.paymentStatus,
          paymentMode: data.paymentMode,
          totalQty: totals.totalQty,
          totalWeight: totals.totalWeight,
          itemsSubtotal: totals.itemsSubtotal,
          commissionPercent: totals.commissionPercent,
          commissionAmount: totals.commissionAmount,
          tolaiAmount: totals.tolaiAmount,
          grandTotal: totals.grandTotal,
          paidAmount: finalPayment.paidAmount,
          discountAmount: finalPayment.discountAmount,
          remainingAmount: finalPayment.remainingAmount,
          cratesGiven: data.cratesGiven,
          cratesReturned: data.cratesReturned,
          notes: data.notes,
          updatedAt: now,
        })
        .where(eq(bills.id, id))
        .run();

      tx.delete(billItems).where(eq(billItems.billId, id)).run();
      for (const item of totals.items) {
        tx.insert(billItems)
          .values({
            billId: id,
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

      tx.delete(ledgerTransactions)
        .where(eq(ledgerTransactions.billId, id))
        .run();
      if (originalCreditUdhar > 0) {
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
            billId: id,
            relatedLedgerId: null,
            date: data.billDate,
            type: 'UDHAR',
            amount: originalCreditUdhar,
            paymentMode: null,
            notes: noteParts.join(' - '),
            createdAt: ledgerTimestamp,
          })
          .run();
      }

      tx.delete(crateTransactions)
        .where(eq(crateTransactions.billId, id))
        .run();
      if (data.cratesGiven > 0 || data.cratesReturned > 0) {
        tx.insert(crateTransactions)
          .values({
            clientId: data.clientId,
            billId: id,
            date: data.billDate,
            cratesGiven: data.cratesGiven,
            cratesReturned: data.cratesReturned,
            notes: `Bill #${finalBillNumber}`,
            createdAt: ledgerTimestamp,
          })
          .run();
      }
    });

    const updated = getFullBillView(id);
    return NextResponse.json({ bill: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const id = parsePositiveInt(context.params.id);
    if (!id) {
      return NextResponse.json({ error: 'Invalid bill ID' }, { status: 400 });
    }

    const db = getDb();
    const existing = db.select().from(bills).where(eq(bills.id, id)).get();
    if (!existing) {
      return NextResponse.json({ error: 'Bill not found' }, { status: 404 });
    }

    // Prevent silently wiping settled Jama payment allocations
    const linkedPayments = db
      .select({ id: billPayments.id })
      .from(billPayments)
      .where(eq(billPayments.billId, id))
      .all();

    if (linkedPayments.length > 0) {
      return NextResponse.json(
        {
          error: `This bill has ${linkedPayments.length} Jama settlement(s) linked to it. Delete the linked Jama entry from the client's Khata first before deleting this bill.`,
          settlementCount: linkedPayments.length,
        },
        { status: 409 }
      );
    }

    db.delete(bills).where(eq(bills.id, id)).run();

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
