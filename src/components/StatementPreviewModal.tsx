'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Printer, Share2, X, Loader2, Languages } from 'lucide-react';
import type { ClientDetailResponse } from '@/types';
import type { BillLanguage } from '@/lib/bill-i18n';
import {
  StatementDocument,
  StatementPage,
  paginateLedgerRows,
} from './StatementDocument';
import {
  PAPER_PX_DIMENSIONS,
  buildStatementWhatsAppText,
  injectPrintPageStyle,
  renderElementsToPdfBlob,
  sharePdfOnWhatsApp,
  triggerBlobDownload,
} from '@/lib/pdf-export';
import { getStatementPdfFilename } from '@/lib/format';
import { useToast } from './ToastProvider';
import { useLanguage } from '@/context/LanguageContext';

interface StatementPreviewModalProps {
  open: boolean;
  detail: ClientDetailResponse | null;
  onClose: () => void;
}

export function StatementPreviewModal({
  open,
  detail,
  onClose,
}: StatementPreviewModalProps) {
  const { success, error } = useToast();
  const { lang: appLang, t } = useLanguage();
  const [language, setLanguage] = useState<BillLanguage>(appLang);
  const [busy, setBusy] = useState<string | null>(null);
  const [printRoot, setPrintRoot] = useState<HTMLElement | null>(null);
  const [zoom, setZoom] = useState(1);

  const pagesRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPrintRoot(document.getElementById('print-portal'));
  }, []);

  useEffect(() => {
    if (detail && open) {
      setLanguage(appLang || detail.settings.defaultLanguage || 'en');
    }
  }, [detail, open, appLang]);

  useEffect(() => {
    if (!open || !detail) return;
    const recalc = () => {
      const avail =
        (containerRef.current?.clientWidth || window.innerWidth - 32) - 24;
      const targetW = PAPER_PX_DIMENSIONS.A4.widthPx;
      setZoom(avail < targetW ? Math.max(0.36, avail / targetW) : 1);
    };
    recalc();
    window.addEventListener('resize', recalc);
    return () => window.removeEventListener('resize', recalc);
  }, [open, detail]);

  if (!open || !detail) return null;

  const pages = paginateLedgerRows(detail.ledger);
  const filename = getStatementPdfFilename(
    detail.client.name,
    detail.period.from || undefined,
    detail.period.to || undefined
  );

  const capturePages = async (): Promise<Blob> => {
    const els = Array.from(
      pagesRef.current?.children || []
    ) as HTMLElement[];
    return renderElementsToPdfBlob(els, 'A4');
  };

  const handleDownload = async () => {
    setBusy('download');
    try {
      const blob = await capturePages();
      triggerBlobDownload(blob, filename);
      success(`Downloaded ${filename}`);
    } catch (err) {
      console.error(err);
      error('Failed to export statement PDF.');
    } finally {
      setBusy(null);
    }
  };

  const handleWhatsApp = async () => {
    setBusy('whatsapp');
    try {
      const blob = await capturePages();
      const text = buildStatementWhatsAppText(detail);
      const res = await sharePdfOnWhatsApp({
        blob,
        filename,
        mobile: detail.client.mobile,
        text,
      });
      if (res === 'downloaded-and-opened') {
        success(`PDF downloaded & WhatsApp opened — attach ${filename} to send.`);
      }
    } catch (err) {
      console.error(err);
      error('Could not share statement on WhatsApp.');
    } finally {
      setBusy(null);
    }
  };

  const handlePrint = async () => {
    const cleanup = injectPrintPageStyle('A4');
    document.body.classList.add('is-printing-document');
    try {
      if (document.fonts) await document.fonts.ready;
      await new Promise((r) => setTimeout(r, 120));
      const onAfter = () => {
        document.body.classList.remove('is-printing-document');
        cleanup();
        window.removeEventListener('afterprint', onAfter);
      };
      window.addEventListener('afterprint', onAfter);
      window.print();
      window.setTimeout(() => {
        document.body.classList.remove('is-printing-document');
        cleanup();
      }, 3000);
    } catch {
      document.body.classList.remove('is-printing-document');
      cleanup();
    }
  };

  const dim = PAPER_PX_DIMENSIONS.A4;

  return (
    <>
      <div
        className="no-print fixed inset-0 z-[80] flex flex-col bg-slate-900/70 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-slate-900 sm:text-base">
              {t('khataStatement')} — {detail.client.name}
            </h2>
            <p className="truncate text-xs text-slate-500">
              {pages.length} {t('pagesLabel')} • A4 • {filename}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
              <Languages className="ml-1.5 mr-1 h-3.5 w-3.5 text-slate-400" />
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`rounded-md px-2.5 py-1 ${
                  language === 'en' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('gu')}
                className={`rounded-md px-2.5 py-1 ${
                  language === 'gu' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                ગુજરાતી
              </button>
            </div>
            <button
              type="button"
              onClick={handleDownload}
              disabled={busy !== null}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              {busy === 'download' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {t('downloadPdfBtn')}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={busy !== null}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              {t('printA4')}
            </button>
            <button
              type="button"
              onClick={handleWhatsApp}
              disabled={busy !== null}
              className="btn-primary px-3 py-1.5 text-xs"
            >
              {busy === 'whatsapp' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Share2 className="h-3.5 w-3.5" />
              )}
              {t('whatsapp')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Close statement preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div
          ref={containerRef}
          className="flex-1 overflow-auto bg-slate-200/80 p-4 sm:p-6"
        >
          <div className="mx-auto flex flex-col items-center gap-6">
            {pages.map((rows, idx) => (
              <div
                key={idx}
                className="shadow-xl ring-1 ring-slate-900/10"
                style={{
                  width: `${dim.widthPx * zoom}px`,
                  height: `${dim.heightPx * zoom}px`,
                  overflow: 'hidden',
                  backgroundColor: '#fff',
                }}
              >
                <div
                  style={{
                    transform: `scale(${zoom})`,
                    transformOrigin: 'top left',
                    width: `${dim.widthPx}px`,
                  }}
                >
                  <StatementPage
                    detail={detail}
                    language={language}
                    rows={rows}
                    pageIndex={idx}
                    totalPages={pages.length}
                    isFirstPage={idx === 0}
                    isLastPage={idx === pages.length - 1}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Off-screen unscaled capture nodes */}
        <div
          ref={pagesRef}
          aria-hidden="true"
          style={{ position: 'fixed', left: '-9999px', top: 0, pointerEvents: 'none' }}
        >
          {pages.map((rows, idx) => (
            <StatementPage
              key={idx}
              detail={detail}
              language={language}
              rows={rows}
              pageIndex={idx}
              totalPages={pages.length}
              isFirstPage={idx === 0}
              isLastPage={idx === pages.length - 1}
            />
          ))}
        </div>
      </div>

      {printRoot &&
        createPortal(
          <StatementDocument detail={detail} language={language} />,
          printRoot
        )}
    </>
  );
}
