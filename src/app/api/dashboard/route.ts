import { NextRequest, NextResponse } from 'next/server';
import { eq, desc, inArray } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  bills,
  billItems,
  clients,
  expenses,
  ledgerTransactions,
} from '@/db/schema';
import { computeClientSummary } from '@/lib/accounting';
import { getTodayISO, round2, round3 } from '@/lib/format';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const dateParam = req.nextUrl.searchParams.get('date') || '';
    const date = /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
      ? dateParam
      : getTodayISO();

    const todayBills = db
      .select()
      .from(bills)
      .where(eq(bills.billDate, date))
      .orderBy(desc(bills.id))
      .all();

    let totalSales = 0;
    let cashSales = 0;
    let bakiSales = 0;
    let cashBillCount = 0;
    let bakiBillCount = 0;
    let partialBillCount = 0;

    for (const bill of todayBills) {
      totalSales += bill.grandTotal;
      cashSales += bill.paidAmount;
      bakiSales += bill.remainingAmount;
      if (bill.paymentStatus === 'Cash') cashBillCount++;
      else if (bill.paymentStatus === 'Baki') bakiBillCount++;
      else partialBillCount++;
    }

    // Item-wise breakdown for selected date
    const billIds = todayBills.map((b) => b.id);
    const itemMap = new Map<
      string,
      { itemName: string; totalQty: number; totalWeight: number; totalSales: number; lineCount: number }
    >();

    if (billIds.length > 0) {
      const items = db
        .select()
        .from(billItems)
        .where(inArray(billItems.billId, billIds))
        .all();

      for (const item of items) {
        const key = item.itemName.trim().toLowerCase();
        const existing = itemMap.get(key);
        if (existing) {
          existing.totalQty += item.qty;
          existing.totalWeight += item.weight;
          existing.totalSales += item.amount;
          existing.lineCount += 1;
        } else {
          itemMap.set(key, {
            itemName: item.itemName.trim(),
            totalQty: item.qty,
            totalWeight: item.weight,
            totalSales: item.amount,
            lineCount: 1,
          });
        }
      }
    }

    const itemBreakdown = Array.from(itemMap.values())
      .map((entry) => ({
        ...entry,
        totalQty: round2(entry.totalQty),
        totalWeight: round3(entry.totalWeight),
        totalSales: round2(entry.totalSales),
      }))
      .sort((a, b) => b.totalSales - a.totalSales);

    // Jama payments received on selected date
    const allTodayLedger = db
      .select()
      .from(ledgerTransactions)
      .where(eq(ledgerTransactions.date, date))
      .orderBy(desc(ledgerTransactions.id))
      .all();

    const todayJamaRows = allTodayLedger.filter((t) => t.type === 'JAMA');
    const totalJama = todayJamaRows.reduce((s, t) => s + t.amount, 0);

    // Expenses on selected date
    const todayExpenses = db
      .select()
      .from(expenses)
      .where(eq(expenses.date, date))
      .orderBy(desc(expenses.id))
      .all();

    const totalExpenses = todayExpenses.reduce((s, e) => s + e.amount, 0);

    const netCashInHand = cashSales + totalJama - totalExpenses;

    // Overall market outstanding & crates
    const allClients = db.select().from(clients).all();
    const clientMap = new Map(allClients.map((c) => [c.id, c]));

    let totalMarketBaki = 0;
    let totalMarketCrates = 0;
    for (const c of allClients) {
      const s = computeClientSummary(c);
      if (s.currentBalance > 0) totalMarketBaki += s.currentBalance;
      if (s.totalPendingCrates > 0) totalMarketCrates += s.totalPendingCrates;
    }

    const recentBills = todayBills.slice(0, 6).map((b) => ({
      ...b,
      clientName: clientMap.get(b.clientId)?.name || 'Unknown',
    }));

    const recentJama = todayJamaRows.slice(0, 6).map((j) => ({
      ...j,
      clientName: clientMap.get(j.clientId)?.name || 'Unknown',
    }));

    return NextResponse.json({
      date,
      stats: {
        totalSales: round2(totalSales),
        cashSales: round2(cashSales),
        bakiSales: round2(bakiSales),
        totalBills: todayBills.length,
        cashBillCount,
        bakiBillCount,
        partialBillCount,
        totalJama: round2(totalJama),
        jamaCount: todayJamaRows.length,
        totalExpenses: round2(totalExpenses),
        expenseCount: todayExpenses.length,
        netCashInHand: round2(netCashInHand),
        totalMarketBaki: round2(totalMarketBaki),
        totalMarketCrates,
        totalClients: allClients.length,
      },
      itemBreakdown,
      recentBills,
      recentJama,
      todayExpenses: todayExpenses.slice(0, 6),
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to load dashboard data' },
      { status: 500 }
    );
  }
}
