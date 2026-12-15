import type {
  CurrencyConversion,
  CustomerDebt,
  LedgerEntry,
  Sale,
  SaleItem,
  Worker,
} from '../types/erp';

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(val: number, currency = 'ر.س'): string {
  const safe = Number.isFinite(val) ? round2(val) : 0;
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `\u2066${formatted}\u2069 ${currency}`;
}

export function formatNowDateTime(now = new Date()): { dateStr: string; timeStr: string; iso: string } {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return {
    dateStr: `${yyyy}-${mm}-${dd}`,
    timeStr: `${hh}:${min}:${ss}`,
    iso: now.toISOString(),
  };
}

export function safeEmailDocId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

export function calculateCartTotals(
  items: SaleItem[],
  discount: number,
  vatRate = 0
): {
  subtotal: number;
  discount: number;
  taxableAmount: number;
  taxAmount: number;
  total: number;
  totalCost: number;
  grossProfit: number;
} {
  const subtotal = round2(
    items.reduce((sum, item) => sum + round2(item.sellPrice * item.quantity), 0)
  );
  const safeDiscount = Math.max(0, Math.min(round2(discount || 0), subtotal));
  const taxableAmount = round2(Math.max(0, subtotal - safeDiscount));
  const safeVat = Math.max(0, vatRate || 0);
  const taxAmount = round2((taxableAmount * safeVat) / 100);
  const total = round2(taxableAmount + taxAmount);
  const totalCost = round2(
    items.reduce((sum, item) => sum + round2(item.costPrice * item.quantity), 0)
  );
  const grossProfit = round2(taxableAmount - totalCost);

  return {
    subtotal,
    discount: safeDiscount,
    taxableAmount,
    taxAmount,
    total,
    totalCost,
    grossProfit,
  };
}

export function calculateCashChange(
  total: number,
  received: number
): { change: number; isSufficient: boolean } {
  const safeTotal = round2(Math.max(0, total));
  const safeReceived = round2(Math.max(0, received));
  if (safeReceived < safeTotal) {
    return { change: 0, isSufficient: false };
  }
  return { change: round2(safeReceived - safeTotal), isSufficient: true };
}

export function calculatePartialPayment(
  total: number,
  paidNow: number
): { paidAmount: number; remainingAmount: number; isValid: boolean } {
  const safeTotal = round2(Math.max(0, total));
  const safePaid = round2(paidNow);
  if (!Number.isFinite(safePaid) || safePaid <= 0 || safePaid >= safeTotal) {
    return { paidAmount: 0, remainingAmount: safeTotal, isValid: false };
  }
  return {
    paidAmount: safePaid,
    remainingAmount: round2(safeTotal - safePaid),
    isValid: true,
  };
}

export function calculateDebtSettlement(
  totalAmount: number,
  alreadyPaid: number,
  payNow: number
): { newPaidAmount: number; newRemainingAmount: number; isValid: boolean } {
  const safeTotal = round2(Math.max(0, totalAmount));
  const safePrevPaid = round2(Math.max(0, alreadyPaid));
  const currentRemaining = round2(Math.max(0, safeTotal - safePrevPaid));
  const safePayNow = round2(payNow);

  if (!Number.isFinite(safePayNow) || safePayNow <= 0 || safePayNow > currentRemaining) {
    return {
      newPaidAmount: safePrevPaid,
      newRemainingAmount: currentRemaining,
      isValid: false,
    };
  }

  const newPaidAmount = round2(safePrevPaid + safePayNow);
  const newRemainingAmount = round2(Math.max(0, safeTotal - newPaidAmount));

  return {
    newPaidAmount,
    newRemainingAmount,
    isValid: true,
  };
}

export function calculateWorkerRemaining(baseSalary: number, totalPaid: number): number {
  return round2(Math.max(0, baseSalary - totalPaid));
}

