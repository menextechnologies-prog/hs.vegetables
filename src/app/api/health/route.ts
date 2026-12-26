import { NextResponse } from 'next/server';
import { getSqlite } from '@/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const sqlite = getSqlite();
    sqlite.prepare('SELECT 1').get();
    return NextResponse.json({ status: 'ok' });
  } catch {
    return NextResponse.json({ status: 'error' }, { status: 500 });
  }
}
