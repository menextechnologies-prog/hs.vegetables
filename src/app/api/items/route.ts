import { NextRequest, NextResponse } from 'next/server';
import { asc } from 'drizzle-orm';
import { getDb } from '@/db';
import { vegetableItems } from '@/db/schema';
import { vegetableItemSchema } from '@/lib/validation';
import { handleApiError } from '@/lib/api-utils';
import { round2 } from '@/lib/format';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const q = (req.nextUrl.searchParams.get('q') || '').trim().toLowerCase();
    const activeOnly = req.nextUrl.searchParams.get('activeOnly') === 'true';

    let rows = db
      .select()
      .from(vegetableItems)
      .orderBy(asc(vegetableItems.name))
      .all();

    if (activeOnly) {
      rows = rows.filter((r) => r.isActive);
    }
    if (q) {
      rows = rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.gujaratiName.toLowerCase().includes(q)
      );
    }

    return NextResponse.json({ items: rows });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = vegetableItemSchema.parse(body);
    const db = getDb();
    const now = new Date().toISOString();

    const [created] = db
      .insert(vegetableItems)
      .values({
        name: data.name,
        gujaratiName: data.gujaratiName,
        defaultRate:
          data.defaultRate !== null && data.defaultRate !== undefined
            ? round2(data.defaultRate)
            : null,
        unit: data.unit || 'kg',
        isActive: data.isActive ?? true,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
      .all();

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