export function calculateLedgerSummary(entries: LedgerEntry[]): {
  wholesaleTotal: number;
  wholesalePaid: number;
  wholesaleRemaining: number;
  expenseTotal: number;
  expensePaid: number;
  expenseRemaining: number;
  totalRemaining: number;
} {
  let wholesaleTotal = 0;
  let wholesalePaid = 0;
  let wholesaleRemaining = 0;
  let expenseTotal = 0;
  let expensePaid = 0;
  let expenseRemaining = 0;

  for (const e of entries) {
    if (e.type === 'wholesale') {
      wholesaleTotal = round2(wholesaleTotal + e.amount);
      wholesalePaid = round2(wholesalePaid + e.paidAmount);
      wholesaleRemaining = round2(wholesaleRemaining + e.remainingAmount);
    } else {
      expenseTotal = round2(expenseTotal + e.amount);
      expensePaid = round2(expensePaid + e.paidAmount);
      expenseRemaining = round2(expenseRemaining + e.remainingAmount);
    }
  }

  return {
    wholesaleTotal,
    wholesalePaid,
    wholesaleRemaining,
    expenseTotal,
    expensePaid,
    expenseRemaining,
    totalRemaining: round2(wholesaleRemaining + expenseRemaining),
  };
}

export function buildDebtReminderMessage(remainingAmount: number, currency = 'ر.س'): string {
  const formatted = `${round2(remainingAmount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency}`;
  return `السلام عليكم ورحمة الله وبركاته،
أخي الكريم، أذكّرك بالمبلغ المستحق عليك (${formatted})، وأرجو منك التكرم بسداد الدين في أقرب وقت ممكن، فأنا بحاجة إلى المبلغ هذه الفترة، وأتمنى منك عدم التأخير.
بارك الله فيك، وجزاك الله خيرًا، وأعانك على قضاء ما عليك.`;
}

export function formatPhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('05') && digits.length === 10) {
    return `966${digits.slice(1)}`;
  }
  if (digits.startsWith('00')) {
    return digits.slice(2);
  }
  return digits;
}

export function formatPhoneForSms(phone: string): string {
  const trimmed = phone.trim();
  if (!trimmed) return '';
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/[^\d]/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : digits;
}

export function buildSmsHref(phone: string, message: string): string {
  const cleanPhone = formatPhoneForSms(phone);
  return `sms:${cleanPhone}?body=${encodeURIComponent(message)}`;
}

export function buildWhatsAppHref(phone: string, message: string): string {
  const waPhone = formatPhoneForWhatsApp(phone);
  const encodedMsg = encodeURIComponent(message);
  return waPhone
    ? `https://api.whatsapp.com/send?phone=${waPhone}&text=${encodedMsg}`
    : `https://api.whatsapp.com/send?text=${encodedMsg}`;
}

