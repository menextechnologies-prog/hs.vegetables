import {
  sqliteTable,
  text,
  integer,
  real,
  index,
} from 'drizzle-orm/sqlite-core';

export const shopSettings = sqliteTable('shop_settings', {
  id: integer('id').primaryKey(),
  shopName: text('shop_name').notNull().default('H.S. Vegetable'),
  shopSubtitle: text('shop_subtitle')
    .notNull()
    .default('Wholesale Vegetable Merchant & Commission Agent'),
  address: text('address')
    .notNull()
    .default('Shop No. 12, APMC Market Yard, Sardar Patel Subzi Mandi'),
  mobiles: text('mobiles').notNull().default('98250 12345, 98250 67890'),
  billPrefix: text('bill_prefix').notNull().default(''),
  nextBillNumber: integer('next_bill_number').notNull().default(1001),
  defaultLanguage: text('default_language', { enum: ['en', 'gu'] })
    .notNull()
    .default('en'),
  defaultPaperSize: text('default_paper_size', { enum: ['A4', 'A5'] })
    .notNull()
    .default('A5'),
  showLogoOnBill: integer('show_logo_on_bill', { mode: 'boolean' })
    .notNull()
    .default(false),
  updatedAt: text('updated_at').notNull(),
});

export const clients = sqliteTable(
  'clients',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    mobile: text('mobile').notNull().default(''),
    city: text('city').notNull().default(''),
    openingBalance: real('opening_balance').notNull().default(0),
    openingPendingCrates: integer('opening_pending_crates').notNull().default(0),
    notes: text('notes').notNull().default(''),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    nameIdx: index('clients_name_idx').on(table.name),
    mobileIdx: index('clients_mobile_idx').on(table.mobile),
  })
);

export const vegetableItems = sqliteTable('vegetable_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
  gujaratiName: text('gujarati_name').notNull().default(''),
  defaultRate: real('default_rate'),
  unit: text('unit').notNull().default('kg'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const bills = sqliteTable(
  'bills',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    billNumber: text('bill_number').notNull().unique(),
    clientId: integer('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    billDate: text('bill_date').notNull(),
    paymentStatus: text('payment_status', {
      enum: ['CASH', 'PAID', 'PARTIAL', 'BAKI'],
    }).notNull(),
    paymentMode: text('payment_mode', {
      enum: ['Cash', 'UPI', 'Bank', 'Other'],
    })
      .notNull()
      .default('Cash'),
    totalQty: real('total_qty').notNull().default(0),
    totalWeight: real('total_weight').notNull().default(0),
    itemsSubtotal: real('items_subtotal').notNull().default(0),
    commissionPercent: real('commission_percent'),
    commissionAmount: real('commission_amount').notNull().default(0),
    tolaiAmount: real('tolai_amount').notNull().default(0),
    grandTotal: real('grand_total').notNull().default(0),
    paidAmount: real('paid_amount').notNull().default(0),
    discountAmount: real('discount_amount').notNull().default(0),
    remainingAmount: real('remaining_amount').notNull().default(0),
    cratesGiven: integer('crates_given').notNull().default(0),
    cratesReturned: integer('crates_returned').notNull().default(0),
    notes: text('notes').notNull().default(''),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    clientIdx: index('bills_client_idx').on(table.clientId),
    dateIdx: index('bills_date_idx').on(table.billDate),
    statusIdx: index('bills_status_idx').on(table.paymentStatus),
  })
);

export const billItems = sqliteTable(
  'bill_items',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    billId: integer('bill_id')
      .notNull()
      .references(() => bills.id, { onDelete: 'cascade' }),
    vegetableItemId: integer('vegetable_item_id').references(
      () => vegetableItems.id,
      { onDelete: 'set null' }
    ),
    itemName: text('item_name').notNull(),
    qty: real('qty').notNull().default(0),
    weight: real('weight').notNull().default(0),
    rate: real('rate').notNull().default(0),
    amount: real('amount').notNull().default(0),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => ({
    billIdx: index('bill_items_bill_idx').on(table.billId),
  })
);

export const ledgerTransactions = sqliteTable(
  'ledger_transactions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    clientId: integer('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    billId: integer('bill_id').references(() => bills.id, {
      onDelete: 'cascade',
    }),
    relatedLedgerId: integer('related_ledger_id'),
    date: text('date').notNull(),
    type: text('type', { enum: ['UDHAR', 'JAMA', 'DISCOUNT'] }).notNull(),
    amount: real('amount').notNull(),
    paymentMode: text('payment_mode', {
      enum: ['Cash', 'UPI', 'Bank', 'Other'],
    }),
    notes: text('notes').notNull().default(''),
    createdAt: text('created_at').notNull(),
  },
  (table) => ({
    clientDateIdx: index('ledger_client_date_idx').on(
      table.clientId,
      table.date
    ),
    billIdx: index('ledger_bill_idx').on(table.billId),
    relatedIdx: index('ledger_related_idx').on(table.relatedLedgerId),
  })
);

export const billPayments = sqliteTable(
  'bill_payments',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    ledgerTransactionId: integer('ledger_transaction_id')
      .notNull()
      .references(() => ledgerTransactions.id, { onDelete: 'cascade' }),
    billId: integer('bill_id')
      .notNull()
      .references(() => bills.id, { onDelete: 'cascade' }),
    amountPaid: real('amount_paid').notNull().default(0),
    discountApplied: real('discount_applied').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (table) => ({
    ledgerIdx: index('bill_payments_ledger_idx').on(table.ledgerTransactionId),
    billIdx: index('bill_payments_bill_idx').on(table.billId),
  })
);

export const crateTransactions = sqliteTable(
  'crate_transactions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    clientId: integer('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    billId: integer('bill_id').references(() => bills.id, {
      onDelete: 'cascade',
    }),
    date: text('date').notNull(),
    cratesGiven: integer('crates_given').notNull().default(0),
    cratesReturned: integer('crates_returned').notNull().default(0),
    notes: text('notes').notNull().default(''),
    createdAt: text('created_at').notNull(),
  },
  (table) => ({
    clientDateIdx: index('crate_client_date_idx').on(
      table.clientId,
      table.date
    ),
    billIdx: index('crate_bill_idx').on(table.billId),
  })
);

export const expenses = sqliteTable(
  'expenses',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    date: text('date').notNull(),
    category: text('category').notNull(),
    amount: real('amount').notNull(),
    notes: text('notes').notNull().default(''),
    createdAt: text('created_at').notNull(),
  },
  (table) => ({
    dateIdx: index('expenses_date_idx').on(table.date),
  })
);

export type ShopSettings = typeof shopSettings.$inferSelect;
export type Client = typeof clients.$inferSelect;
export type VegetableItem = typeof vegetableItems.$inferSelect;
export type Bill = typeof bills.$inferSelect;
export type BillItem = typeof billItems.$inferSelect;
export type LedgerTransaction = typeof ledgerTransactions.$inferSelect;
export type BillPayment = typeof billPayments.$inferSelect;
export type CrateTransaction = typeof crateTransactions.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
