export type PermissionKey =
  | 'cashier'
  | 'inventory'
  | 'analytics'
  | 'profitLoss'
  | 'customerDebts'
  | 'ledger'
  | 'workers'
  | 'excelExport'
  | 'allowOutOfStockSale';

export interface CompanySettings {
  id: string;
  companyName: string;
  vatNumber: string;
  address?: string;
  phone?: string;
  vatRate: number;
  currency: string;
  maxCustomerDebtLimit?: number;
  footerQuickNumber?: string;
  updatedAt?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  picture?: string;
  role: 'admin';
  active: boolean;
}

export interface Product {
  id: string;
  name: string;
  barcode: string;
  costPrice: number;
  sellPrice: number;
  stock: number;
  minStock: number;
  notes?: string;
  imageDataUrl?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  type: 'in' | 'out' | 'return' | 'adjust';
  quantity: number;
  note?: string;
  actorUid: string;
  actorName: string;
  dateStr: string;
  timeStr: string;
  createdAt?: unknown;
}

export interface SaleItem {
  productId: string;
  name: string;
  barcode: string;
  costPrice: number;
  sellPrice: number;
  quantity: number;
  lineTotal: number;
}

export type PaymentMethod =
  | 'cash'
  | 'transfer'
  | 'debt'
  | 'partial_cash'
  | 'partial_transfer';

export interface Sale {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone?: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  taxAmount?: number;
  total: number;
  paidAmount: number;
  remainingAmount: number;
  cashReceived?: number;
  changeAmount?: number;
  paymentMethod: PaymentMethod;
  status: 'active' | 'archived' | 'returned';
  dateStr: string;
  timeStr: string;
  createdBy: string;
  createdByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DebtPayment {
  id: string;
  amount: number;
  method: 'cash' | 'transfer';
  dateStr: string;
  timeStr: string;
  actorUid: string;
  actorName: string;
  createdAt?: unknown;
}

export interface CustomerDebt {
  id: string;
  saleId: string;
  customerName: string;
  customerPhone: string;
  items: SaleItem[];
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  purchaseDate: string;
  purchaseTime: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  payments?: DebtPayment[];
}

export interface WorkerSalaryPayment {
  id: string;
  amount: number;
  note?: string;
  dateStr: string;
  timeStr: string;
  actorUid: string;
  actorName: string;
  createdAt?: unknown;
}

export interface Worker {
  id: string;
  name: string;
  phone: string;
  baseSalary: number;
  totalPaid: number;
  dateStr: string;
  timeStr: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  payments?: WorkerSalaryPayment[];
}

export interface LedgerPayment {
  id: string;
  amount: number;
  note?: string;
  dateStr: string;
  timeStr: string;
  actorUid: string;
  actorName: string;
  createdAt?: unknown;
}

export interface LedgerEntry {
  id: string;
  entityName: string;
  amount: number;
  paidAmount: number;
  remainingAmount: number;
  personName: string;
  phone: string;
  type: 'wholesale' | 'expense';
  dateStr: string;
  timeStr: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  payments?: LedgerPayment[];
}

export interface ExportArchive {
  id: string;
  exportedBy: string;
  exportedByName: string;
  cashCount: number;
  cashTotal: number;
  transferCount: number;
  transferTotal: number;
  grandTotal: number;
  fileName: string;
  dateStr: string;
  timeStr: string;
  createdAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  action: 'create' | 'update' | 'delete' | 'export' | 'payment';
  section: string;
  targetName: string;
  details: string;
  dateStr: string;
  timeStr: string;
  createdAt?: unknown;
}

export interface CurrencyConversion {
  id: string;
  fromAmount: number;
  fromCurrency: string;
  toAmount: number;
  toCurrency: string;
  dateStr: string;
  timeStr: string;
  note?: string;
  createdBy: string;
}

export interface DailyClosing {
  id: string;
  dateStr: string;
  timeStr: string;
  openingBalance: number;
  totalReceipts: number;
  totalPaymentsOut: number;
  expenses: number;
  expectedBalance: number;
  actualBalance: number;
  difference: number;
  notes?: string;
  createdBy: string;
}

export interface TaskItem {
  id: string;
  title: string;
  assignee: string;
  dueDate: string;
  dueTime?: string;
  status: 'pending' | 'completed';
  notes?: string;
  relatedProductId?: string;
  createdDateStr: string;
  createdTimeStr: string;
  completedAtStr?: string;
  createdBy: string;
}

export type AppSection =
  | 'home'
  | 'cashier'
  | 'inventory'
  | 'workers'
  | 'data'
  | 'analytics'
  | 'debts'
  | 'ledger'
  | 'currency'
  | 'smartAnalyst'
  | 'tasks'
  | 'admin';
