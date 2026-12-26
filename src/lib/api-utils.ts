import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export function parsePositiveInt(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const num = parseInt(raw, 10);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

export function handleApiError(error: unknown) {
  if (error instanceof ZodError) {
    const first = error.issues[0];
    return NextResponse.json(
      {
        error: first?.message || 'Validation failed',
        issues: error.issues,
      },
      { status: 400 }
    );
  }

  if (error instanceof Error) {
    const msg = error.message || '';
    if (msg.includes('UNIQUE constraint failed')) {
      if (msg.includes('bills.bill_number')) {
        return NextResponse.json(
          { error: 'Bill number already exists. Please use a unique number.' },
          { status: 409 }
        );
      }
      if (msg.includes('vegetable_items.name')) {
        return NextResponse.json(
          { error: 'A vegetable item with this name already exists.' },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: 'Record already exists with the same unique value.' },
        { status: 409 }
      );
    }
    console.error('[API Error]', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }

  return NextResponse.json({ error: 'Unknown error' }, { status: 500 });
}
