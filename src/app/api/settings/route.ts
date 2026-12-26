import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { shopSettings } from '@/db/schema';
import {
  generateNextBillNumber,
  getOrCreateShopSettings,
} from '@/lib/accounting';
import { shopSettingsSchema } from '@/lib/validation';
import { handleApiError } from '@/lib/api-utils';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = getOrCreateShopSettings();
    const nextBill = generateNextBillNumber();
    return NextResponse.json({
      settings,
      previewNextBillNumber: nextBill.billNumber,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const data = shopSettingsSchema.parse(body);
    const db = getDb();
    getOrCreateShopSettings();

    const now = new Date().toISOString();
    db.update(shopSettings)
      .set({
        shopName: data.shopName,
        shopSubtitle: data.shopSubtitle,
        address: data.address,
        mobiles: data.mobiles,
        billPrefix: data.billPrefix,
        nextBillNumber: data.nextBillNumber,
        defaultLanguage: data.defaultLanguage,
        defaultPaperSize: data.defaultPaperSize,
        showLogoOnBill: data.showLogoOnBill ?? false,
        updatedAt: now,
      })
      .where(eq(shopSettings.id, 1))
      .run();

    const updated = getOrCreateShopSettings();
    const nextBill = generateNextBillNumber();
    return NextResponse.json({
      settings: updated,
      previewNextBillNumber: nextBill.billNumber,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
