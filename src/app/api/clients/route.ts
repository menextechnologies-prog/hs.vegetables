import { NextRequest, NextResponse } from 'next/server';
import { asc } from 'drizzle-orm';
import { getDb } from '@/db';
import { clients } from '@/db/schema';
import { computeClientSummary } from '@/lib/accounting';
import { clientSchema } from '@/lib/validation';
import { handleApiError } from '@/lib/api-utils';
import { round2 } from '@/lib/format';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const q = (req.nextUrl.searchParams.get('q') || '').trim().toLowerCase();

    const rows = db.select().from(clients).orderBy(asc(clients.name)).all();

    const filtered = q
      ? rows.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.mobile.toLowerCase().includes(q) ||
            c.city.toLowerCase().includes(q)
        )
      : rows;

    const enriched = filtered.map((client) => ({
      ...client,
      summary: computeClientSummary(client),
    }));

    return NextResponse.json({ clients: enriched });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = clientSchema.parse(body);
    const db = getDb();
    const now = new Date().toISOString();

    const [created] = db
      .insert(clients)
      .values({
        name: data.name,
        mobile: data.mobile,
        city: data.city,
        openingBalance: round2(data.openingBalance),
        openingPendingCrates: data.openingPendingCrates,
        notes: data.notes,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
      .all();

    return NextResponse.json(
      {
        client: {
          ...created,
          summary: computeClientSummary(created),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
