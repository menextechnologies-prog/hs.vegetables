import { NextRequest, NextResponse } from 'next/server';
import { desc } from 'drizzle-orm';
import { getDb } from '@/db';
import { expenses } from '@/db/schema';
import { expenseInputSchema } from '@/lib/validation';
import { handleApiError } from '@/lib/api-utils';
import { getMonthStartISO, getTodayISO, round2 } from '@/lib/format';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const from = req.nextUrl.searchParams.get('from') || '';
    const to = req.nextUrl.searchParams.get('to') || '';
    const category = req.nextUrl.searchParams.get('category') || '';

    const today = getTodayISO();
    const monthStart = getMonthStartISO(today);

    const allRows = db
      .select()
      .from(expenses)
      .orderBy(desc(expenses.date), desc(expenses.id))
      .all();

    let todayTotal = 0;
    let monthTotal = 0;
    for (const row of allRows) {
      if (row.date === today) todayTotal += row.amount;
      if (row.date >= monthStart && row.date <= today) monthTotal += row.amount;
    }

    const filtered = allRows.filter((row) => {
      if (from && row.date < from) return false;
      if (to && row.date > to) return false;
      if (category && category !== 'ALL' && row.category !== category) {
        return false;
      }
      return true;
    });

    const filteredTotal = filtered.reduce((sum, r) => sum + r.amount, 0);

    return NextResponse.json({
      expenses: filtered,
      summary: {
        todayTotal: round2(todayTotal),
        monthTotal: round2(monthTotal),
        filteredTotal: round2(filteredTotal),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = expenseInputSchema.parse(body);
    const db = getDb();
    const now = new Date().toISOString();

    const [created] = db
      .insert(expenses)
      .values({
        date: data.date,
        category: data.category,
        amount: round2(data.amount),
        notes: data.notes,
        createdAt: now,
      })
      .returning()
      .all();

    return NextResponse.json({ expense: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
