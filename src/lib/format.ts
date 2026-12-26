export function round2(value: number): number {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

export function round3(value: number): number {
  return Math.round((Number(value || 0) + Number.EPSILON) * 1000) / 1000;
}

/**
 * Formats number in Indian grouping style (e.g., 1,23,456.00)
 */
export function formatINR(value: number, withSymbol = true): string {
  const num = Number(value || 0);
  const abs = Math.abs(num);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  const prefix = num < 0 ? '-' : '';
  return withSymbol ? `${prefix}₹${formatted}` : `${prefix}${formatted}`;
}

export function formatINRCompact(value: number): string {
  const num = Number(value || 0);
  const abs = Math.abs(num);
  const isWhole = Math.abs(abs - Math.round(abs)) < 0.005;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${num < 0 ? '-' : ''}₹${formatted}`;
}

export function formatWeight(value: number): string {
  return Number(value || 0).toFixed(3);
}

export function formatRate(value: number): string {
  return Number(value || 0).toFixed(2);
}

export function formatQty(value: number): string {
  const num = Number(value || 0);
  const rounded2 = round2(num);
  // Display 29.0 cleanly, and preserve 2 decimals when present (e.g., 1.25)
  const str = rounded2.toFixed(2);
  return str.endsWith('0') ? rounded2.toFixed(1) : str;
}

/**
 * Returns today's date in YYYY-MM-DD in local IST / server-safe calendar format.
 */
export function getTodayISO(): string {
  const now = new Date();
  // Format in Asia/Kolkata timezone so mandi bills always match Indian date
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback if timezone database missing
  }
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Converts YYYY-MM-DD -> DD/MM/YYYY
 */
export function formatDateDDMMYYYY(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const match = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return String(isoDate);
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/**
 * Returns YYYY-MM-01 for the month containing isoDate (default: today)
 */
export function getMonthStartISO(isoDate?: string): string {
  const base = isoDate || getTodayISO();
  return `${base.slice(0, 7)}-01`;
}

/**
 * Returns sanitized Indian mobile number (10 digits) for WhatsApp wa.me/91...
 */
export function normalizeIndianMobile(mobile: string): string {
  const digits = String(mobile || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits.slice(-10);
}

export function sanitizeFilenamePart(value: string): string {
  return String(value || 'Bill')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 60);
}

export function getBillPdfFilename(clientName: string, billNumber: string): string {
  return `${sanitizeFilenamePart(clientName)}_${sanitizeFilenamePart(billNumber)}.pdf`;
}

export function getStatementPdfFilename(
  clientName: string,
  fromDate?: string,
  toDate?: string
): string {
  const name = sanitizeFilenamePart(clientName);
  if (fromDate && toDate) {
    return `${name}_Khata_${fromDate}_to_${toDate}.pdf`;
  }
  return `${name}_Khata_Statement.pdf`;
}
