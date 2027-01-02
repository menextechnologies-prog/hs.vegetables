import { NextRequest, NextResponse } from 'next/server';
import { eq, inArray } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  billPayments,
  bills,
  clients,
  ledgerTransactions,
} from '@/db/schema';
import {
  computeClientSummary,
  resolveBillStatusAfterSettlement,
} from '@/lib/accounting';
import { handleApiError, parsePositiveInt } from '@/lib/api-utils';
import { round2 } from '@/lib/format';

export const dynamic = 'force-dynamic';

export async function DELETE(
  _req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const id = parsePositiveInt(context.params.id);
    if (!id) {
      return NextResponse.json(
        { error: 'Invalid transaction ID' },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = db
      .select()
      .from(ledgerTransactions)
      .where(eq(ledgerTransactions.id, id))
      .get();

    if (!existing) {
      return NextResponse.json(
        { error: 'Transaction not found' },
        { status: 404 }
      );
    }

    if (existing.billId !== null) {
      return NextResponse.json(
        {
          error:
            'This entry is linked to a bill. Please edit or delete the bill instead.',
        },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();

    db.transaction((tx) => {
      if (existing.type === 'JAMA') {
        // Also reverse & remove any linked DISCOUNT child row created with this Jama
        const childDiscounts = tx
          .select({ id: ledgerTransactions.id })
          .from(ledgerTransactions)
          .where(eq(ledgerTransactions.relatedLedgerId, id))
          .all();

        const ledgerIds = [id, ...childDiscounts.map((d) => d.id)];
        const linkedPayments = tx
          .select()
          .from(billPayments)
          .where(inArray(billPayments.ledgerTransactionId, ledgerIds))
          .all();

        // Group reversals per bill so multiple payment rows on the same bill reverse cleanly
        const revByBill = new Map<number, { cash: number; disc: number; ids: number[] }>();
        for (const bp of linkedPayments) {
          const cur = revByBill.get(bp.billId) || { cash: 0, disc: 0, ids: [] };
          cur.cash += bp.amountPaid;
          cur.disc += bp.discountApplied;
          cur.ids.push(bp.id);
          revByBill.set(bp.billId, cur);
        }

        // Delete bill_payments rows first so remaining count check is exact
        if (linkedPayments.length > 0) {
          tx.delete(billPayments)
            .where(inArray(billPayments.ledgerTransactionId, ledgerIds))
            .run();
        }

        for (const [billId, rev] of Array.from(revByBill.entries())) {
          const bill = tx
            .select()
            .from(bills)
            .where(eq(bills.id, billId))
            .get();
          if (!bill) continue;

          const remainingPaymentsCount = tx
            .select({ id: billPayments.id })
            .from(billPayments)
            .where(eq(billPayments.billId, billId))
            .all().length;

          const resolved = resolveBillStatusAfterSettlement({
            grandTotal: bill.grandTotal,
            paidAmount: round2(Math.max(0, bill.paidAmount - rev.cash)),
            discountAmount: round2(Math.max(0, bill.discountAmount - rev.disc)),
            hasSettlements: remainingPaymentsCount > 0,
          });

          tx.update(bills)
            .set({
              paidAmount: resolved.paidAmount,
              discountAmount: resolved.discountAmount,
              remainingAmount: resolved.remainingAmount,
              paymentStatus: resolved.paymentStatus,
              updatedAt: now,
            })
            .where(eq(bills.id, billId))
            .run();
        }

        if (childDiscounts.length > 0) {
          tx.delete(ledgerTransactions)
            .where(eq(ledgerTransactions.relatedLedgerId, id))
            .run();
        }
        tx.delete(ledgerTransactions)
          .where(eq(ledgerTransactions.id, id))
          .run();
      } else if (existing.type === 'DISCOUNT') {
        // Case 1: discount-only settlement (bill_payments linked directly to this discount id)
        const directPayments = tx
          .select()
          .from(billPayments)
          .where(eq(billPayments.ledgerTransactionId, id))
          .all();

        if (directPayments.length > 0) {
          tx.delete(billPayments)
            .where(eq(billPayments.ledgerTransactionId, id))
            .run();

          for (const bp of directPayments) {
            const bill = tx
              .select()
              .from(bills)
              .where(eq(bills.id, bp.billId))
              .get();
            if (!bill) continue;

            const remainingCount = tx
              .select({ id: billPayments.id })
              .from(billPayments)
              .where(eq(billPayments.billId, bp.billId))
              .all().length;

            const resolved = resolveBillStatusAfterSettlement({
              grandTotal: bill.grandTotal,
              paidAmount: bill.paidAmount,
              discountAmount: round2(
                Math.max(0, bill.discountAmount - bp.discountApplied)
              ),
              hasSettlements: remainingCount > 0,
            });

            tx.update(bills)
              .set({
                paidAmount: resolved.paidAmount,
                discountAmount: resolved.discountAmount,
                remainingAmount: resolved.remainingAmount,
                paymentStatus: resolved.paymentStatus,
                updatedAt: now,
              })
              .where(eq(bills.id, bp.billId))
              .run();
          }
        } else if (existing.relatedLedgerId) {
          // Case 2: discount created alongside a JAMA — reverse only discountApplied on parent's bill_payments
          const parentPayments = tx
            .select()
            .from(billPayments)
            .where(eq(billPayments.ledgerTransactionId, existing.relatedLedgerId))
            .all();

          for (const bp of parentPayments) {
            if (bp.discountApplied <= 0) continue;
            const bill = tx
              .select()
              .from(bills)
              .where(eq(bills.id, bp.billId))
              .get();
            if (!bill) continue;

            tx.update(billPayments)
              .set({ discountApplied: 0 })
              .where(eq(billPayments.id, bp.id))
              .run();

            const resolved = resolveBillStatusAfterSettlement({
              grandTotal: bill.grandTotal,
              paidAmount: bill.paidAmount,
              discountAmount: round2(
                Math.max(0, bill.discountAmount - bp.discountApplied)
              ),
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
              .where(eq(bills.id, bp.billId))
              .run();
          }
        }

        tx.delete(ledgerTransactions)
          .where(eq(ledgerTransactions.id, id))
          .run();
      } else {
        // Standalone manual UDHAR
        tx.delete(ledgerTransactions)
          .where(eq(ledgerTransactions.id, id))
          .run();
      }
    });

    const client = db
      .select()
      .from(clients)
      .where(eq(clients.id, existing.clientId))
      .get();

    return NextResponse.json({
      success: true,
      summary: client ? computeClientSummary(client) : null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
