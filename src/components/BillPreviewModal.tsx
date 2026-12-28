'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  Printer,
  Share2,
  X,
  Loader2,
  ExternalLink,
  Languages,
} from 'lucide-react';
import type { FullBillViewDTO } from '@/types';
import type { BillLanguage } from '@/lib/bill-i18n';
import { BillInvoiceDocument } from './BillInvoiceDocument';
import {
  PAPER_PX_DIMENSIONS,
  buildBillWhatsAppText,
  injectPrintPageStyle,
  renderElementsToPdfBlob,
  sharePdfOnWhatsApp,
  triggerBlobDownload,
  type PaperSize,
} from '@/lib/pdf-export';
import { getBillPdfFilename } from '@/lib/format';
import { useToast } from './ToastProvider';
import { useLanguage } from '@/context/LanguageContext';

interface BillPreviewModalProps {
  open: boolean;
  bill: FullBillViewDTO | null;
  onClose: () => void;
  autoPrintPaper?: PaperSize | null;
}

export function BillPreviewModal({
  open,
  bill,
  onClose,
  autoPrintPaper = null,
}: BillPreviewModalProps) {
  const { success, error } = useToast();
  const { lang: appLang, t } = useLanguage();
  const [language, setLanguage] = useState<BillLanguage>(appLang);
  const [paperSize, setPaperSize] = useState<PaperSize>('A5');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [printRoot, setPrintRoot] = useState<HTMLElement | null>(null);
  const [zoom, setZoom] = useState(1);

  const captureRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPrintRoot(document.getElementById('print-portal'));
  }, []);

  useEffect(() => {
    if (bill && open) {
      setLanguage(appLang || bill.settings.defaultLanguage || 'en');
      setPaperSize(autoPrintPaper || bill.settings.defaultPaperSize || 'A5');
    }
  }, [bill, open, autoPrintPaper, appLang]);

  useEffect(() => {
    if (!open || !bill) return;
    const recalcZoom = () => {
      const avail = (containerRef.current?.clientWidth || window.innerWidth - 32) - 24;
      const targetW = PAPER_PX_DIMENSIONS[paperSize].widthPx;
      setZoom(avail < targetW ? Math.max(0.38, avail / targetW) : 1);
    };
    recalcZoom();
    window.addEventListener('resize', recalcZoom);
    return () => window.removeEventListener('resize', recalcZoom);
  }, [open, bill, paperSize]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  const handlePrint = async (size: PaperSize) => {
    if (!bill) return;
    setPaperSize(size);
    const cleanupPage = injectPrintPageStyle(size);
    document.body.classList.add('is-printing-document');

    try {
      if (document.fonts) await document.fonts.ready;
      await new Promise((r) => setTimeout(r, 120));
      const onAfterPrint = () => {
        document.body.classList.remove('is-printing-document');
        cleanupPage();
        window.removeEventListener('afterprint', onAfterPrint);
      };
      window.addEventListener('afterprint', onAfterPrint);
      window.print();
      window.setTimeout(() => {
        document.body.classList.remove('is-printing-document');
        cleanupPage();
      }, 3000);
    } catch {
      document.body.classList.remove('is-printing-document');
      cleanupPage();
      error('Could not open print dialog.');
    }
  };

  useEffect(() => {
    if (open && bill && autoPrintPaper) {
      const t = window.setTimeout(() => {
        handlePrint(autoPrintPaper);
      }, 250);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, bill?.id, autoPrintPaper]);

  if (!open || !bill) return null;

  const filename = getBillPdfFilename(bill.client.name, bill.billNumber);

  const handleDownloadPdf = async () => {
    if (!captureRef.current) return;
    setBusyAction('download');
    try {
      const blob = await renderElementsToPdfBlob(
        [captureRef.current],
        paperSize
      );
      triggerBlobDownload(blob, filename);
      success(`Downloaded ${filename}`);
    } catch (err) {
      console.error(err);
      error('Failed to generate PDF. Try Direct Print → Save as PDF.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenPdfTab = async () => {
    if (!captureRef.current) return;
    setBusyAction('view');
    try {
      const blob = await renderElementsToPdfBlob(
        [captureRef.current],
        paperSize
      );
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      console.error(err);
      error('Failed to open PDF preview.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleWhatsApp = async () => {
    if (!captureRef.current) return;
    setBusyAction('whatsapp');
    try {
      const blob = await renderElementsToPdfBlob(
        [captureRef.current],
        paperSize
      );
      const text = buildBillWhatsAppText(bill);
      const result = await sharePdfOnWhatsApp({
        blob,
        filename,
        mobile: bill.client.mobile,
        text,
      });
      if (result === 'downloaded-and-opened') {
        success(`PDF downloaded (${filename}) & WhatsApp opened — attach the PDF to send.`);
      }
    } catch (err) {
      console.error(err);
      error('Could not share bill on WhatsApp.');
    } finally {
      setBusyAction(null);
    }
  };

  const dim = PAPER_PX_DIMENSIONS[paperSize];

  return (
    <>
      <div
        className="no-print fixed inset-0 z-[80] flex flex-col bg-slate-900/70 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
      >
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex min-w-0 items-center gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                Bill #{bill.billNumber} — {bill.client.name}
              </h2>
              <p className="truncate text-xs text-slate-500">{filename}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language Toggle */}
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
              <Languages className="ml-1.5 mr-1 h-3.5 w-3.5 text-slate-400" />
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`rounded-md px-2.5 py-1 transition ${
                  language === 'en'
                    ? 'bg-white text-brand-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('gu')}
                className={`rounded-md px-2.5 py-1 transition ${
                  language === 'gu'
                    ? 'bg-white text-brand-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ગુજરાતી
              </button>
            </div>

            {/* Paper Size Toggle */}
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
              {(['A5', 'A4'] as PaperSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setPaperSize(sz)}
                  className={`rounded-md px-2.5 py-1 transition ${
                    paperSize === sz
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleOpenPdfTab}
              disabled={busyAction !== null}
              className="btn-secondary px-3 py-1.5 text-xs"
              title="Open generated PDF in a new browser tab"
            >
              {busyAction === 'view' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ExternalLink className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">{t('viewPdfBtn')}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={busyAction !== null}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              {busyAction === 'download' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {t('pdf')}
            </button>

            <button
              type="button"
              onClick={() => handlePrint(paperSize)}
              disabled={busyAction !== null}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              {t('print')} {paperSize}
            </button>

            <button
              type="button"
              onClick={handleWhatsApp}
              disabled={busyAction !== null}
              className="btn-primary px-3 py-1.5 text-xs"
            >
              {busyAction === 'whatsapp' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Share2 className="h-3.5 w-3.5" />
              )}
              {t('whatsapp')}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label="Close preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scaled Live Preview Canvas */}
        <div
          ref={containerRef}
          className="flex-1 overflow-auto bg-slate-200/80 p-4 sm:p-6"
        >
          <div className="mx-auto flex justify-center">
            <div
              className="shadow-xl ring-1 ring-slate-900/10"
              style={{
                width: `${dim.widthPx * zoom}px`,
                minHeight: `${dim.heightPx * zoom}px`,
                overflow: 'hidden',
                backgroundColor: '#ffffff',
              }}
            >
              <div
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                  width: `${dim.widthPx}px`,
                }}
              >
                <BillInvoiceDocument
                  bill={bill}
                  language={language}
                  paperSize={paperSize}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Off-screen unscaled capture node for crisp pixelRatio:3 PDF output */}
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: '-9999px',
            top: 0,
            pointerEvents: 'none',
            zIndex: -1,
          }}
        >
          <BillInvoiceDocument
            ref={captureRef}
            bill={bill}
            language={language}
            paperSize={paperSize}
          />
        </div>
      </div>

      {/* True Vector Print Portal */}
      {printRoot &&
        createPortal(
          <BillInvoiceDocument
            bill={bill}
            language={language}
            paperSize={paperSize}
          />,
          printRoot
        )}
    </>
  );
}