export function buildZatcaTlvBase64(params: {
  sellerName: string;
  vatNumber: string;
  timestamp: string;
  totalWithVat: number;
  vatAmount: number;
}): string {
  const encoder = new TextEncoder();
  const fields: Array<[number, string]> = [
    [1, params.sellerName || 'الشركة'],
    [2, params.vatNumber || '300000000000003'],
    [3, params.timestamp],
    [4, round2(params.totalWithVat).toFixed(2)],
    [5, round2(params.vatAmount).toFixed(2)],
  ];

  const chunks: number[] = [];
  for (const [tag, value] of fields) {
    const valBytes = encoder.encode(value);
    chunks.push(tag, valBytes.length, ...valBytes);
  }

  const bytes = new Uint8Array(chunks);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

export interface AnalyticsSummary {
  dailySales: number;
  weeklySales: number;
  monthlySales: number;
  totalSales: number;
  totalGrossProfit: number;
  ledgerExpenses: number;
  workersSalariesPaid: number;
  totalExpenses: number;
  netProfit: number;
  profitMarginPercent: number;
  totalCustomerDebtsDue: number;
  topProducts: Array<{
    productId: string;
    name: string;
    quantitySold: number;
    revenue: number;
    profit: number;
  }>;
  dailyChartSeries: Array<{
    dateStr: string;
    label: string;
    sales: number;
    profit: number;
  }>;
}

export function calculateAnalytics(
  sales: Sale[],
  ledgerEntries: LedgerEntry[],
  workers: Worker[],
  customerDebts: CustomerDebt[],
  referenceDate = new Date()
): AnalyticsSummary {
  const validSales = sales.filter((s) => s.status !== 'returned');
  const todayStr = formatNowDateTime(referenceDate).dateStr;

  const weekAgo = new Date(referenceDate);
  weekAgo.setDate(weekAgo.getDate() - 6);
  const weekAgoStr = formatNowDateTime(weekAgo).dateStr;

  const monthPrefix = todayStr.slice(0, 7);

  let dailySales = 0;
  let weeklySales = 0;
  let monthlySales = 0;
  let totalSales = 0;
  let totalCostOfGoods = 0;
  let totalTax = 0;

  const productMap = new Map<
    string,
    { productId: string; name: string; quantitySold: number; revenue: number; profit: number }
  >();

  const dailyBuckets = new Map<string, { sales: number; profit: number }>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(referenceDate);
    d.setDate(d.getDate() - i);
    const key = formatNowDateTime(d).dateStr;
    dailyBuckets.set(key, { sales: 0, profit: 0 });
  }

  for (const sale of validSales) {
    const saleNetRevenue = round2(sale.total - (sale.taxAmount || 0));
    const saleCost = round2(
      sale.items.reduce((sum, item) => sum + item.costPrice * item.quantity, 0)
    );
    const saleProfit = round2(saleNetRevenue - saleCost);

    totalSales = round2(totalSales + sale.total);
    totalCostOfGoods = round2(totalCostOfGoods + saleCost);
    totalTax = round2(totalTax + (sale.taxAmount || 0));

    if (sale.dateStr === todayStr) {
      dailySales = round2(dailySales + sale.total);
    }
    if (sale.dateStr >= weekAgoStr && sale.dateStr <= todayStr) {
      weeklySales = round2(weeklySales + sale.total);
    }
    if (sale.dateStr.startsWith(monthPrefix)) {
      monthlySales = round2(monthlySales + sale.total);
    }

    if (dailyBuckets.has(sale.dateStr)) {
      const b = dailyBuckets.get(sale.dateStr)!;
      b.sales = round2(b.sales + sale.total);
      b.profit = round2(b.profit + saleProfit);
    }

    for (const item of sale.items) {
      const existing = productMap.get(item.productId) || {
        productId: item.productId,
        name: item.name,
        quantitySold: 0,
        revenue: 0,
        profit: 0,
      };
      const itemProfit = round2((item.sellPrice - item.costPrice) * item.quantity);
      existing.quantitySold += item.quantity;
      existing.revenue = round2(existing.revenue + item.lineTotal);
      existing.profit = round2(existing.profit + itemProfit);
      productMap.set(item.productId, existing);
    }
  }

  const totalGrossProfit = round2(totalSales - totalTax - totalCostOfGoods);

  const ledgerExpenses = round2(
    ledgerEntries
      .filter((e) => e.type === 'expense')
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  );
  const workersSalariesPaid = round2(
    workers.reduce((sum, w) => sum + (Number(w.totalPaid) || 0), 0)
  );
  const totalExpenses = round2(ledgerExpenses + workersSalariesPaid);

  const netProfit = round2(totalGrossProfit - totalExpenses);
  const revenueExTax = round2(totalSales - totalTax);
  const profitMarginPercent =
    revenueExTax > 0 ? round2((netProfit / revenueExTax) * 100) : 0;

  const totalCustomerDebtsDue = round2(
    customerDebts.reduce((sum, d) => sum + Math.max(0, d.remainingAmount), 0)
  );

  const topProducts = Array.from(productMap.values())
    .sort((a, b) => b.quantitySold - a.quantitySold || b.revenue - a.revenue)
    .slice(0, 10);

  const dailyChartSeries = Array.from(dailyBuckets.entries()).map(([dateStr, vals]) => ({
    dateStr,
    label: dateStr.slice(5),
    sales: vals.sales,
    profit: vals.profit,
  }));

  return {
    dailySales,
    weeklySales,
    monthlySales,
    totalSales,
    totalGrossProfit,
    ledgerExpenses,
    workersSalariesPaid,
    totalExpenses,
    netProfit,
    profitMarginPercent,
    totalCustomerDebtsDue,
    topProducts,
    dailyChartSeries,
  };
}

export interface CustomerDebtLimitStatus {
  currentRemaining: number;
  maxLimit: number;
  isFrozen: boolean;
  projectedRemaining: number;
  willExceed: boolean;
  exceedAmount: number;
}

function normalizePhoneDigits(phone?: string): string {
  return (phone || '').replace(/[^\d]/g, '');
}

