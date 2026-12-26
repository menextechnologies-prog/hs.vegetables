import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { crateTransactions } from '@/db/schema';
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
        { error: 'Invalid crate transaction ID' },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = db
      .select()
      .from(crateTransactions)
      .where(eq(crateTransactions.id, id))
      .get();

    if (!existing) {
      return NextResponse.json(
        { error: 'Crate entry not found' },
        { status: 404 }
      );
    }

    if (existing.billId !== null) {
      return NextResponse.json(
        {
          error:
            'This crate entry is linked to a bill. Edit or delete the bill instead.',
        },
        { status: 409 }
      );
    }

    db.delete(crateTransactions).where(eq(crateTransactions.id, id)).run();
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
