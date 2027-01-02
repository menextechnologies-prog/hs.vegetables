import { z } from 'zod';

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

export const paymentStatusSchema = z
  .enum(['CASH', 'BAKI', 'PARTIAL', 'PAID', 'Cash', 'Baki', 'Partial'])
  .transform((v): 'CASH' | 'BAKI' | 'PARTIAL' | 'PAID' => {
    const up = v.toUpperCase();
    if (up === 'CASH') return 'CASH';
    if (up === 'PAID') return 'PAID';
    if (up === 'PARTIAL') return 'PARTIAL';
    return 'BAKI';
  });

export const paymentModeSchema = z.enum(['Cash', 'UPI', 'Bank', 'Other']);

export const EXPENSE_CATEGORIES = [
  'Transport/Bhada',
  'Labour/Majdoori',
  'Tea/Snacks',
  'Rent',
  'Other',
] as const;

export const shopSettingsSchema = z.object({
  shopName: z.string().trim().min(1, 'Shop name is required').max(120),
  shopSubtitle: z.string().trim().max(180).default(''),
  address: z.string().trim().max(300).default(''),
  mobiles: z.string().trim().max(120).default(''),
  billPrefix: z.string().trim().max(20).default(''),
  nextBillNumber: z.coerce.number().int().min(1).max(9999999),
  defaultLanguage: z.enum(['en', 'gu']).default('en'),
  defaultPaperSize: z.enum(['A4', 'A5']).default('A5'),
  showLogoOnBill: z.boolean().optional().default(false),
});

export const clientSchema = z.object({
  name: z.string().trim().min(1, 'Client name is required').max(120),
  mobile: z
    .string()
    .trim()
    .max(20)
    .refine(
      (val) => {
        if (!val) return true;
        const digits = val.replace(/\D/g, '');
        return digits.length >= 10 && digits.length <= 12;
      },
      { message: 'Enter a valid 10-digit mobile number' }
    )
    .default(''),
  city: z.string().trim().max(120).default(''),
  openingBalance: z.coerce.number().finite().default(0),
  openingPendingCrates: z.coerce.number().int().default(0),
  notes: z.string().trim().max(500).default(''),
});

export const vegetableItemSchema = z.object({
  name: z.string().trim().min(1, 'Item name is required').max(100),
  gujaratiName: z.string().trim().max(100).default(''),
  defaultRate: z
    .union([z.coerce.number().finite().min(0), z.literal(''), z.null()])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v)),
  unit: z.string().trim().max(20).default('kg'),
  isActive: z.boolean().optional().default(true),
});

export const billItemInputSchema = z.object({
  vegetableItemId: z.coerce.number().int().positive().nullable().optional(),
  itemName: z.string().trim().min(1, 'Item name is required').max(120),
  qty: z.coerce.number().finite().min(0, 'Qty cannot be negative').default(0),
  weight: z.coerce
    .number()
    .finite()
    .positive('Weight must be greater than 0'),
  rate: z.coerce.number().finite().min(0, 'Rate cannot be negative'),
});

export const billInputSchema = z.object({
  billNumber: z.string().trim().min(1).max(40).optional(),
  clientId: z.coerce.number().int().positive('Please select a client'),
  billDate: isoDateSchema,
  paymentStatus: paymentStatusSchema,
  paymentMode: paymentModeSchema.optional().default('Cash'),
  paidAmount: z.coerce.number().finite().min(0).optional().default(0),
  commissionPercent: z
    .union([z.coerce.number().finite().min(0).max(100), z.null(), z.literal('')])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v)),
  commissionAmount: z.coerce.number().finite().min(0).optional().default(0),
  tolaiAmount: z.coerce.number().finite().min(0).optional().default(0),
  cratesGiven: z.coerce.number().int().min(0).optional().default(0),
  cratesReturned: z.coerce.number().int().min(0).optional().default(0),
  notes: z.string().trim().max(500).optional().default(''),
  items: z
    .array(billItemInputSchema)
    .min(1, 'Add at least one item to the bill'),
});

export const jamaInputSchema = z
  .object({
    clientId: z.coerce.number().int().positive('Please select a client'),
    date: isoDateSchema,
    type: z.enum(['JAMA', 'UDHAR', 'DISCOUNT']).optional().default('JAMA'),
    amount: z.coerce.number().finite().min(0, 'Amount cannot be negative').default(0),
    discountAmount: z.coerce
      .number()
      .finite()
      .min(0, 'Discount cannot be negative')
      .optional()
      .default(0),
    paymentMode: paymentModeSchema.nullable().optional().default('Cash'),
    notes: z.string().trim().max(500).optional().default(''),
    selectedBillIds: z
      .array(z.coerce.number().int().positive())
      .optional()
      .default([]),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'UDHAR') {
      if (data.amount <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['amount'],
          message: 'Amount must be greater than 0',
        });
      }
    } else if (data.type === 'DISCOUNT') {
      const disc = data.discountAmount > 0 ? data.discountAmount : data.amount;
      if (disc <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['discountAmount'],
          message: 'Discount amount must be greater than 0',
        });
      }
    } else {
      if (data.amount <= 0 && data.discountAmount <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['amount'],
          message: 'Enter an amount received or a discount (kasar) greater than 0',
        });
      }
    }
  });

export const crateInputSchema = z
  .object({
    clientId: z.coerce.number().int().positive('Please select a client'),
    date: isoDateSchema,
    cratesGiven: z.coerce.number().int().min(0).optional().default(0),
    cratesReturned: z.coerce.number().int().min(0).optional().default(0),
    notes: z.string().trim().max(500).optional().default(''),
  })
  .refine((d) => d.cratesGiven > 0 || d.cratesReturned > 0, {
    message: 'Enter crates given or crates returned',
  });

export const expenseInputSchema = z.object({
  date: isoDateSchema,
  category: z.string().trim().min(1, 'Category is required').max(60),
  amount: z.coerce.number().finite().positive('Amount must be greater than 0'),
  notes: z.string().trim().max(500).optional().default(''),
});
