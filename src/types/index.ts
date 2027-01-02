export interface ShopSettingsDTO {
  id: number;
  shopName: string;
  shopSubtitle: string;
  address: string;
  mobiles: string;
  billPrefix: string;
  nextBillNumber: number;
  defaultLanguage: 'en' | 'gu';
  defaultPaperSize: 'A4' | 'A5';
  showLogoOnBill: boolean;
  updatedAt: string;
}

export interface ClientSummaryDTO {
  clientId: number;
  currentBalance: number;
  totalUdhar: number;
  totalJama: number;
  totalDiscount: number;
  totalPendingCrates: number;
  totalCratesGiven: number;
  totalCratesReturned: number;
  lastJamaAmount: number;
  lastJamaDate: string | null;
  lastJamaMode: string | null;
  billCount: number;
}

export interface ClientDTO {
  id: number;
  name: string;
  mobile: string;
  city: string;
  openingBalance: number;
  openingPendingCrates: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
  summary?: ClientSummaryDTO;
}

export interface VegetableItemDTO {
  id: number;
  name: string;
  gujaratiName: string;
  defaultRate: number | null;
  unit: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BillItemDTO {
  id?: number;
  billId?: number;
  vegetableItemId: number | null;
  itemName: string;
  qty: number;
  weight: number;
  rate: number;
  amount: number;
  sortOrder?: number;
}

export interface BillAccountSnapshotDTO {
  lastJamaAmount: number;
  lastJamaDate: string | null;
  previousBalance: number;
  billUnpaidAmount: number;
  totalPendingBalance: number;
  cratesBeforeBill: number;
  totalPendingCrates: number;
}

export type BillPaymentStatus = 'CASH' | 'PAID' | 'PARTIAL' | 'BAKI';

export interface BillDTO {
  id: number;
  billNumber: string;
  clientId: number;
  billDate: string;
  paymentStatus: BillPaymentStatus;
  paymentMode: 'Cash' | 'UPI' | 'Bank' | 'Other';
  totalQty: number;
  totalWeight: number;
  itemsSubtotal: number;
  commissionPercent: number | null;
  commissionAmount: number;
  tolaiAmount: number;
  grandTotal: number;
  paidAmount: number;
  discountAmount: number;
  remainingAmount: number;
  cratesGiven: number;
  cratesReturned: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
  client?: ClientDTO | null;
  itemCount?: number;
  settlementCount?: number;
}

export interface PendingBillDTO {
  id: number;
  billNumber: string;
  billDate: string;
  paymentStatus: BillPaymentStatus;
  grandTotal: number;
  paidAmount: number;
  discountAmount: number;
  remainingAmount: number;
}

export interface FullBillViewDTO extends BillDTO {
  client: ClientDTO;
  items: BillItemDTO[];
  snapshot: BillAccountSnapshotDTO;
  settings: ShopSettingsDTO;
  settledCashAmount?: number;
  settledDiscountAmount?: number;
}

export interface LedgerTransactionDTO {
  id: number;
  clientId: number;
  billId: number | null;
  relatedLedgerId?: number | null;
  billNumber?: string | null;
  billPaymentStatus?: string | null;
  date: string;
  type: 'UDHAR' | 'JAMA' | 'DISCOUNT';
  amount: number;
  paymentMode: 'Cash' | 'UPI' | 'Bank' | 'Other' | null;
  notes: string;
  createdAt: string;
  runningBalance?: number;
  clientName?: string;
}

export interface CrateTransactionDTO {
  id: number;
  clientId: number;
  billId: number | null;
  billNumber?: string | null;
  date: string;
  cratesGiven: number;
  cratesReturned: number;
  notes: string;
  createdAt: string;
  runningPendingCrates?: number;
}

export interface ExpenseDTO {
  id: number;
  date: string;
  category: string;
  amount: number;
  notes: string;
  createdAt: string;
}

export interface ClientDetailResponse {
  client: ClientDTO;
  summary: ClientSummaryDTO;
  settings: ShopSettingsDTO;
  period: {
    from: string | null;
    to: string | null;
    openingBalance: number;
    totalUdhar: number;
    totalJama: number;
    totalDiscount?: number;
    closingBalance: number;
    openingCrates: number;
    closingCrates: number;
  };
  ledger: LedgerTransactionDTO[];
  crates: CrateTransactionDTO[];
  bills: BillDTO[];
}
