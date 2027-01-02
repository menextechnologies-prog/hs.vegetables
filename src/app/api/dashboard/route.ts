import { NextRequest, NextResponse } from 'next/server';
import { eq, desc, inArray, and, gte, lte } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  bills,
  billItems,
  billPayments,
  clients,
  expenses,
  ledgerTransactions,
} from '@/db/schema';
import { computeClientSummary, normalizeBillStatus } from '@/lib/accounting';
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
      .all()
      .map((b) => ({
        ...b,
        paymentStatus: normalizeBillStatus(b.paymentStatus),
      }));

    // Subtract subsequent Jama settlements from bill.paidAmount so Cash Sales
    // strictly reflects cash collected at billing time (zero double counting with Total Jama!)
    const billIds = todayBills.map((b) => b.id);
    const settledCashByBill = new Map<number, number>();
    if (billIds.length > 0) {
      const paymentRows = db
        .select({
          billId: billPayments.billId,
          amountPaid: billPayments.amountPaid,
        })
        .from(billPayments)
        .where(inArray(billPayments.billId, billIds))
        .all();

      for (const row of paymentRows) {
        settledCashByBill.set(
          row.billId,
          (settledCashByBill.get(row.billId) || 0) + row.amountPaid
        );
      }
    }

    let totalSales = 0;
    let cashSales = 0;
    let bakiSales = 0;
    let cashBillCount = 0;
    let paidBillCount = 0;
    let bakiBillCount = 0;
    let partialBillCount = 0;

    for (const bill of todayBills) {
      const settledLaterCash = settledCashByBill.get(bill.id) || 0;
      const initialCash = round2(Math.max(0, bill.paidAmount - settledLaterCash));
      const initialBaki = round2(Math.max(0, bill.grandTotal - initialCash));

      totalSales += bill.grandTotal;
      cashSales += initialCash;
      bakiSales += initialBaki;

      if (bill.paymentStatus === 'CASH') cashBillCount++;
      else if (bill.paymentStatus === 'PAID') paidBillCount++;
      else if (bill.paymentStatus === 'BAKI') bakiBillCount++;
      else partialBillCount++;
    }

    // Item-wise breakdown for selected date
    const itemMap = new Map<
      string,
      {
        itemName: string;
        totalQty: number;
        totalWeight: number;
        totalSales: number;
        lineCount: number;
      }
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

    // Strictly count ONLY type = 'JAMA' as cash collected (exclude 'DISCOUNT')
    const allTodayLedger = db
      .select()
      .from(ledgerTransactions)
      .where(eq(ledgerTransactions.date, date))
      .orderBy(desc(ledgerTransactions.id))
      .all();

    const todayJamaRows = allTodayLedger.filter((t) => t.type === 'JAMA');
    const todayDiscountRows = allTodayLedger.filter((t) => t.type === 'DISCOUNT');
    const totalJama = todayJamaRows.reduce((s, t) => s + t.amount, 0);
    const totalDiscount = todayDiscountRows.reduce((s, t) => s + t.amount, 0);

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

    // Real 7-day sales summary ending on `date` (or shifted back 7 days when weekOffset=1)
    const weekOffsetParam = Number(
      req.nextUrl.searchParams.get('weekOffset') || '0'
    );
    const weekOffset =
      Number.isFinite(weekOffsetParam) && weekOffsetParam > 0
        ? Math.min(52, Math.floor(weekOffsetParam))
        : 0;

    const shiftISODate = (iso: string, deltaDays: number): string => {
      const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
      const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
      const yy = dt.getUTCFullYear();
      const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(dt.getUTCDate()).padStart(2, '0');
      return `${yy}-${mm}-${dd}`;
    };

    const endISO = shiftISODate(date, -weekOffset * 7);
    const startISO = shiftISODate(endISO, -6);

    const weekBills = db
      .select({
        billDate: bills.billDate,
        grandTotal: bills.grandTotal,
      })
      .from(bills)
      .where(and(gte(bills.billDate, startISO), lte(bills.billDate, endISO)))
      .all();

    const dailyMap = new Map<string, { totalSales: number; billCount: number }>();
    for (const b of weekBills) {
      const prev = dailyMap.get(b.billDate) || { totalSales: 0, billCount: 0 };
      dailyMap.set(b.billDate, {
        totalSales: prev.totalSales + (b.grandTotal || 0),
        billCount: prev.billCount + 1,
      });
    }

    const weeklySales = Array.from({ length: 7 }, (_, i) => {
      const dIso = shiftISODate(startISO, i);
      const entry = dailyMap.get(dIso) || { totalSales: 0, billCount: 0 };
      return {
        date: dIso,
        totalSales: round2(entry.totalSales),
        billCount: entry.billCount,
      };
    });

    return NextResponse.json({
      date,
      stats: {
        totalSales: round2(totalSales),
        cashSales: round2(cashSales),
        bakiSales: round2(bakiSales),
        totalBills: todayBills.length,
        cashBillCount,
        paidBillCount,
        bakiBillCount,
        partialBillCount,
        totalJama: round2(totalJama),
        totalDiscount: round2(totalDiscount),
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
      weeklySales,
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to load dashboard data' },
      { status: 500 }
    );
  }
}