function normalizeNameText(name?: string): string {
  return (name || '').trim().toLowerCase();
}

export function doesDebtBelongToCustomer(
  debt: CustomerDebt,
  customerName: string,
  customerPhone?: string
): boolean {
  const targetPhone = normalizePhoneDigits(customerPhone);
  const debtPhone = normalizePhoneDigits(debt.customerPhone);
  if (targetPhone && debtPhone) {
    return targetPhone === debtPhone;
  }
  const targetName = normalizeNameText(customerName);
  const debtName = normalizeNameText(debt.customerName);
  return Boolean(targetName) && targetName === debtName;
}

export function getCustomerDebtLimitStatus(params: {
  customerDebts: CustomerDebt[];
  customerName: string;
  customerPhone?: string;
  maxDebtLimit?: number;
  additionalDebtAmount?: number;
}): CustomerDebtLimitStatus {
  const maxLimit = round2(Math.max(0, Number(params.maxDebtLimit) || 0));
  const additional = round2(Math.max(0, Number(params.additionalDebtAmount) || 0));

  const currentRemaining = round2(
    params.customerDebts
      .filter((d) => doesDebtBelongToCustomer(d, params.customerName, params.customerPhone))
      .reduce((sum, d) => sum + Math.max(0, Number(d.remainingAmount) || 0), 0)
  );

  const projectedRemaining = round2(currentRemaining + additional);

  if (maxLimit <= 0) {
    return {
      currentRemaining,
      maxLimit: 0,
      isFrozen: false,
      projectedRemaining,
      willExceed: false,
      exceedAmount: 0,
    };
  }

  const isFrozen = currentRemaining >= maxLimit;
  const willExceed = isFrozen || (additional > 0 && projectedRemaining > maxLimit);
  const exceedAmount = round2(Math.max(0, projectedRemaining - maxLimit));

  return {
    currentRemaining,
    maxLimit,
    isFrozen,
    projectedRemaining,
    willExceed,
    exceedAmount,
  };
}

export interface DailyClosingCalculation {
  dateStr: string;
  openingBalance: number;
  totalReceipts: number;
  salesReceipts: number;
  debtReceipts: number;
  totalPaymentsOut: number;
  workerPaymentsOut: number;
  wholesalePaymentsOut: number;
  expenses: number;
  expectedBalance: number;
  actualBalance: number;
  difference: number;
}

export function calculateDailyClosingSummary(params: {
  dateStr: string;
  openingBalance: number;
  actualBalance: number;
  sales: Sale[];
  customerDebts: CustomerDebt[];
  workers: Worker[];
  ledgerEntries: LedgerEntry[];
}): DailyClosingCalculation {
  const { dateStr, sales, customerDebts, workers, ledgerEntries } = params;
  const openingBalance = round2(Number(params.openingBalance) || 0);
  const actualBalance = round2(Number(params.actualBalance) || 0);

  const salesReceipts = round2(
    sales
      .filter((s) => s.status !== 'returned' && s.dateStr === dateStr)
      .reduce((sum, s) => sum + Math.max(0, Number(s.paidAmount) || 0), 0)
  );

  let debtReceipts = 0;
  for (const debt of customerDebts) {
    for (const p of debt.payments || []) {
      if (p.dateStr === dateStr) {
        debtReceipts = round2(debtReceipts + Math.max(0, Number(p.amount) || 0));
      }
    }
  }
  const totalReceipts = round2(salesReceipts + debtReceipts);

  let workerPaymentsOut = 0;
  for (const worker of workers) {
    for (const p of worker.payments || []) {
      if (p.dateStr === dateStr) {
        workerPaymentsOut = round2(workerPaymentsOut + Math.max(0, Number(p.amount) || 0));
      }
    }
  }

  let wholesalePaymentsOut = 0;
  for (const entry of ledgerEntries) {
    if (entry.type === 'wholesale') {
      const payments = entry.payments || [];
      if (payments.length > 0) {
        for (const p of payments) {
          if (p.dateStr === dateStr) {
            wholesalePaymentsOut = round2(wholesalePaymentsOut + Math.max(0, Number(p.amount) || 0));
          }
        }
      } else if (entry.dateStr === dateStr && entry.paidAmount > 0) {
        wholesalePaymentsOut = round2(wholesalePaymentsOut + Math.max(0, Number(entry.paidAmount) || 0));
      }
    }
  }
  const totalPaymentsOut = round2(workerPaymentsOut + wholesalePaymentsOut);

  const expenses = round2(
    ledgerEntries
      .filter((e) => e.type === 'expense' && e.dateStr === dateStr)
      .reduce((sum, e) => sum + Math.max(0, Number(e.amount) || 0), 0)
  );

  const expectedBalance = round2(openingBalance + totalReceipts - totalPaymentsOut - expenses);
  const difference = round2(actualBalance - expectedBalance);

  return {
    dateStr,
    openingBalance,
    totalReceipts,
    salesReceipts,
    debtReceipts,
    totalPaymentsOut,
    workerPaymentsOut,
    wholesalePaymentsOut,
    expenses,
    expectedBalance,
    actualBalance,
    difference,
  };
}

