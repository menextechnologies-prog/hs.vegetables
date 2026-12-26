import { NextRequest, NextResponse } from 'next/server';
import { eq, desc } from 'drizzle-orm';
import { getDb } from '@/db';
import { clients, crateTransactions } from '@/db/schema';
import { computeClientSummary } from '@/lib/accounting';
import { crateInputSchema } from '@/lib/validation';
import { handleApiError, parsePositiveInt } from '@/lib/api-utils';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const clientIdParam = req.nextUrl.searchParams.get('clientId');
    const clientId = clientIdParam ? parsePositiveInt(clientIdParam) : null;

    let rows = db
      .select()
      .from(crateTransactions)
      .orderBy(desc(crateTransactions.date), desc(crateTransactions.id))
      .all();

    if (clientId) rows = rows.filter((r) => r.clientId === clientId);
    return NextResponse.json({ crates: rows });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = crateInputSchema.parse(body);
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
    const [created] = db
      .insert(crateTransactions)
      .values({
        clientId: data.clientId,
        billId: null,
        date: data.date,
        cratesGiven: data.cratesGiven,
        cratesReturned: data.cratesReturned,
        notes: data.notes,
        createdAt: now,
      })
      .returning()
      .all();

    return NextResponse.json(
      {
        crateTransaction: created,
        summary: computeClientSummary(client),
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
