import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { expenses } from '@/db/schema';
import { expenseInputSchema } from '@/lib/validation';
import { handleApiError, parsePositiveInt } from '@/lib/api-utils';
import { round2 } from '@/lib/format';

export const dynamic = 'force-dynamic';

export async function PUT(
  req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const id = parsePositiveInt(context.params.id);
    if (!id) {
      return NextResponse.json(
        { error: 'Invalid expense ID' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const data = expenseInputSchema.parse(body);
    const db = getDb();

    const existing = db
      .select()
      .from(expenses)
      .where(eq(expenses.id, id))
      .get();
    if (!existing) {
      return NextResponse.json(
        { error: 'Expense not found' },
        { status: 404 }
      );
    }

    const [updated] = db
      .update(expenses)
      .set({
        date: data.date,
        category: data.category,
        amount: round2(data.amount),
        notes: data.notes,
      })
      .where(eq(expenses.id, id))
      .returning()
      .all();

    return NextResponse.json({ expense: updated });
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
      return NextResponse.json(
        { error: 'Invalid expense ID' },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = db
      .select()
      .from(expenses)
      .where(eq(expenses.id, id))
      .get();
    if (!existing) {
      return NextResponse.json(
        { error: 'Expense not found' },
        { status: 404 }
      );
    }

    db.delete(expenses).where(eq(expenses.id, id)).run();
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