export interface SmartFinancialAnalysis {
  profitTrend: 'rising' | 'falling' | 'stable';
  profitTrendHeadline: string;
  profitTrendReason: string;
  profitMarginPercent: number;
  highestExpenseDrain: {
    name: string;
    category: 'ledger_expense' | 'worker_salary' | 'none';
    amount: number;
    sharePercent: number;
  };
  expenseBreakdown: Array<{ name: string; amount: number; sharePercent: number }>;
  followUpDebts: Array<{
    id: string;
    customerName: string;
    customerPhone: string;
    remainingAmount: number;
    purchaseDate: string;
    isFrozen: boolean;
    reason: string;
  }>;
  monthComparison: {
    currentMonthLabel: string;
    previousMonthLabel: string;
    currentMonthSales: number;
    previousMonthSales: number;
    currentMonthProfit: number;
    previousMonthProfit: number;
    profitDelta: number;
    profitChangePercent: number | null;
    summaryText: string;
  };
}

function getSalePeriodProfit(sale: Sale): number {
  const netRevenue = round2(sale.total - (sale.taxAmount || 0));
  const cost = round2(sale.items.reduce((sum, item) => sum + item.costPrice * item.quantity, 0));
  return round2(netRevenue - cost);
}

export function calculateSmartFinancialAnalysis(params: {
  sales: Sale[];
  ledgerEntries: LedgerEntry[];
  workers: Worker[];
  customerDebts: CustomerDebt[];
  maxCustomerDebtLimit?: number;
  referenceDate?: Date;
}): SmartFinancialAnalysis {
  const ref = params.referenceDate ?? new Date();
  const validSales = params.sales.filter((s) => s.status !== 'returned');
  const maxDebtLimit = Number(params.maxCustomerDebtLimit) || 0;

  const analytics = calculateAnalytics(
    params.sales,
    params.ledgerEntries,
    params.workers,
    params.customerDebts,
    ref
  );

  // Month prefixes YYYY-MM
  const curYear = ref.getFullYear();
  const curMonthIdx = ref.getMonth();
  const currentMonthLabel = `${curYear}-${String(curMonthIdx + 1).padStart(2, '0')}`;

  const prevMonthDate = new Date(curYear, curMonthIdx - 1, 1);
  const previousMonthLabel = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;

  let currentMonthSales = 0;
  let previousMonthSales = 0;
  let currentMonthGrossProfit = 0;
  let previousMonthGrossProfit = 0;

  for (const s of validSales) {
    const prof = getSalePeriodProfit(s);
    if (s.dateStr.startsWith(currentMonthLabel)) {
      currentMonthSales = round2(currentMonthSales + s.total);
      currentMonthGrossProfit = round2(currentMonthGrossProfit + prof);
    } else if (s.dateStr.startsWith(previousMonthLabel)) {
      previousMonthSales = round2(previousMonthSales + s.total);
      previousMonthGrossProfit = round2(previousMonthGrossProfit + prof);
    }
  }

  let currentMonthExpenses = 0;
  let previousMonthExpenses = 0;
  for (const e of params.ledgerEntries) {
    if (e.type !== 'expense') continue;
    if (e.dateStr.startsWith(currentMonthLabel)) {
      currentMonthExpenses = round2(currentMonthExpenses + (Number(e.amount) || 0));
    } else if (e.dateStr.startsWith(previousMonthLabel)) {
      previousMonthExpenses = round2(previousMonthExpenses + (Number(e.amount) || 0));
    }
  }
  for (const w of params.workers) {
    for (const p of w.payments || []) {
      if (p.dateStr.startsWith(currentMonthLabel)) {
        currentMonthExpenses = round2(currentMonthExpenses + (Number(p.amount) || 0));
      } else if (p.dateStr.startsWith(previousMonthLabel)) {
        previousMonthExpenses = round2(previousMonthExpenses + (Number(p.amount) || 0));
      }
    }
  }

  const currentMonthProfit = round2(currentMonthGrossProfit - currentMonthExpenses);
  const previousMonthProfit = round2(previousMonthGrossProfit - previousMonthExpenses);
  const profitDelta = round2(currentMonthProfit - previousMonthProfit);
  const profitChangePercent =
    Math.abs(previousMonthProfit) > 0
      ? round2((profitDelta / Math.abs(previousMonthProfit)) * 100)
      : null;

  // Trend analysis: compare month-over-month if previous month has data; otherwise compare recent 3 days vs earlier 4 days or netProfit sign
  let profitTrend: 'rising' | 'falling' | 'stable' = 'stable';
  let profitTrendHeadline = 'الأرباح مستقرة نسبياً';
  let profitTrendReason = 'لا توجد فروقات كبيرة بين الفترات الحالية والسابقة.';

  if (previousMonthSales > 0 || previousMonthExpenses > 0) {
    if (profitDelta > 0.01) {
      profitTrend = 'rising';
      profitTrendHeadline = 'الأرباح في ارتفاع';
      profitTrendReason = `ارتفع صافي ربح هذا الشهر (${currentMonthLabel}) بمقدار ${round2(profitDelta)} مقارنة بالشهر الماضي (${previousMonthLabel}).`;
    } else if (profitDelta < -0.01) {
      profitTrend = 'falling';
      profitTrendHeadline = 'الأرباح في انخفاض';
      profitTrendReason = `انخفض صافي ربح هذا الشهر (${currentMonthLabel}) بمقدار ${round2(Math.abs(profitDelta))} مقارنة بالشهر الماضي (${previousMonthLabel}).`;
    }
  } else {
    const series = analytics.dailyChartSeries;
    const firstHalf = series.slice(0, 4).reduce((s, d) => s + d.profit, 0);
    const secondHalf = series.slice(4).reduce((s, d) => s + d.profit, 0);
    if (secondHalf > firstHalf && analytics.netProfit >= 0) {
      profitTrend = 'rising';
      profitTrendHeadline = 'الأرباح ترتفع في الأيام الأخيرة';
      profitTrendReason = `أرباح المبيعات في الأيام الثلاثة الأخيرة (${round2(secondHalf)}) أعلى من بداية الأسبوع (${round2(firstHalf)}).`;
    } else if (analytics.netProfit < 0 || secondHalf < firstHalf) {
      profitTrend = 'falling';
      profitTrendHeadline = 'الأرباح منخفضة أو تتراجع';
      profitTrendReason =
        analytics.netProfit < 0
          ? 'إجمالي المصروفات والرواتب المدفوعة يتجاوز إجمالي الربح التشغيلي حالياً.'
          : `أرباح الأيام الأخيرة (${round2(secondHalf)}) أقل من الأيام السابقة (${round2(firstHalf)}).`;
    } else if (analytics.netProfit > 0) {
      profitTrend = 'rising';
      profitTrendHeadline = 'الأرباح موجبة ومستقرة';
      profitTrendReason = `صافي الربح الإجمالي موجب ويبلغ ${round2(analytics.netProfit)}.`;
    }
  }

  // Expense drain ranking (ledger expenses + workers salaries paid)
  const drainCandidates: Array<{
    name: string;
    category: 'ledger_expense' | 'worker_salary';
    amount: number;
  }> = [];

  for (const e of params.ledgerEntries) {
    if (e.type === 'expense' && e.amount > 0) {
      drainCandidates.push({
        name: e.entityName,
        category: 'ledger_expense',
        amount: round2(e.amount),
      });
    }
  }
  if (analytics.workersSalariesPaid > 0) {
    drainCandidates.push({
      name: 'رواتب العمال المصروفة',
      category: 'worker_salary',
      amount: analytics.workersSalariesPaid,
    });
  }

  drainCandidates.sort((a, b) => b.amount - a.amount);
  const totalDrain = round2(drainCandidates.reduce((s, c) => s + c.amount, 0));

  const topDrain = drainCandidates[0];
  const highestExpenseDrain = topDrain
    ? {
        name: topDrain.name,
        category: topDrain.category,
        amount: topDrain.amount,
        sharePercent: totalDrain > 0 ? round2((topDrain.amount / totalDrain) * 100) : 0,
      }
    : {
        name: 'لا توجد مصروفات مسجلة',
        category: 'none' as const,
        amount: 0,
        sharePercent: 0,
      };

  const expenseBreakdown = drainCandidates.map((c) => ({
    name: c.name,
    amount: c.amount,
    sharePercent: totalDrain > 0 ? round2((c.amount / totalDrain) * 100) : 0,
  }));

  // Debts needing follow-up
  const todayStr = formatNowDateTime(ref).dateStr;
  const followUpDebts = params.customerDebts
    .filter((d) => d.remainingAmount > 0)
    .map((d) => {
      const limitStatus = getCustomerDebtLimitStatus({
        customerDebts: params.customerDebts,
        customerName: d.customerName,
        customerPhone: d.customerPhone,
        maxDebtLimit,
      });
      const reasons: string[] = [];
      if (limitStatus.isFrozen) {
        reasons.push(`حساب مجمد (وصل للحد الأقصى ${maxDebtLimit})`);
      }
      if (d.paidAmount === 0) {
        reasons.push('لم يسدد أي دفعة حتى الآن');
      }
      if (d.purchaseDate < todayStr) {
        reasons.push(`مؤجل منذ ${d.purchaseDate}`);
      }
      if (reasons.length === 0) {
        reasons.push('متابعة سداد المبلغ المتبقي');
      }
      return {
        id: d.id,
        customerName: d.customerName,
        customerPhone: d.customerPhone,
        remainingAmount: round2(d.remainingAmount),
        purchaseDate: d.purchaseDate,
        isFrozen: limitStatus.isFrozen,
        reason: reasons.join(' · '),
      };
    })
    .sort((a, b) => Number(b.isFrozen) - Number(a.isFrozen) || b.remainingAmount - a.remainingAmount);

  const monthSummaryText =
    previousMonthSales === 0 && previousMonthExpenses === 0
      ? `صافي ربح هذا الشهر (${currentMonthLabel}) يبلغ ${currentMonthProfit}، ولا توجد بيانات مسجلة للشهر الماضي (${previousMonthLabel}) للمقارنة.`
      : profitDelta >= 0
        ? `صافي ربح هذا الشهر (${currentMonthProfit}) أعلى من الشهر الماضي (${previousMonthProfit}) بمقدار ${profitDelta}.`
        : `صافي ربح هذا الشهر (${currentMonthProfit}) أقل من الشهر الماضي (${previousMonthProfit}) بمقدار ${Math.abs(profitDelta)}.`;

  return {
    profitTrend,
    profitTrendHeadline,
    profitTrendReason,
    profitMarginPercent: analytics.profitMarginPercent,
    highestExpenseDrain,
    expenseBreakdown,
    followUpDebts,
    monthComparison: {
      currentMonthLabel,
      previousMonthLabel,
      currentMonthSales,
      previousMonthSales,
      currentMonthProfit,
      previousMonthProfit,
      profitDelta,
      profitChangePercent,
      summaryText: monthSummaryText,
    },
  };
}

