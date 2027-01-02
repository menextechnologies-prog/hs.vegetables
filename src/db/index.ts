import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';
import { DEFAULT_VEGETABLES } from './seed';

type DbInstance = BetterSQLite3Database<typeof schema>;

declare global {
  // eslint-disable-next-line no-var
  var __hsVegSqlite: Database.Database | undefined;
  // eslint-disable-next-line no-var
  var __hsVegDb: DbInstance | undefined;
  // eslint-disable-next-line no-var
  var __hsVegDbPath: string | undefined;
  // eslint-disable-next-line no-var
  var __hsVegShutdownRegistered: boolean | undefined;
}

function resolveDatabasePath(): string {
  const dbPath =
    process.env.DATABASE_PATH?.trim() ||
    path.join(process.cwd(), 'data', 'hs_vegetable.db');
  return path.isAbsolute(dbPath) ? dbPath : path.resolve(process.cwd(), dbPath);
}

function initializeSchema(sqlite: Database.Database): void {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS shop_settings (
      id INTEGER PRIMARY KEY,
      shop_name TEXT NOT NULL DEFAULT 'H.S. Vegetable',
      shop_subtitle TEXT NOT NULL DEFAULT 'Wholesale Vegetable Merchant & Commission Agent',
      address TEXT NOT NULL DEFAULT 'Shop No. 12, APMC Market Yard, Sardar Patel Subzi Mandi',
      mobiles TEXT NOT NULL DEFAULT '98250 12345, 98250 67890',
      bill_prefix TEXT NOT NULL DEFAULT '',
      next_bill_number INTEGER NOT NULL DEFAULT 1001,
      default_language TEXT NOT NULL DEFAULT 'en',
      default_paper_size TEXT NOT NULL DEFAULT 'A5',
      show_logo_on_bill INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      mobile TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      opening_balance REAL NOT NULL DEFAULT 0,
      opening_pending_crates INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS clients_name_idx ON clients (name);
    CREATE INDEX IF NOT EXISTS clients_mobile_idx ON clients (mobile);

    CREATE TABLE IF NOT EXISTS vegetable_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      gujarati_name TEXT NOT NULL DEFAULT '',
      default_rate REAL,
      unit TEXT NOT NULL DEFAULT 'kg',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bill_number TEXT NOT NULL UNIQUE,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      bill_date TEXT NOT NULL,
      payment_status TEXT NOT NULL,
      payment_mode TEXT NOT NULL DEFAULT 'Cash',
      total_qty REAL NOT NULL DEFAULT 0,
      total_weight REAL NOT NULL DEFAULT 0,
      items_subtotal REAL NOT NULL DEFAULT 0,
      commission_percent REAL,
      commission_amount REAL NOT NULL DEFAULT 0,
      tolai_amount REAL NOT NULL DEFAULT 0,
      grand_total REAL NOT NULL DEFAULT 0,
      paid_amount REAL NOT NULL DEFAULT 0,
      discount_amount REAL NOT NULL DEFAULT 0,
      remaining_amount REAL NOT NULL DEFAULT 0,
      crates_given INTEGER NOT NULL DEFAULT 0,
      crates_returned INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS bills_client_idx ON bills (client_id);
    CREATE INDEX IF NOT EXISTS bills_date_idx ON bills (bill_date);
    CREATE INDEX IF NOT EXISTS bills_status_idx ON bills (payment_status);

    CREATE TABLE IF NOT EXISTS bill_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bill_id INTEGER NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
      vegetable_item_id INTEGER REFERENCES vegetable_items(id) ON DELETE SET NULL,
      item_name TEXT NOT NULL,
      qty REAL NOT NULL DEFAULT 0,
      weight REAL NOT NULL DEFAULT 0,
      rate REAL NOT NULL DEFAULT 0,
      amount REAL NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS bill_items_bill_idx ON bill_items (bill_id);

    CREATE TABLE IF NOT EXISTS ledger_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      bill_id INTEGER REFERENCES bills(id) ON DELETE CASCADE,
      related_ledger_id INTEGER,
      date TEXT NOT NULL,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_mode TEXT,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS ledger_client_date_idx ON ledger_transactions (client_id, date);
    CREATE INDEX IF NOT EXISTS ledger_bill_idx ON ledger_transactions (bill_id);

    CREATE TABLE IF NOT EXISTS bill_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ledger_transaction_id INTEGER NOT NULL REFERENCES ledger_transactions(id) ON DELETE CASCADE,
      bill_id INTEGER NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
      amount_paid REAL NOT NULL DEFAULT 0,
      discount_applied REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS bill_payments_ledger_idx ON bill_payments (ledger_transaction_id);
    CREATE INDEX IF NOT EXISTS bill_payments_bill_idx ON bill_payments (bill_id);

    CREATE TABLE IF NOT EXISTS crate_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      bill_id INTEGER REFERENCES bills(id) ON DELETE CASCADE,
      related_ledger_id INTEGER,
      date TEXT NOT NULL,
      crates_given INTEGER NOT NULL DEFAULT 0,
      crates_returned INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS crate_client_date_idx ON crate_transactions (client_id, date);
    CREATE INDEX IF NOT EXISTS crate_bill_idx ON crate_transactions (bill_id);

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS expenses_date_idx ON expenses (date);
  `);

  // Lightweight idempotent column migrations for existing SQLite databases
  const settingsCols = sqlite
    .prepare('PRAGMA table_info(shop_settings)')
    .all() as Array<{ name: string }>;
  if (!settingsCols.some((c) => c.name === 'show_logo_on_bill')) {
    sqlite.exec(
      'ALTER TABLE shop_settings ADD COLUMN show_logo_on_bill INTEGER NOT NULL DEFAULT 0;'
    );
  }

  const billCols = sqlite
    .prepare('PRAGMA table_info(bills)')
    .all() as Array<{ name: string }>;
  if (!billCols.some((c) => c.name === 'discount_amount')) {
    sqlite.exec(
      'ALTER TABLE bills ADD COLUMN discount_amount REAL NOT NULL DEFAULT 0;'
    );
  }

  const ledgerCols = sqlite
    .prepare('PRAGMA table_info(ledger_transactions)')
    .all() as Array<{ name: string }>;
  if (!ledgerCols.some((c) => c.name === 'related_ledger_id')) {
    sqlite.exec(
      'ALTER TABLE ledger_transactions ADD COLUMN related_ledger_id INTEGER;'
    );
  }
  sqlite.exec(
    'CREATE INDEX IF NOT EXISTS ledger_related_idx ON ledger_transactions (related_ledger_id);'
  );

  // Normalize legacy title-case bill statuses safely (idempotent)
  sqlite.exec(`
    UPDATE bills SET payment_status = 'CASH' WHERE payment_status = 'Cash';
    UPDATE bills SET payment_status = 'BAKI' WHERE payment_status = 'Baki';
    UPDATE bills SET payment_status = 'PARTIAL' WHERE payment_status = 'Partial';
  `);

  // One-time safe backfill for bills where both paid_amount and remaining_amount are 0
  sqlite.exec(`
    UPDATE bills
      SET paid_amount = ROUND(grand_total, 2), remaining_amount = 0
      WHERE payment_status = 'CASH'
        AND paid_amount = 0 AND remaining_amount = 0 AND grand_total > 0;
    UPDATE bills
      SET remaining_amount = ROUND(grand_total, 2)
      WHERE payment_status = 'BAKI'
        AND paid_amount = 0 AND remaining_amount = 0 AND grand_total > 0;
  `);

  const now = new Date().toISOString();
  const existingSettings = sqlite
    .prepare('SELECT id FROM shop_settings WHERE id = 1')
    .get();

  if (!existingSettings) {
    sqlite
      .prepare(
        `INSERT INTO shop_settings (
          id, shop_name, shop_subtitle, address, mobiles,
          bill_prefix, next_bill_number, default_language, default_paper_size, show_logo_on_bill, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        1,
        'H.S. Vegetable',
        'Wholesale Vegetable Merchant & Commission Agent',
        'Shop No. 12, APMC Market Yard, Sardar Patel Subzi Mandi',
        '98250 12345, 98250 67890',
        '',
        1001,
        'en',
        'A5',
        0,
        now
      );

    const vegCount = sqlite
      .prepare('SELECT COUNT(*) as cnt FROM vegetable_items')
      .get() as { cnt: number };

    if (vegCount.cnt === 0) {
      const insertVeg = sqlite.prepare(
        `INSERT OR IGNORE INTO vegetable_items (
          name, gujarati_name, default_rate, unit, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, 'kg', 1, ?, ?)`
      );
      const seedTx = sqlite.transaction(() => {
        for (const item of DEFAULT_VEGETABLES) {
          insertVeg.run(item.name, item.gujaratiName, item.defaultRate, now, now);
        }
      });
      seedTx();
    }
  }
}

