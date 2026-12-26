import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { ledgerTransactions } from '@/db/schema';
import { handleApiError, parsePositiveInt } from '@/lib/api-utils';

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

    db.delete(ledgerTransactions).where(eq(ledgerTransactions.id, id)).run();
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