export interface CurrencyAmountBucket {
  currency: string;
  totalAmount: number;
  count: number;
}

export interface CurrencyPairSummary {
  fromCurrency: string;
  toCurrency: string;
  count: number;
  totalFrom: number;
  totalTo: number;
  avgRate: number;
}

export interface CurrencyExchangeSummary {
  totalConversions: number;
  spentByCurrency: CurrencyAmountBucket[];
  receivedByCurrency: CurrencyAmountBucket[];
  pairSummaries: CurrencyPairSummary[];
  latestConversion: CurrencyConversion | null;
}

export function calculateCurrencyExchangeSummary(
  conversions: CurrencyConversion[]
): CurrencyExchangeSummary {
  const spentMap = new Map<string, { totalAmount: number; count: number }>();
  const receivedMap = new Map<string, { totalAmount: number; count: number }>();
  const pairMap = new Map<string, CurrencyPairSummary>();

  for (const conv of conversions) {
    const fromAmt = Number(conv.fromAmount) || 0;
    const toAmt = Number(conv.toAmount) || 0;
    const fromCur = (conv.fromCurrency || '').trim() || '-';
    const toCur = (conv.toCurrency || '').trim() || '-';

    const sPrev = spentMap.get(fromCur) || { totalAmount: 0, count: 0 };
    spentMap.set(fromCur, {
      totalAmount: round2(sPrev.totalAmount + fromAmt),
      count: sPrev.count + 1,
    });

    const rPrev = receivedMap.get(toCur) || { totalAmount: 0, count: 0 };
    receivedMap.set(toCur, {
      totalAmount: round2(rPrev.totalAmount + toAmt),
      count: rPrev.count + 1,
    });

    const pairKey = `${fromCur}__${toCur}`;
    const pPrev = pairMap.get(pairKey) || {
      fromCurrency: fromCur,
      toCurrency: toCur,
      count: 0,
      totalFrom: 0,
      totalTo: 0,
      avgRate: 0,
    };
    const nextFrom = round2(pPrev.totalFrom + fromAmt);
    const nextTo = round2(pPrev.totalTo + toAmt);
    pairMap.set(pairKey, {
      fromCurrency: fromCur,
      toCurrency: toCur,
      count: pPrev.count + 1,
      totalFrom: nextFrom,
      totalTo: nextTo,
      avgRate: nextFrom > 0 ? Math.round((nextTo / nextFrom) * 10000) / 10000 : 0,
    });
  }

  const spentByCurrency = Array.from(spentMap.entries())
    .map(([currency, v]) => ({ currency, totalAmount: v.totalAmount, count: v.count }))
    .sort((a, b) => b.totalAmount - a.totalAmount);

  const receivedByCurrency = Array.from(receivedMap.entries())
    .map(([currency, v]) => ({ currency, totalAmount: v.totalAmount, count: v.count }))
    .sort((a, b) => b.totalAmount - a.totalAmount);

  const pairSummaries = Array.from(pairMap.values()).sort((a, b) => b.count - a.count);

  return {
    totalConversions: conversions.length,
    spentByCurrency,
    receivedByCurrency,
    pairSummaries,
    latestConversion: conversions.length > 0 ? conversions[0] : null,
  };
}

