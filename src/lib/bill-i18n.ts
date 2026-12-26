export type BillLanguage = 'en' | 'gu';

export interface BillLabels {
  salutation: string;
  billNo: string;
  date: string;
  mobilePrefix: string;
  colParticulars: string;
  colQty: string;
  colWeight: string;
  colRate: string;
  colAmount: string;
  total: string;
  lastJama: string;
  previousBalance: string;
  totalPendingBalance: string;
  commission: string;
  tolai: string;
  grandTotal: string;
  totalPendingCrates: string;
  cratesThisBill: string;
  paidAmount: string;
  remainingBaki: string;
  forShop: (shopName: string) => string;
  authorisedSignatory: string;
  statementTitle: string;
  statementPeriod: string;
  openingBalance: string;
  openingCrates: string;
  colDate: string;
  colDetails: string;
  colUdhar: string;
  colJama: string;
  colBalance: string;
  closingBalance: string;
  closingCrates: string;
  paymentMode: string;
  pageOf: (p: number, total: number) => string;
  allTime: string;
}

export const BILL_LABELS: Record<BillLanguage, BillLabels> = {
  en: {
    salutation: 'Mr. / Shree',
    billNo: 'Bill No.',
    date: 'Date:',
    mobilePrefix: 'M-',
    colParticulars: 'Particulars (Item)',
    colQty: 'Qty (Dagina)',
    colWeight: 'Weight (kg)',
    colRate: 'Rate',
    colAmount: 'Amount',
    total: 'Total',
    lastJama: 'Last Jama Amount:',
    previousBalance: 'Previous Balance:',
    totalPendingBalance: 'Total Pending Balance:',
    commission: 'Commission',
    tolai: 'Tolai',
    grandTotal: 'Grand Total',
    totalPendingCrates: 'Total Pending Crates:',
    cratesThisBill: 'Crates (Given / Returned):',
    paidAmount: 'Paid:',
    remainingBaki: 'Bill Baki:',
    forShop: (shopName: string) => `For ${shopName}`,
    authorisedSignatory: '(Authorised Signatory)',
    statementTitle: 'KHATA (ACCOUNT) STATEMENT',
    statementPeriod: 'Period:',
    openingBalance: 'Opening Balance:',
    openingCrates: 'Opening Crates:',
    colDate: 'Date',
    colDetails: 'Particulars / Details',
    colUdhar: 'Udhar (Debit)',
    colJama: 'Jama (Credit)',
    colBalance: 'Balance',
    closingBalance: 'Closing Pending Balance:',
    closingCrates: 'Total Pending Crates:',
    paymentMode: 'Mode',
    pageOf: (p, total) => `Page ${p} of ${total}`,
    allTime: 'All Records',
  },
  gu: {
    salutation: 'શ્રી',
    billNo: 'બીલ નં.',
    date: 'તા.:',
    mobilePrefix: 'મો-',
    colParticulars: 'વિગત',
    colQty: 'દાગીના',
    colWeight: 'વજન (kg)',
    colRate: 'ભાવ',
    colAmount: 'રકમ',
    total: 'ટોટલ',
    lastJama: 'છેલી જમા રકમ:',
    previousBalance: 'આગલા બાકી:',
    totalPendingBalance: 'કુલ બાકી:',
    commission: 'કમીશન',
    tolai: 'તોલાઈ',
    grandTotal: 'કુલ સરવાળો',
    totalPendingCrates: 'કુલ કેરેટ બાકી:',
    cratesThisBill: 'કેરેટ (આપેલ / પરત):',
    paidAmount: 'જમા:',
    remainingBaki: 'બીલ બાકી:',
    forShop: (shopName: string) => `${shopName} તરફથી`,
    authorisedSignatory: '(અધિકૃત સહી)',
    statementTitle: 'ખાતાવહી (હિસાબ) સ્ટેટમેન્ટ',
    statementPeriod: 'સમયગાળો:',
    openingBalance: 'શરૂઆતની બાકી:',
    openingCrates: 'શરૂઆતના કેરેટ:',
    colDate: 'તારીખ',
    colDetails: 'વિગત',
    colUdhar: 'ઉધાર',
    colJama: 'જમા',
    colBalance: 'બાકી',
    closingBalance: 'કુલ બાકી રકમ:',
    closingCrates: 'કુલ કેરેટ બાકી:',
    paymentMode: 'માધ્યમ',
    pageOf: (p, total) => `પાનું ${p} / ${total}`,
    allTime: 'બધો હિસાબ',
  },
};
