import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { vegetableItems } from '@/db/schema';
import { vegetableItemSchema } from '@/lib/validation';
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
      return NextResponse.json({ error: 'Invalid item ID' }, { status: 400 });
    }

    const body = await req.json();
    const data = vegetableItemSchema.parse(body);
    const db = getDb();

    const existing = db
      .select()
      .from(vegetableItems)
      .where(eq(vegetableItems.id, id))
      .get();
    if (!existing) {
      return NextResponse.json({ error: 'Item not found' }, { status: 404 });
    }

    const now = new Date().toISOString();
    const [updated] = db
      .update(vegetableItems)
      .set({
        name: data.name,
        gujaratiName: data.gujaratiName,
        defaultRate:
          data.defaultRate !== null && data.defaultRate !== undefined
            ? round2(data.defaultRate)
            : null,
        unit: data.unit || 'kg',
        isActive: data.isActive ?? true,
        updatedAt: now,
      })
      .where(eq(vegetableItems.id, id))
      .returning()
      .all();

    return NextResponse.json({ item: updated });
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
      return NextResponse.json({ error: 'Invalid item ID' }, { status: 400 });
    }

    const db = getDb();
    const existing = db
      .select()
      .from(vegetableItems)
      .where(eq(vegetableItems.id, id))
      .get();
    if (!existing) {
      return NextResponse.json({ error: 'Item not found' }, { status: 404 });
    }

    db.delete(vegetableItems).where(eq(vegetableItems.id, id)).run();
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