export interface StockViolation {
  productId: string;
  name: string;
  requested: number;
  available: number;
}

export interface CartStockValidation {
  isValid: boolean;
  violations: StockViolation[];
  message: string | null;
}

export function validateCartStock(
  items: Array<{ productId: string; name: string; quantity: number }>,
  products: Array<{ id: string; name: string; stock: number }>
): CartStockValidation {
  const requestedByProduct = new Map<string, { name: string; requested: number }>();

  for (const item of items) {
    const qty = Number(item.quantity) || 0;
    if (qty <= 0) continue;
    const prev = requestedByProduct.get(item.productId);
    requestedByProduct.set(item.productId, {
      name: item.name,
      requested: (prev?.requested || 0) + qty,
    });
  }

  const violations: StockViolation[] = [];
  for (const [productId, req] of requestedByProduct.entries()) {
    const prod = products.find((p) => p.id === productId);
    if (!prod) {
      violations.push({
        productId,
        name: req.name,
        requested: req.requested,
        available: 0,
      });
      continue;
    }
    const available = Math.max(0, Number(prod.stock) || 0);
    if (req.requested > available) {
      violations.push({
        productId,
        name: prod.name || req.name,
        requested: req.requested,
        available,
      });
    }
  }

  if (violations.length === 0) {
    return { isValid: true, violations: [], message: null };
  }

  const details = violations
    .map((v) =>
      v.available <= 0
        ? `"${v.name}" نفد من المخزون (المتوفر: 0)`
        : `"${v.name}" المطلوب ${v.requested} والمتوفر في المخزون ${v.available}`
    )
    .join(' · ');

  return {
    isValid: false,
    violations,
    message: `لا يمكن إتمام البيع لأن الكمية المطلوبة تتجاوز المخزون: ${details}.`,
  };
}

