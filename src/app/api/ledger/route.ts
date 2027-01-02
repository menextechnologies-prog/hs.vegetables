import { NextRequest, NextResponse } from 'next/server';
import { eq, desc, inArray } from 'drizzle-orm';
import { getDb } from '@/db';
import { billPayments, bills, clients, ledgerTransactions } from '@/db/schema';
import {
  computeClientSummary,
  resolveBillStatusAfterSettlement,
} from '@/lib/accounting';
import { jamaInputSchema } from '@/lib/validation';
import { handleApiError, parsePositiveInt } from '@/lib/api-utils';
import { round2 } from '@/lib/format';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const clientIdParam = req.nextUrl.searchParams.get('clientId');
    const clientId = clientIdParam ? parsePositiveInt(clientIdParam) : null;
    const type = req.nextUrl.searchParams.get('type') || '';
    const from = req.nextUrl.searchParams.get('from') || '';
    const to = req.nextUrl.searchParams.get('to') || '';

    const allClients = db.select().from(clients).all();
    const clientMap = new Map(allClients.map((c) => [c.id, c]));

    let rows = db
      .select()
      .from(ledgerTransactions)
      .orderBy(desc(ledgerTransactions.date), desc(ledgerTransactions.id))
      .all();

    if (clientId) rows = rows.filter((r) => r.clientId === clientId);
    if (type === 'JAMA' || type === 'UDHAR' || type === 'DISCOUNT') {
      rows = rows.filter((r) => r.type === type);
    }
    if (from) rows = rows.filter((r) => r.date >= from);
    if (to) rows = rows.filter((r) => r.date <= to);

    const enriched = rows.map((r) => ({
      ...r,
      clientName: clientMap.get(r.clientId)?.name || 'Unknown',
      clientMobile: clientMap.get(r.clientId)?.mobile || '',
    }));

    return NextResponse.json({ transactions: enriched });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = jamaInputSchema.parse(body);
    const db = getDb();

    const client = db
      .select()
      .from(clients)
      .where(eq(clients.id, data.clientId))
      .get();
    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    const now = new Date().toISOString();

    // Standalone manual UDHAR entry
    if (data.type === 'UDHAR') {
      const [created] = db
        .insert(ledgerTransactions)
        .values({
          clientId: data.clientId,
          billId: null,
          relatedLedgerId: null,
          date: data.date,
          type: 'UDHAR',
          amount: round2(data.amount),
          paymentMode: null,
          notes: data.notes,
          createdAt: now,
        })
        .returning()
        .all();

      return NextResponse.json(
        {
          transaction: created,
          settledBills: [],
          summary: computeClientSummary(client),
        },
        { status: 201 }
      );
    }

    // JAMA (with optional Discount/Kasar) or Discount-only settlement
    const cashAmount =
      data.type === 'DISCOUNT' ? 0 : round2(Math.max(0, data.amount));
    const discountAmount =
      data.type === 'DISCOUNT'
        ? round2(Math.max(0, data.discountAmount > 0 ? data.discountAmount : data.amount))
        : round2(Math.max(0, data.discountAmount || 0));
    const uniqueBillIds = Array.from(new Set(data.selectedBillIds || []));

    const txResult = db.transaction((tx) => {
      let jamaRow: typeof ledgerTransactions.$inferSelect | null = null;
      let discountRow: typeof ledgerTransactions.$inferSelect | null = null;

      // Collect selected bills oldest-first inside transaction for label + allocation
      const selectedBills =
        uniqueBillIds.length > 0
          ? tx
              .select()
              .from(bills)
              .where(inArray(bills.id, uniqueBillIds))
              .all()
              .filter((b) => b.clientId === data.clientId)
          : [];

      selectedBills.sort((a, b) => {
        if (a.billDate !== b.billDate) return a.billDate.localeCompare(b.billDate);
        const aNum = parseInt(a.billNumber.match(/(\d+)$/)?.[1] || '0', 10);
        const bNum = parseInt(b.billNumber.match(/(\d+)$/)?.[1] || '0', 10);
        if (aNum !== bNum) return aNum - bNum;
        return a.billNumber.localeCompare(b.billNumber) || a.id - b.id;
      });

      const billLabel =
        selectedBills.length > 0
          ? `Bills: ${selectedBills.map((b) => `#${b.billNumber}`).join(', ')}`
          : '';

      if (cashAmount > 0) {
        const noteParts = [data.notes.trim(), billLabel].filter(Boolean);
        const [insertedJama] = tx
          .insert(ledgerTransactions)
          .values({
            clientId: data.clientId,
            billId: null,
            relatedLedgerId: null,
            date: data.date,
            type: 'JAMA',
            amount: cashAmount,
            paymentMode: data.paymentMode || 'Cash',
            notes: noteParts.join(' • '),
            createdAt: now,
          })
          .returning()
          .all();
        jamaRow = insertedJama;
      }

      if (discountAmount > 0) {
        const discParts = ['Discount / Kasar', data.notes.trim(), billLabel].filter(
          Boolean
        );
        const [insertedDiscount] = tx
          .insert(ledgerTransactions)
          .values({
            clientId: data.clientId,
            billId: null,
            relatedLedgerId: jamaRow ? jamaRow.id : null,
            date: data.date,
            type: 'DISCOUNT',
            amount: discountAmount,
            paymentMode: null,
            notes: discParts.join(' • '),
            createdAt: now,
          })
          .returning()
          .all();
        discountRow = insertedDiscount;
      }

      // Link billPayments to Jama row when present, otherwise to Discount row
      const primaryLedgerId = jamaRow ? jamaRow.id : discountRow!.id;

      let remainingCash = cashAmount;
      let remainingDiscount = discountAmount;
      const settledBills: Array<{
        billId: number;
        billNumber: string;
        amountPaid: number;
        discountApplied: number;
        newRemaining: number;
        newStatus: string;
      }> = [];

      for (const bill of selectedBills) {
        if (remainingCash <= 0 && remainingDiscount <= 0) break;

        const billRemaining = round2(
          Math.max(0, bill.grandTotal - bill.paidAmount - bill.discountAmount)
        );
        if (billRemaining <= 0.01) continue;

        const appliedCash = round2(Math.min(remainingCash, billRemaining));
        const afterCash = round2(Math.max(0, billRemaining - appliedCash));
        const appliedDiscount = round2(Math.min(remainingDiscount, afterCash));

        if (appliedCash <= 0 && appliedDiscount <= 0) continue;

        remainingCash = round2(Math.max(0, remainingCash - appliedCash));
        remainingDiscount = round2(
          Math.max(0, remainingDiscount - appliedDiscount)
        );

        tx.insert(billPayments)
          .values({
            ledgerTransactionId: primaryLedgerId,
            billId: bill.id,
            amountPaid: appliedCash,
            discountApplied: appliedDiscount,
            createdAt: now,
          })
          .run();

        const resolved = resolveBillStatusAfterSettlement({
          grandTotal: bill.grandTotal,
          paidAmount: bill.paidAmount + appliedCash,
          discountAmount: bill.discountAmount + appliedDiscount,
          hasSettlements: true,
        });

        tx.update(bills)
          .set({
            paidAmount: resolved.paidAmount,
            discountAmount: resolved.discountAmount,
            remainingAmount: resolved.remainingAmount,
            paymentStatus: resolved.paymentStatus,
            updatedAt: now,
          })
          .where(eq(bills.id, bill.id))
          .run();

        settledBills.push({
          billId: bill.id,
          billNumber: bill.billNumber,
          amountPaid: appliedCash,
          discountApplied: appliedDiscount,
          newRemaining: resolved.remainingAmount,
          newStatus: resolved.paymentStatus,
        });
      }

      return {
        transaction: jamaRow || discountRow,
        discountTransaction: jamaRow ? discountRow : null,
        settledBills,
        unallocatedCash: remainingCash,
        unallocatedDiscount: remainingDiscount,
      };
    });

    return NextResponse.json(
      {
        ...txResult,
        summary: computeClientSummary(client),
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
