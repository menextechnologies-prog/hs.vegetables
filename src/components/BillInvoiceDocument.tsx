'use client';

import React, { forwardRef } from 'react';
import type { FullBillViewDTO } from '@/types';
import { BILL_LABELS, type BillLanguage } from '@/lib/bill-i18n';
import {
  formatDateDDMMYYYY,
  formatINR,
  formatQty,
  formatRate,
  formatWeight,
} from '@/lib/format';
import { PAPER_PX_DIMENSIONS, type PaperSize } from '@/lib/pdf-export';

interface BillInvoiceDocumentProps {
  bill: FullBillViewDTO;
  language: BillLanguage;
  paperSize: PaperSize;
}

/**
 * Exact Traditional Indian Wholesale Mandi Invoice Layout.
 * Rendered at exact A4 (794x1123px) or A5 (559x794px) dimensions for
 * razor-sharp PDF capture, browser preview, and vector @media print output.
 */
export const BillInvoiceDocument = forwardRef<
  HTMLDivElement,
  BillInvoiceDocumentProps
>(function BillInvoiceDocument({ bill, language, paperSize }, ref) {
  const L = BILL_LABELS[language];
  const isA4 = paperSize === 'A4';
  const dim = PAPER_PX_DIMENSIONS[paperSize];

  const outerPadding = isA4 ? 30 : 20;
  const shopNameSize = isA4 ? 34 : 25;
  const subtitleSize = isA4 ? 12 : 9.5;
  const headerMetaSize = isA4 ? 13 : 10;
  const baseFontSize = isA4 ? 13 : 10.2;
  const tableHeaderSize = isA4 ? 12.5 : 9.8;
  const rowPadY = isA4 ? 7 : 5;
  const totalLargeSize = isA4 ? 16 : 12.8;
  const sigSpaceHeight = isA4 ? 64 : 44;

  // Minimum rows height so invoice stays tall & balanced even with 2-3 items
  const tableBodyMinHeight = isA4 ? 480 : 320;

  return (
    <div
      ref={ref}
      className="font-invoice bg-white text-black box-border"
      style={{
        width: `${dim.widthPx}px`,
        minHeight: `${dim.heightPx}px`,
        padding: `${outerPadding}px`,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Crisp Outer Black Rectangular Frame */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          border: '2px solid #000000',
          backgroundColor: '#ffffff',
        }}
      >
        {/* 1. HEADER BOX (Centered, full width) */}
        <div
          style={{
            borderBottom: '1.5px solid #000000',
            textAlign: 'center',
            padding: bill.settings.showLogoOnBill
              ? isA4
                ? '18px 96px 14px'
                : '12px 68px 10px'
              : isA4
              ? '18px 20px 14px'
              : '12px 14px 10px',
            position: 'relative',
          }}
        >
          {bill.settings.showLogoOnBill && (
            <img
              src="/logo.png?v=2"
              alt={bill.settings.shopName}
              style={{
                position: 'absolute',
                left: isA4 ? '20px' : '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                width: isA4 ? '68px' : '48px',
                height: isA4 ? '68px' : '48px',
                objectFit: 'contain',
              }}
            />
          )}
          {bill.settings.shopSubtitle && (
            <div
              style={{
                fontSize: `${subtitleSize}px`,
                fontWeight: 600,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                marginBottom: isA4 ? '4px' : '2px',
              }}
            >
              {bill.settings.shopSubtitle}
            </div>
          )}
          <h1
            style={{
              margin: 0,
              fontSize: `${shopNameSize}px`,
              fontWeight: 700,
              lineHeight: 1.15,
              letterSpacing: '0.01em',
            }}
          >
            {bill.settings.shopName}
          </h1>
          {bill.settings.address && (
            <div
              style={{
                marginTop: isA4 ? '6px' : '4px',
                fontSize: `${headerMetaSize}px`,
                lineHeight: 1.35,
              }}
            >
              {bill.settings.address}
            </div>
          )}
          {bill.settings.mobiles && (
            <div
              style={{
                marginTop: isA4 ? '3px' : '2px',
                fontSize: `${headerMetaSize}px`,
                fontWeight: 600,
                lineHeight: 1.35,
              }}
            >
              {L.mobilePrefix} {bill.settings.mobiles}
            </div>
          )}
        </div>

        {/* 2. CUSTOMER & BILL INFO ROW */}
        <div
          style={{
            display: 'flex',
            borderBottom: '1.5px solid #000000',
            fontSize: `${baseFontSize}px`,
          }}
        >
          {/* Left: Client Name & City */}
          <div
            style={{
              width: '62%',
              borderRight: '1.5px solid #000000',
              padding: isA4 ? '11px 14px' : '8px 10px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
            }}
          >
            <div style={{ lineHeight: 1.35 }}>
              <span style={{ fontWeight: 400 }}>{L.salutation} </span>
              <span
                style={{
                  fontWeight: 700,
                  fontSize: `${baseFontSize + (isA4 ? 1.5 : 1)}px`,
                }}
              >
                {bill.client.name}
              </span>
            </div>
            <div
              style={{
                marginTop: isA4 ? '3px' : '2px',
                minHeight: `${baseFontSize * 1.25}px`,
                fontWeight: 500,
              }}
            >
              {bill.client.city || '\u00A0'}
            </div>
          </div>

          {/* Right: Bill No & Date */}
          <div
            style={{
              width: '38%',
              padding: isA4 ? '11px 14px' : '8px 10px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: isA4 ? '4px' : '3px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                gap: '8px',
              }}
            >
              <span style={{ fontWeight: 600 }}>{L.billNo}</span>
              <span
                style={{
                  fontWeight: 700,
                  fontSize: `${baseFontSize + (isA4 ? 1.5 : 1)}px`,
                }}
              >
                {bill.billNumber}
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                gap: '8px',
              }}
            >
              <span style={{ fontWeight: 600 }}>{L.date}</span>
              <span style={{ fontWeight: 600 }}>
                {formatDateDDMMYYYY(bill.billDate)}
              </span>
            </div>
          </div>
        </div>

        {/* 3. FIVE-COLUMN ITEMIZED TABLE (Flex column with continuous vertical borders) */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            minHeight: `${tableBodyMinHeight}px`,
          }}
        >
          {/* Table Header */}
          <div
            style={{
              display: 'flex',
              borderBottom: '1.5px solid #000000',
              fontWeight: 700,
              fontSize: `${tableHeaderSize}px`,
              backgroundColor: '#f8fafc',
            }}
          >
            <div
              style={{
                width: '38%',
                borderRight: '1px solid #000000',
                padding: isA4 ? '8px 10px' : '6px 7px',
                textAlign: 'left',
              }}
            >
              {L.colParticulars}
            </div>
            <div
              style={{
                width: '13%',
                borderRight: '1px solid #000000',
                padding: isA4 ? '8px 8px' : '6px 5px',
                textAlign: 'right',
              }}
            >
              {L.colQty}
            </div>
            <div
              style={{
                width: '16%',
                borderRight: '1px solid #000000',
                padding: isA4 ? '8px 8px' : '6px 5px',
                textAlign: 'right',
              }}
            >
              {L.colWeight}
            </div>
            <div
              style={{
                width: '14%',
                borderRight: '1px solid #000000',
                padding: isA4 ? '8px 8px' : '6px 5px',
                textAlign: 'right',
              }}
            >
              {L.colRate}
            </div>
            <div
              style={{
                width: '19%',
                padding: isA4 ? '8px 10px' : '6px 7px',
                textAlign: 'right',
              }}
            >
              {L.colAmount}
            </div>
          </div>

          {/* Table Body Rows + Flexible Spacer keeping continuous vertical borders */}
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              fontSize: `${baseFontSize}px`,
            }}
          >
            {bill.items.map((item, idx) => (
              <div key={item.id ?? idx} style={{ display: 'flex' }}>
                <div
                  style={{
                    width: '38%',
                    borderRight: '1px solid #000000',
                    padding: `${rowPadY}px ${isA4 ? 10 : 7}px`,
                    wordBreak: 'break-word',
                    fontWeight: 500,
                  }}
                >
                  {item.itemName}
                </div>
                <div
                  style={{
                    width: '13%',
                    borderRight: '1px solid #000000',
                    padding: `${rowPadY}px ${isA4 ? 8 : 5}px`,
                    textAlign: 'right',
                  }}
                >
                  {formatQty(item.qty)}
                </div>
                <div
                  style={{
                    width: '16%',
                    borderRight: '1px solid #000000',
                    padding: `${rowPadY}px ${isA4 ? 8 : 5}px`,
                    textAlign: 'right',
                  }}
                >
                  {formatWeight(item.weight)}
                </div>
                <div
                  style={{
                    width: '14%',
                    borderRight: '1px solid #000000',
                    padding: `${rowPadY}px ${isA4 ? 8 : 5}px`,
                    textAlign: 'right',
                  }}
                >
                  {formatRate(item.rate)}
                </div>
                <div
                  style={{
                    width: '19%',
                    padding: `${rowPadY}px ${isA4 ? 10 : 7}px`,
                    textAlign: 'right',
                    fontWeight: 500,
                  }}
                >
                  {formatINR(item.amount, false)}
                </div>
              </div>
            ))}

            {/* Elastic filler row extending the vertical column borders */}
            <div style={{ flex: 1, display: 'flex', minHeight: '24px' }}>
              <div
                style={{ width: '38%', borderRight: '1px solid #000000' }}
              />
              <div
                style={{ width: '13%', borderRight: '1px solid #000000' }}
              />
              <div
                style={{ width: '16%', borderRight: '1px solid #000000' }}
              />
              <div
                style={{ width: '14%', borderRight: '1px solid #000000' }}
              />
              <div style={{ width: '19%' }} />
            </div>
          </div>

          {/* 4. TOTALS ROW */}
          <div
            style={{
              display: 'flex',
              borderTop: '1.5px solid #000000',
              borderBottom: '1.5px solid #000000',
              fontWeight: 700,
              fontSize: `${baseFontSize}px`,
              backgroundColor: '#f8fafc',
            }}
          >
            <div
              style={{
                width: '38%',
                borderRight: '1px solid #000000',
                padding: isA4 ? '8px 10px' : '6px 7px',
              }}
            >
              {L.total}
            </div>
            <div
              style={{
                width: '13%',
                borderRight: '1px solid #000000',
                padding: isA4 ? '8px 8px' : '6px 5px',
                textAlign: 'right',
              }}
            >
              {formatQty(bill.totalQty)}
            </div>
            <div
              style={{
                width: '16%',
                borderRight: '1px solid #000000',
                padding: isA4 ? '8px 8px' : '6px 5px',
                textAlign: 'right',
              }}
            >
              {formatWeight(bill.totalWeight)}
            </div>
            <div
              style={{
                width: '14%',
                borderRight: '1px solid #000000',
                padding: isA4 ? '8px 8px' : '6px 5px',
              }}
            />
            <div
              style={{
                width: '19%',
                padding: isA4 ? '8px 10px' : '6px 7px',
                textAlign: 'right',
              }}
            >
              {formatINR(bill.itemsSubtotal, false)}
            </div>
          </div>
        </div>

        {/* 5. BOTTOM SPLIT SUMMARY BOX (Two equal halves) */}
        <div
          style={{
            display: 'flex',
            borderBottom: '1.5px solid #000000',
            fontSize: `${baseFontSize}px`,
          }}
        >
          {/* Left Half: Client Account Summary */}
          <div
            style={{
              width: '50%',
              borderRight: '1.5px solid #000000',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div
              style={{
                padding: isA4 ? '10px 14px' : '7px 10px',
                display: 'flex',
                flexDirection: 'column',
                gap: isA4 ? '7px' : '4px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  gap: '6px',
                }}
              >
                <span>{L.lastJama}</span>
                <span style={{ fontWeight: 600 }}>
                  {formatINR(bill.snapshot.lastJamaAmount)}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  gap: '6px',
                }}
              >
                <span>{L.previousBalance}</span>
                <span style={{ fontWeight: 600 }}>
                  {formatINR(bill.snapshot.previousBalance)}
                </span>
              </div>
              {(bill.paymentStatus === 'PARTIAL' || bill.paymentStatus === 'PAID') && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: '6px',
                    fontSize: `${baseFontSize - 1.5}px`,
                    color: '#334155',
                  }}
                >
                  <span>
                    {L.paidAmount} {formatINR(bill.paidAmount)}
                    {bill.discountAmount > 0 ? ` (-${formatINR(bill.discountAmount)})` : ''}
                  </span>
                  <span>
                    {bill.paymentStatus === 'PAID'
                      ? language === 'gu'
                        ? 'ચૂકતે'
                        : 'Cleared'
                      : `${L.remainingBaki} ${formatINR(bill.remainingAmount)}`}
                  </span>
                </div>
              )}
            </div>
            <div
              style={{
                borderTop: '1px solid #000000',
                padding: isA4 ? '9px 14px' : '7px 10px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                gap: '6px',
                fontWeight: 700,
                fontSize: `${totalLargeSize}px`,
              }}
            >
              <span>{L.totalPendingBalance}</span>
              <span>{formatINR(bill.snapshot.totalPendingBalance)}</span>
            </div>
          </div>

          {/* Right Half: Charges & Grand Total */}
          <div
            style={{
              width: '50%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div
              style={{
                padding: isA4 ? '10px 14px' : '7px 10px',
                display: 'flex',
                flexDirection: 'column',
                gap: isA4 ? '7px' : '4px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  gap: '6px',
                }}
              >
                <span>
                  {L.commission}
                  {bill.commissionPercent ? ` (${bill.commissionPercent}%)` : ''}
                </span>
                <span style={{ fontWeight: 600 }}>
                  {formatINR(bill.commissionAmount)}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  gap: '6px',
                }}
              >
                <span>{L.tolai}</span>
                <span style={{ fontWeight: 600 }}>
                  {formatINR(bill.tolaiAmount)}
                </span>
              </div>
            </div>
            <div
              style={{
                borderTop: '1.5px solid #000000',
                padding: isA4 ? '9px 14px' : '7px 10px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                gap: '6px',
                fontWeight: 700,
                fontSize: `${totalLargeSize}px`,
                backgroundColor: '#f8fafc',
              }}
            >
              <span>{L.grandTotal}</span>
              <span>{formatINR(bill.grandTotal)}</span>
            </div>
          </div>
        </div>

        {/* 6. FOOTER BOX: Pending Crates + Authorised Signatory */}
        <div
          style={{
            padding: isA4 ? '12px 16px 14px' : '9px 12px 10px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div
            style={{
              textAlign: 'center',
              fontSize: `${baseFontSize + (isA4 ? 0.5 : 0.3)}px`,
              fontWeight: 700,
              marginBottom: isA4 ? '6px' : '4px',
            }}
          >
            {L.totalPendingCrates} {bill.snapshot.totalPendingCrates}
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              marginTop: isA4 ? '4px' : '2px',
            }}
          >
            <div
              style={{
                fontSize: `${baseFontSize - 1.5}px`,
                color: '#334155',
              }}
            >
              {(bill.cratesGiven > 0 || bill.cratesReturned > 0) && (
                <div>
                  {L.cratesThisBill} +{bill.cratesGiven} / -{bill.cratesReturned}
                </div>
              )}
              <div style={{ marginTop: '2px' }}>
                {bill.paymentStatus}
                {bill.paymentMode && bill.paymentStatus !== 'BAKI'
                  ? ` (${bill.paymentMode})`
                  : ''}
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: `${baseFontSize + (isA4 ? 0.5 : 0.2)}px`,
                }}
              >
                {L.forShop(bill.settings.shopName)}
              </div>
              <div style={{ height: `${sigSpaceHeight}px` }} />
              <div
                style={{
                  fontSize: `${baseFontSize - 1}px`,
                  fontWeight: 500,
                }}
              >
                {L.authorisedSignatory}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
