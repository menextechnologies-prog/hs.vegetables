'use client';

import React from 'react';
import type { ClientDetailResponse, LedgerTransactionDTO } from '@/types';
import { BILL_LABELS, type BillLanguage } from '@/lib/bill-i18n';
import { formatDateDDMMYYYY, formatINR } from '@/lib/format';
import { PAPER_PX_DIMENSIONS } from '@/lib/pdf-export';

interface StatementPagesProps {
  detail: ClientDetailResponse;
  language: BillLanguage;
}

const FIRST_PAGE_ROWS = 20;
const OTHER_PAGE_ROWS = 28;

export function paginateLedgerRows(
  rows: LedgerTransactionDTO[]
): LedgerTransactionDTO[][] {
  if (rows.length === 0) return [[]];
  const pages: LedgerTransactionDTO[][] = [];
  pages.push(rows.slice(0, FIRST_PAGE_ROWS));
  let idx = FIRST_PAGE_ROWS;
  while (idx < rows.length) {
    pages.push(rows.slice(idx, idx + OTHER_PAGE_ROWS));
    idx += OTHER_PAGE_ROWS;
  }
  return pages;
}

export function StatementPage({
  detail,
  language,
  rows,
  pageIndex,
  totalPages,
  isFirstPage,
  isLastPage,
}: {
  detail: ClientDetailResponse;
  language: BillLanguage;
  rows: LedgerTransactionDTO[];
  pageIndex: number;
  totalPages: number;
  isFirstPage: boolean;
  isLastPage: boolean;
}) {
  const L = BILL_LABELS[language];
  const dim = PAPER_PX_DIMENSIONS.A4;
  const periodLabel =
    detail.period.from || detail.period.to
      ? `${detail.period.from ? formatDateDDMMYYYY(detail.period.from) : '...'} - ${
          detail.period.to ? formatDateDDMMYYYY(detail.period.to) : '...'
        }`
      : L.allTime;

  return (
    <div
      className="font-invoice bg-white text-black print-page-break box-border"
      style={{
        width: `${dim.widthPx}px`,
        height: `${dim.heightPx}px`,
        padding: '28px',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          flex: 1,
          border: '2px solid #000000',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div
          style={{
            borderBottom: '1.5px solid #000000',
            textAlign: 'center',
            padding: isFirstPage ? '14px 18px 10px' : '10px 18px',
          }}
        >
          <div style={{ fontSize: isFirstPage ? '26px' : '18px', fontWeight: 700 }}>
            {detail.settings.shopName}
          </div>
          {isFirstPage && detail.settings.address && (
            <div style={{ fontSize: '12px', marginTop: '3px' }}>
              {detail.settings.address}
            </div>
          )}
          {isFirstPage && detail.settings.mobiles && (
            <div style={{ fontSize: '12px', fontWeight: 600, marginTop: '2px' }}>
              {L.mobilePrefix} {detail.settings.mobiles}
            </div>
          )}
          <div
            style={{
              marginTop: '6px',
              fontSize: '13px',
              fontWeight: 700,
              letterSpacing: '0.06em',
              borderTop: '1px solid #000000',
              paddingTop: '5px',
            }}
          >
            {L.statementTitle}
          </div>
        </div>

        {/* Client & Period Info (First Page) */}
        {isFirstPage && (
          <div
            style={{
              display: 'flex',
              borderBottom: '1.5px solid #000000',
              fontSize: '12.5px',
            }}
          >
            <div
              style={{
                width: '55%',
                borderRight: '1.5px solid #000000',
                padding: '10px 14px',
              }}
            >
              <div>
                {L.salutation}{' '}
                <strong style={{ fontSize: '14px' }}>{detail.client.name}</strong>
              </div>
              {detail.client.city && (
                <div style={{ marginTop: '2px' }}>{detail.client.city}</div>
              )}
              {detail.client.mobile && (
                <div style={{ marginTop: '2px' }}>
                  {L.mobilePrefix} {detail.client.mobile}
                </div>
              )}
            </div>
            <div style={{ width: '45%', padding: '10px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 600 }}>{L.statementPeriod}</span>
                <span style={{ fontWeight: 700 }}>{periodLabel}</span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: '4px',
                }}
              >
                <span>{L.openingBalance}</span>
                <span style={{ fontWeight: 700 }}>
                  {formatINR(detail.period.openingBalance)}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: '3px',
                }}
              >
                <span>{L.openingCrates}</span>
                <span style={{ fontWeight: 600 }}>{detail.period.openingCrates}</span>
              </div>
            </div>
          </div>
        )}

        {/* Ledger Table */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              display: 'flex',
              borderBottom: '1.5px solid #000000',
              fontWeight: 700,
              fontSize: '11.5px',
              backgroundColor: '#f8fafc',
            }}
          >
            <div style={{ width: '14%', borderRight: '1px solid #000', padding: '7px 8px' }}>
              {L.colDate}
            </div>
            <div style={{ width: '36%', borderRight: '1px solid #000', padding: '7px 8px' }}>
              {L.colDetails}
            </div>
            <div style={{ width: '16%', borderRight: '1px solid #000', padding: '7px 8px', textAlign: 'right' }}>
              {L.colUdhar}
            </div>
            <div style={{ width: '16%', borderRight: '1px solid #000', padding: '7px 8px', textAlign: 'right' }}>
              {L.colJama}
            </div>
            <div style={{ width: '18%', padding: '7px 8px', textAlign: 'right' }}>
              {L.colBalance}
            </div>
          </div>

          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', fontSize: '11.5px' }}>
            {rows.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#475569' }}>
                No transactions in this period.
              </div>
            ) : (
              rows.map((tx) => {
                const label =
                  tx.notes ||
                  (tx.billNumber
                    ? `Bill #${tx.billNumber}`
                    : tx.type === 'JAMA'
                    ? 'Payment Received'
                    : tx.type === 'DISCOUNT'
                    ? language === 'gu'
                      ? 'વટાવ (કસર)'
                      : 'Discount (Kasar)'
                    : 'Udhar Entry');
                const modeNote =
                  tx.type === 'JAMA' && tx.paymentMode ? ` (${tx.paymentMode})` : '';
                return (
                  <div
                    key={tx.id}
                    style={{
                      display: 'flex',
                      borderBottom: '1px solid #cbd5e1',
                    }}
                  >
                    <div style={{ width: '14%', borderRight: '1px solid #000', padding: '6px 8px' }}>
                      {formatDateDDMMYYYY(tx.date)}
                    </div>
                    <div
                      style={{
                        width: '36%',
                        borderRight: '1px solid #000',
                        padding: '6px 8px',
                        wordBreak: 'break-word',
                      }}
                    >
                      {label}
                      {modeNote}
                    </div>
                    <div
                      style={{
                        width: '16%',
                        borderRight: '1px solid #000',
                        padding: '6px 8px',
                        textAlign: 'right',
                      }}
                    >
                      {tx.type === 'UDHAR' ? formatINR(tx.amount, false) : ''}
                    </div>
                    <div
                      style={{
                        width: '16%',
                        borderRight: '1px solid #000',
                        padding: '6px 8px',
                        textAlign: 'right',
                        fontWeight: tx.type !== 'UDHAR' ? 600 : 400,
                      }}
                    >
                      {tx.type === 'JAMA'
                        ? formatINR(tx.amount, false)
                        : tx.type === 'DISCOUNT'
                        ? `${formatINR(tx.amount, false)} *`
                        : ''}
                    </div>
                    <div
                      style={{
                        width: '18%',
                        padding: '6px 8px',
                        textAlign: 'right',
                        fontWeight: 600,
                      }}
                    >
                      {formatINR(tx.runningBalance ?? 0, false)}
                    </div>
                  </div>
                );
              })
            )}

            {/* Filler vertical borders */}
            <div style={{ flex: 1, display: 'flex' }}>
              <div style={{ width: '14%', borderRight: '1px solid #000' }} />
              <div style={{ width: '36%', borderRight: '1px solid #000' }} />
              <div style={{ width: '16%', borderRight: '1px solid #000' }} />
              <div style={{ width: '16%', borderRight: '1px solid #000' }} />
              <div style={{ width: '18%' }} />
            </div>
          </div>
        </div>

        {/* Summary Footer on Last Page */}
        {isLastPage && (
          <div style={{ borderTop: '1.5px solid #000000' }}>
            <div
              style={{
                display: 'flex',
                borderBottom: '1px solid #000000',
                fontWeight: 700,
                fontSize: '12px',
                backgroundColor: '#f8fafc',
              }}
            >
              <div style={{ width: '50%', borderRight: '1px solid #000', padding: '8px 10px' }}>
                {L.total}
              </div>
              <div style={{ width: '16%', borderRight: '1px solid #000', padding: '8px 8px', textAlign: 'right' }}>
                {formatINR(detail.period.totalUdhar, false)}
              </div>
              <div style={{ width: '16%', borderRight: '1px solid #000', padding: '8px 8px', textAlign: 'right' }}>
                {formatINR(
                  detail.period.totalJama + (detail.period.totalDiscount || 0),
                  false
                )}
              </div>
              <div style={{ width: '18%', padding: '8px 8px', textAlign: 'right' }}>
                {formatINR(detail.period.closingBalance, false)}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-end',
                padding: '12px 14px',
                fontSize: '13px',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '15px' }}>
                  {L.closingBalance} {formatINR(detail.period.closingBalance)}
                </div>
                <div style={{ marginTop: '4px', fontWeight: 600 }}>
                  {L.closingCrates} {detail.summary.totalPendingCrates}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 700 }}>
                  {L.forShop(detail.settings.shopName)}
                </div>
                <div style={{ height: '38px' }} />
                <div style={{ fontSize: '11px' }}>{L.authorisedSignatory}</div>
              </div>
            </div>
          </div>
        )}

        {/* Page Counter */}
        <div
          style={{
            borderTop: '1px solid #cbd5e1',
            padding: '5px 12px',
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '10px',
            color: '#475569',
          }}
        >
          <span>{detail.client.name}</span>
          <span>{L.pageOf(pageIndex + 1, totalPages)}</span>
        </div>
      </div>
    </div>
  );
}

export function StatementDocument({ detail, language }: StatementPagesProps) {
  const pages = paginateLedgerRows(detail.ledger);
  return (
    <>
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
    </>
  );
}
