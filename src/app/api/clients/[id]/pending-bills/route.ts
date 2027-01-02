import { NextRequest, NextResponse } from 'next/server';
import { eq, asc } from 'drizzle-orm';
import { getDb } from '@/db';
import { bills, clients } from '@/db/schema';
import { normalizeBillStatus } from '@/lib/accounting';
import { handleApiError, parsePositiveInt } from '@/lib/api-utils';
import { round2 } from '@/lib/format';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const clientId = parsePositiveInt(context.params.id);
    if (!clientId) {
      return NextResponse.json({ error: 'Invalid client ID' }, { status: 400 });
    }

    const db = getDb();
    const client = db
      .select({ id: clients.id })
      .from(clients)
      .where(eq(clients.id, clientId))
      .get();
    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    const allClientBills = db
      .select({
        id: bills.id,
        billNumber: bills.billNumber,
        billDate: bills.billDate,
        paymentStatus: bills.paymentStatus,
        grandTotal: bills.grandTotal,
        paidAmount: bills.paidAmount,
        discountAmount: bills.discountAmount,
        remainingAmount: bills.remainingAmount,
      })
      .from(bills)
      .where(eq(bills.clientId, clientId))
      .orderBy(asc(bills.billDate), asc(bills.billNumber), asc(bills.id))
      .all();

    const pendingBills = allClientBills
      .map((b) => {
        const status = normalizeBillStatus(b.paymentStatus);
        const remaining = round2(
          Math.max(0, b.grandTotal - b.paidAmount - b.discountAmount)
        );
        return {
          ...b,
          paymentStatus: status,
          paidAmount: round2(b.paidAmount),
          discountAmount: round2(b.discountAmount),
          remainingAmount: remaining,
        };
      })
      .filter(
        (b) =>
          (b.paymentStatus === 'BAKI' || b.paymentStatus === 'PARTIAL') &&
          b.remainingAmount > 0.01
      );

    // Ensure consistent oldest-first sorting by billDate, numeric billNumber suffix, id
    pendingBills.sort((a, b) => {
      if (a.billDate !== b.billDate) return a.billDate.localeCompare(b.billDate);
      const aNum = parseInt(a.billNumber.match(/(\d+)$/)?.[1] || '0', 10);
      const bNum = parseInt(b.billNumber.match(/(\d+)$/)?.[1] || '0', 10);
      if (aNum !== bNum) return aNum - bNum;
      return a.billNumber.localeCompare(b.billNumber) || a.id - b.id;
    });

    const totalPending = round2(
      pendingBills.reduce((sum, b) => sum + b.remainingAmount, 0)
    );

    return NextResponse.json({ pendingBills, totalPending });
  } catch (error) {
    return handleApiError(error);
  }
}
