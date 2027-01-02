'use client';

import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import type { FullBillViewDTO, ClientDetailResponse } from '@/types';
import {
  formatDateDDMMYYYY,
  formatINR,
  formatWeight,
  normalizeIndianMobile,
} from '@/lib/format';

export type PaperSize = 'A4' | 'A5';

export const PAPER_PX_DIMENSIONS: Record<
  PaperSize,
  { widthPx: number; heightPx: number; widthMm: number; heightMm: number }
> = {
  A4: { widthPx: 794, heightPx: 1123, widthMm: 210, heightMm: 297 },
  A5: { widthPx: 559, heightPx: 794, widthMm: 148, heightMm: 210 },
};

let cachedFontCSS: string | null = null;

async function fetchFontAsBase64(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load font: ${url}`);
  }
  const buffer = await res.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(
      ...Array.from(bytes.subarray(i, i + chunkSize))
    );
  }
  return btoa(binary);
}

export async function getEmbeddedFontCSS(): Promise<string> {
  if (cachedFontCSS) return cachedFontCSS;

  try {
    const [inter400, inter600, inter700, guj400, guj700] = await Promise.all([
      fetchFontAsBase64('/fonts/inter-latin-400-normal.woff2'),
      fetchFontAsBase64('/fonts/inter-latin-600-normal.woff2'),
      fetchFontAsBase64('/fonts/inter-latin-700-normal.woff2'),
      fetchFontAsBase64('/fonts/noto-sans-gujarati-gujarati-400-normal.woff2'),
      fetchFontAsBase64('/fonts/noto-sans-gujarati-gujarati-700-normal.woff2'),
    ]);

    cachedFontCSS = `
      @font-face {
        font-family: 'Inter';
        font-style: normal;
        font-weight: 400;
        src: url(data:font/woff2;base64,${inter400}) format('woff2');
      }
      @font-face {
        font-family: 'Inter';
        font-style: normal;
        font-weight: 600;
        src: url(data:font/woff2;base64,${inter600}) format('woff2');
      }
      @font-face {
        font-family: 'Inter';
        font-style: normal;
        font-weight: 700;
        src: url(data:font/woff2;base64,${inter700}) format('woff2');
      }
      @font-face {
        font-family: 'Noto Sans Gujarati';
        font-style: normal;
        font-weight: 400;
        src: url(data:font/woff2;base64,${guj400}) format('woff2');
        unicode-range: U+0951-0952,U+0964-0965,U+0A80-0AFF,U+200C-200D,U+20B9,U+25CC,U+A830-A839;
      }
      @font-face {
        font-family: 'Noto Sans Gujarati';
        font-style: normal;
        font-weight: 700;
        src: url(data:font/woff2;base64,${guj700}) format('woff2');
        unicode-range: U+0951-0952,U+0964-0965,U+0A80-0AFF,U+200C-200D,U+20B9,U+25CC,U+A830-A839;
      }
    `;
    return cachedFontCSS;
  } catch (err) {
    console.warn('Could not inline fonts for PDF capture:', err);
    return '';
  }
}

export async function renderElementsToPdfBlob(
  elements: HTMLElement[],
  paperSize: PaperSize = 'A5'
): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts) {
    await document.fonts.ready;
  }

  const fontEmbedCSS = await getEmbeddedFontCSS();
  const dim = PAPER_PX_DIMENSIONS[paperSize];

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: paperSize.toLowerCase() as 'a4' | 'a5',
    compress: true,
  });

  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    if (i > 0) {
      pdf.addPage(paperSize.toLowerCase() as 'a4' | 'a5', 'portrait');
    }

    const dataUrl = await toPng(el, {
      pixelRatio: 3,
      backgroundColor: '#ffffff',
      fontEmbedCSS,
      cacheBust: false,
      skipAutoScale: true,
    });

    const rect = el.getBoundingClientRect();
    const elRatio = rect.height > 0 ? rect.width / rect.height : dim.widthMm / dim.heightMm;
    const pageRatio = dim.widthMm / dim.heightMm;

    if (elRatio >= pageRatio - 0.01) {
      // Fit to width
      const renderW = dim.widthMm;
      const renderH = renderW / elRatio;
      pdf.addImage(dataUrl, 'PNG', 0, 0, renderW, Math.min(renderH, dim.heightMm), undefined, 'FAST');
    } else {
      // Slightly taller than one page — scale to fit height centered horizontally so nothing clips
      const renderH = dim.heightMm;
      const renderW = renderH * elRatio;
      const offsetX = Math.max(0, (dim.widthMm - renderW) / 2);
      pdf.addImage(dataUrl, 'PNG', offsetX, 0, renderW, renderH, undefined, 'FAST');
    }
  }

  return pdf.output('blob');
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function injectPrintPageStyle(paperSize: PaperSize): () => void {
  const styleId = 'dynamic-print-page-size';
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `@page { size: ${paperSize} portrait; margin: 0; }`;

  return () => {
    const el = document.getElementById(styleId);
    if (el) el.remove();
  };
}

export function buildBillWhatsAppText(bill: FullBillViewDTO): string {
  const lines: string[] = [];
  lines.push(`*${bill.settings.shopName}*`);
  if (bill.settings.mobiles) {
    lines.push(`M: ${bill.settings.mobiles}`);
  }
  lines.push(`────────────────`);
  lines.push(`*Bill No:* ${bill.billNumber}`);
  lines.push(`*Date:* ${formatDateDDMMYYYY(bill.billDate)}`);
  lines.push(
    `*Customer:* ${bill.client.name}${bill.client.city ? ` (${bill.client.city})` : ''}`
  );
  lines.push(`────────────────`);

  for (const item of bill.items) {
    lines.push(
      `• ${item.itemName}: ${formatWeight(item.weight)} kg × ₹${item.rate.toFixed(2)} = ₹${item.amount.toFixed(2)}`
    );
  }

  lines.push(`────────────────`);
  lines.push(`Items Subtotal: ${formatINR(bill.itemsSubtotal)}`);
  if (bill.commissionAmount > 0) {
    lines.push(`Commission: ${formatINR(bill.commissionAmount)}`);
  }
  if (bill.tolaiAmount > 0) {
    lines.push(`Tolai: ${formatINR(bill.tolaiAmount)}`);
  }
  lines.push(`*Grand Total: ${formatINR(bill.grandTotal)}*`);
  lines.push(`Status: ${bill.paymentStatus}`);
  if (bill.paymentStatus === 'PARTIAL') {
    lines.push(`Paid: ${formatINR(bill.paidAmount)} | Baki: ${formatINR(bill.remainingAmount)}`);
  }
  if (bill.discountAmount > 0) {
    lines.push(`Discount (Kasar): ${formatINR(bill.discountAmount)}`);
  }
  lines.push(`────────────────`);
  if (bill.snapshot.lastJamaAmount > 0) {
    lines.push(`Last Jama: ${formatINR(bill.snapshot.lastJamaAmount)}`);
  }
  lines.push(`Previous Balance: ${formatINR(bill.snapshot.previousBalance)}`);
  lines.push(`*Total Pending Balance: ${formatINR(bill.snapshot.totalPendingBalance)}*`);
  lines.push(`Pending Crates: ${bill.snapshot.totalPendingCrates}`);
  lines.push(`\nThank you for your business!`);

  return lines.join('\n');
}

export function buildStatementWhatsAppText(detail: ClientDetailResponse): string {
  const periodStr =
    detail.period.from || detail.period.to
      ? `${detail.period.from ? formatDateDDMMYYYY(detail.period.from) : 'Start'} to ${
          detail.period.to ? formatDateDDMMYYYY(detail.period.to) : 'Today'
        }`
      : 'All Records';

  return [
    `*${detail.settings.shopName}*`,
    `Khata Statement (${periodStr})`,
    `────────────────`,
    `*Customer:* ${detail.client.name}${detail.client.city ? ` (${detail.client.city})` : ''}`,
    `Opening Balance: ${formatINR(detail.period.openingBalance)}`,
    `Total Udhar: ${formatINR(detail.period.totalUdhar)}`,
    `Total Jama: ${formatINR(detail.period.totalJama)}`,
    `*Total Pending Balance: ${formatINR(detail.period.closingBalance)}*`,
    `Total Pending Crates: ${detail.summary.totalPendingCrates}`,
    `────────────────`,
    detail.settings.mobiles ? `M: ${detail.settings.mobiles}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildWhatsAppUrl(mobile: string, text: string): string {
  const clean = normalizeIndianMobile(mobile);
  const encoded = encodeURIComponent(text);
  if (clean.length === 10) {
    return `https://wa.me/91${clean}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export async function sharePdfOnWhatsApp(options: {
  blob: Blob;
  filename: string;
  mobile: string;
  text: string;
}): Promise<'shared' | 'downloaded-and-opened'> {
  const file = new File([options.blob], options.filename, {
    type: 'application/pdf',
  });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: options.filename.replace(/\.pdf$/i, ''),
        text: options.text,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      // User cancelled share dialog — don't force popup fallback on explicit cancel
      if (err instanceof Error && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  // Desktop fallback: download PDF immediately + open WhatsApp Web/App with summary
  triggerBlobDownload(options.blob, options.filename);
  const waUrl = buildWhatsAppUrl(options.mobile, options.text);
  window.open(waUrl, '_blank', 'noopener,noreferrer');
  return 'downloaded-and-opened';
}
