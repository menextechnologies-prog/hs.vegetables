import { NextRequest, NextResponse } from 'next/server';
import { eq, desc } from 'drizzle-orm';
import { getDb } from '@/db';
import { clients, ledgerTransactions } from '@/db/schema';
import { computeClientSummary } from '@/lib/accounting';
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
    if (type === 'JAMA' || type === 'UDHAR') {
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
    const resolvedMode =
      data.type === 'JAMA' ? data.paymentMode || 'Cash' : null;

    const [created] = db
      .insert(ledgerTransactions)
      .values({
        clientId: data.clientId,
        billId: null,
        date: data.date,
        type: data.type,
        amount: round2(data.amount),
        paymentMode: resolvedMode,
        notes: data.notes,
        createdAt: now,
      })
      .returning()
      .all();

    return NextResponse.json(
      {
        transaction: created,
        summary: computeClientSummary(client),
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