export function getSqlite(): Database.Database {
  const targetPath = resolveDatabasePath();

  if (globalThis.__hsVegSqlite && globalThis.__hsVegDbPath === targetPath) {
    return globalThis.__hsVegSqlite;
  }

  if (globalThis.__hsVegSqlite && globalThis.__hsVegDbPath !== targetPath) {
    try {
      globalThis.__hsVegSqlite.close();
    } catch {
      // ignore close errors on path switch
    }
    globalThis.__hsVegSqlite = undefined;
    globalThis.__hsVegDb = undefined;
  }

  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });

  const sqlite = new Database(targetPath);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('busy_timeout = 5000');

  initializeSchema(sqlite);

  console.log(`[DB] Connected to SQLite database: ${targetPath}`);

  if (!globalThis.__hsVegShutdownRegistered) {
    globalThis.__hsVegShutdownRegistered = true;
    const closeGracefully = () => {
      try {
        if (globalThis.__hsVegSqlite?.open) {
          globalThis.__hsVegSqlite.pragma('wal_checkpoint(TRUNCATE)');
          globalThis.__hsVegSqlite.close();
        }
      } catch {
        // ignore errors during shutdown
      }
    };
    process.once('SIGTERM', closeGracefully);
    process.once('SIGINT', closeGracefully);
  }

  globalThis.__hsVegSqlite = sqlite;
  globalThis.__hsVegDbPath = targetPath;
  globalThis.__hsVegDb = drizzle(sqlite, { schema });

  return sqlite;
}

export function getDb(): DbInstance {
  getSqlite();
  return globalThis.__hsVegDb!;
}

export function getDatabasePath(): string {
  return resolveDatabasePath();
}
