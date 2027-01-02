import { NextRequest, NextResponse } from 'next/server';
import { eq, asc, desc } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  clients,
  bills,
  ledgerTransactions,
  crateTransactions,
} from '@/db/schema';
import {
  computeClientSummary,
  getOrCreateShopSettings,
  normalizeBillStatus,
} from '@/lib/accounting';
import { clientSchema } from '@/lib/validation';
import { handleApiError, parsePositiveInt } from '@/lib/api-utils';
import { round2 } from '@/lib/format';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const id = parsePositiveInt(context.params.id);
    if (!id) {
      return NextResponse.json({ error: 'Invalid client ID' }, { status: 400 });
    }

    const db = getDb();
    const client = db.select().from(clients).where(eq(clients.id, id)).get();
    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    const from = req.nextUrl.searchParams.get('from') || '';
    const to = req.nextUrl.searchParams.get('to') || '';

    const summary = computeClientSummary(client);

    const allBills = db
      .select()
      .from(bills)
      .where(eq(bills.clientId, id))
      .orderBy(desc(bills.billDate), desc(bills.id))
      .all()
      .map((b) => ({
        ...b,
        paymentStatus: normalizeBillStatus(b.paymentStatus),
      }));

    const billMap = new Map(allBills.map((b) => [b.id, b]));

    const allLedger = db
      .select()
      .from(ledgerTransactions)
      .where(eq(ledgerTransactions.clientId, id))
      .orderBy(asc(ledgerTransactions.date), asc(ledgerTransactions.id))
      .all();

    let periodOpeningBalance = client.openingBalance;
    let runningBalance = client.openingBalance;

    const ledgerWithRunning = allLedger.map((tx) => {
      if (from && tx.date < from) {
        if (tx.type === 'UDHAR') periodOpeningBalance += tx.amount;
        else periodOpeningBalance -= tx.amount; // both JAMA and DISCOUNT reduce balance
      }
      if (tx.type === 'UDHAR') runningBalance += tx.amount;
      else runningBalance -= tx.amount;

      const linkedBill = tx.billId ? billMap.get(tx.billId) : undefined;
      return {
        ...tx,
        billNumber: linkedBill?.billNumber || null,
        billPaymentStatus: linkedBill?.paymentStatus || null,
        runningBalance: round2(runningBalance),
      };
    });

    const filteredLedger = ledgerWithRunning.filter((tx) => {
      if (from && tx.date < from) return false;
      if (to && tx.date > to) return false;
      return true;
    });

    let periodUdhar = 0;
    let periodJama = 0;
    let periodDiscount = 0;
    for (const tx of filteredLedger) {
      if (tx.type === 'UDHAR') periodUdhar += tx.amount;
      else if (tx.type === 'JAMA') periodJama += tx.amount;
      else if (tx.type === 'DISCOUNT') periodDiscount += tx.amount;
    }

    const periodClosingBalance = round2(
      periodOpeningBalance + periodUdhar - periodJama - periodDiscount
    );

    const allCrates = db
      .select()
      .from(crateTransactions)
      .where(eq(crateTransactions.clientId, id))
      .orderBy(asc(crateTransactions.date), asc(crateTransactions.id))
      .all();

    let periodOpeningCrates = client.openingPendingCrates;
    let runningCrates = client.openingPendingCrates;

    const cratesWithRunning = allCrates.map((cr) => {
      if (from && cr.date < from) {
        periodOpeningCrates += cr.cratesGiven - cr.cratesReturned;
      }
      runningCrates += cr.cratesGiven - cr.cratesReturned;
      const linkedBill = cr.billId ? billMap.get(cr.billId) : undefined;
      return {
        ...cr,
        billNumber: linkedBill?.billNumber || null,
        runningPendingCrates: runningCrates,
      };
    });

    const filteredCrates = cratesWithRunning.filter((cr) => {
      if (from && cr.date < from) return false;
      if (to && cr.date > to) return false;
      return true;
    });

    const settings = getOrCreateShopSettings();

    return NextResponse.json({
      client,
      summary,
      settings,
      period: {
        from: from || null,
        to: to || null,
        openingBalance: round2(periodOpeningBalance),
        totalUdhar: round2(periodUdhar),
        totalJama: round2(periodJama),
        totalDiscount: round2(periodDiscount),
        closingBalance: periodClosingBalance,
        openingCrates: periodOpeningCrates,
        closingCrates:
          periodOpeningCrates +
          filteredCrates.reduce(
            (s, c) => s + c.cratesGiven - c.cratesReturned,
            0
          ),
      },
      ledger: filteredLedger,
      crates: filteredCrates,
      bills: allBills,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const id = parsePositiveInt(context.params.id);
    if (!id) {
      return NextResponse.json({ error: 'Invalid client ID' }, { status: 400 });
    }

    const body = await req.json();
    const data = clientSchema.parse(body);
    const db = getDb();

    const existing = db.select().from(clients).where(eq(clients.id, id)).get();
    if (!existing) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    const now = new Date().toISOString();
    const [updated] = db
      .update(clients)
      .set({
        name: data.name,
        mobile: data.mobile,
        city: data.city,
        openingBalance: round2(data.openingBalance),
        openingPendingCrates: data.openingPendingCrates,
        notes: data.notes,
        updatedAt: now,
      })
      .where(eq(clients.id, id))
      .returning()
      .all();

    return NextResponse.json({
      client: {
        ...updated,
        summary: computeClientSummary(updated),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const id = parsePositiveInt(context.params.id);
    if (!id) {
      return NextResponse.json({ error: 'Invalid client ID' }, { status: 400 });
    }

    const db = getDb();
    const existing = db.select().from(clients).where(eq(clients.id, id)).get();
    if (!existing) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    const force = req.nextUrl.searchParams.get('force') === 'true';
    const clientBills = db
      .select({ id: bills.id })
      .from(bills)
      .where(eq(bills.clientId, id))
      .all();

    if (clientBills.length > 0 && !force) {
      return NextResponse.json(
        {
          error: `This client has ${clientBills.length} bill(s). Deleting will remove all their bills, khata entries, and crate history.`,
          billCount: clientBills.length,
        },
        { status: 409 }
      );
    }

    db.delete(clients).where(eq(clients.id, id)).run();
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
