import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDebtReminderMessage,
  buildSmsHref,
  buildWhatsAppHref,
  buildZatcaTlvBase64,
  calculateAnalytics,
  calculateCartTotals,
  calculateCashChange,
  calculateCurrencyExchangeSummary,
  calculateDailyClosingSummary,
  calculateDebtSettlement,
  calculateLedgerSummary,
  calculatePartialPayment,
  calculateSmartFinancialAnalysis,
  calculateWorkerRemaining,
  formatPhoneForSms,
  formatPhoneForWhatsApp,
  getCustomerDebtLimitStatus,
  safeEmailDocId,
  validateCartStock,
} from './calculations';
import type { CurrencyConversion, CustomerDebt, LedgerEntry, Sale, Worker } from '../types/erp';

test('calculateCartTotals handles discount and VAT accurately', () => {
  const res = calculateCartTotals(
    [
      {
        productId: 'p1',
        name: 'قهوة عربية',
        barcode: '111',
        costPrice: 30,
        sellPrice: 50,
        quantity: 2,
        lineTotal: 100,
      },
      {
        productId: 'p2',
        name: 'هيل',
        barcode: '222',
        costPrice: 40,
        sellPrice: 60,
        quantity: 1,
        lineTotal: 60,
      },
    ],
    10,
    15
  );

  assert.equal(res.subtotal, 160);
  assert.equal(res.discount, 10);
  assert.equal(res.taxableAmount, 150);
  assert.equal(res.taxAmount, 22.5);
  assert.equal(res.total, 172.5);
  assert.equal(res.totalCost, 100);
  assert.equal(res.grossProfit, 50);
});

test('calculateCashChange detects insufficient cash and computes exact change', () => {
  assert.deepEqual(calculateCashChange(150, 100), { change: 0, isSufficient: false });
  assert.deepEqual(calculateCashChange(150, 200), { change: 50, isSufficient: true });
});

test('calculatePartialPayment splits paid and remaining correctly', () => {
  assert.deepEqual(calculatePartialPayment(500, 200), {
    paidAmount: 200,
    remainingAmount: 300,
    isValid: true,
  });
  assert.equal(calculatePartialPayment(500, 500).isValid, false);
  assert.equal(calculatePartialPayment(500, 0).isValid, false);
});

test('calculateDebtSettlement updates 500 SAR debt minus 200 SAR to 300 SAR', () => {
  const step1 = calculateDebtSettlement(500, 0, 200);
  assert.deepEqual(step1, {
    newPaidAmount: 200,
    newRemainingAmount: 300,
    isValid: true,
  });

  const step2 = calculateDebtSettlement(500, 200, 300);
  assert.deepEqual(step2, {
    newPaidAmount: 500,
    newRemainingAmount: 0,
    isValid: true,
  });

  const invalid = calculateDebtSettlement(500, 200, 400);
  assert.equal(invalid.isValid, false);
});

test('calculateWorkerRemaining computes remaining salary cleanly', () => {
  assert.equal(calculateWorkerRemaining(4500, 1500), 3000);
  assert.equal(calculateWorkerRemaining(4500, 5000), 0);
});

test('calculateLedgerSummary aggregates wholesale and expenses totals', () => {
  const entries: LedgerEntry[] = [
    {
      id: 'l1',
      entityName: 'شركة التوريد',
      amount: 1000,
      paidAmount: 400,
      remainingAmount: 600,
      personName: 'سالم',
      phone: '0500000001',
      type: 'wholesale',
      dateStr: '2026-12-12',
      timeStr: '10:00:00',
      createdBy: 'u1',
    },
    {
      id: 'l2',
      entityName: 'فاتورة كهرباء',
      amount: 350,
      paidAmount: 350,
      remainingAmount: 0,
      personName: 'الإدارة',
      phone: '0500000002',
      type: 'expense',
      dateStr: '2026-12-12',
      timeStr: '11:00:00',
      createdBy: 'u1',
    },
  ];
  const summary = calculateLedgerSummary(entries);
  assert.equal(summary.wholesaleTotal, 1000);
  assert.equal(summary.wholesaleRemaining, 600);
  assert.equal(summary.expenseTotal, 350);
  assert.equal(summary.totalRemaining, 600);
});

test('buildDebtReminderMessage includes exact Arabic template and remaining amount', () => {
  const msg = buildDebtReminderMessage(300);
  assert.ok(msg.includes('السلام عليكم ورحمة الله وبركاته'));
  assert.ok(msg.includes('(300.00 ر.س)'));
  assert.ok(msg.includes('بارك الله فيك، وجزاك الله خيرًا، وأعانك على قضاء ما عليك.'));
});

test('formatPhoneForWhatsApp normalizes Saudi local numbers', () => {
  assert.equal(formatPhoneForWhatsApp('0551234567'), '966551234567');
  assert.equal(formatPhoneForWhatsApp('+966551234567'), '966551234567');
});

test('formatPhoneForSms and messaging href helpers generate SMS and regular WhatsApp links', () => {
  assert.equal(formatPhoneForSms('055 987-6543'), '0559876543');
  assert.equal(formatPhoneForSms('+966 55 987 6543'), '+966559876543');

  const sms = buildSmsHref('055 987-6543', 'تذكير بالدين');
  assert.ok(sms.startsWith('sms:0559876543?body='));
  assert.ok(sms.includes(encodeURIComponent('تذكير بالدين')));

  const wa = buildWhatsAppHref('0559876543', 'تذكير بالدين');
  assert.equal(
    wa,
    `https://api.whatsapp.com/send?phone=966559876543&text=${encodeURIComponent('تذكير بالدين')}`
  );
  const waEmpty = buildWhatsAppHref('', 'تذكير');
  assert.equal(waEmpty, `https://api.whatsapp.com/send?text=${encodeURIComponent('تذكير')}`);
});

test('buildZatcaTlvBase64 encodes TLV tags 1-5 to valid base64', () => {
  const b64 = buildZatcaTlvBase64({
    sellerName: 'شركة الأفق',
    vatNumber: '310123456700003',
    timestamp: '2026-12-12T12:00:00Z',
    totalWithVat: 115,
    vatAmount: 15,
  });
  const decoded = Buffer.from(b64, 'base64');
  assert.equal(decoded[0], 1);
  assert.ok(b64.length > 20);
});

test('calculateAnalytics computes sales, expenses, profit, and debts', () => {
  const ref = new Date('2026-12-12T12:00:00Z');
  const sales: Sale[] = [
    {
      id: 's1',
      invoiceNumber: 'INV-1',
      customerName: 'أحمد',
      items: [
        {
          productId: 'p1',
          name: 'تمر سكري',
          barcode: '101',
          costPrice: 40,
          sellPrice: 100,
          quantity: 2,
          lineTotal: 200,
        },
      ],
      subtotal: 200,
      discount: 0,
      taxAmount: 0,
      total: 200,
      paidAmount: 200,
      remainingAmount: 0,
      paymentMethod: 'cash',
      status: 'active',
      dateStr: '2026-12-12',
      timeStr: '12:00:00',
      createdBy: 'u1',
      createdByName: 'المدير',
    },
  ];
  const ledger: LedgerEntry[] = [
    {
      id: 'l1',
      entityName: 'إيجار',
      amount: 50,
      paidAmount: 50,
      remainingAmount: 0,
      personName: 'المالك',
      phone: '050',
      type: 'expense',
      dateStr: '2026-12-12',
      timeStr: '09:00:00',
      createdBy: 'u1',
    },
  ];
  const workers: Worker[] = [
    {
      id: 'w1',
      name: 'خالد',
      phone: '051',
      baseSalary: 1000,
      totalPaid: 20,
      dateStr: '2026-12-01',
      timeStr: '09:00:00',
      createdBy: 'u1',
    },
  ];
  const debts: CustomerDebt[] = [
    {
      id: 'd1',
      saleId: 's2',
      customerName: 'سعيد',
      customerPhone: '055',
      items: [],
      totalAmount: 300,
      paidAmount: 100,
      remainingAmount: 200,
      purchaseDate: '2026-12-12',
      purchaseTime: '10:00:00',
      createdBy: 'u1',
    },
  ];

  const stats = calculateAnalytics(sales, ledger, workers, debts, ref);
  assert.equal(stats.dailySales, 200);
  assert.equal(stats.totalGrossProfit, 120);
  assert.equal(stats.ledgerExpenses, 50);
  assert.equal(stats.workersSalariesPaid, 20);
  assert.equal(stats.totalExpenses, 70);
  assert.equal(stats.netProfit, 50);
  assert.equal(stats.totalCustomerDebtsDue, 200);
  assert.equal(stats.topProducts[0].productId, 'p1');

  const afterSalaryPayment = calculateAnalytics(
    sales,
    ledger,
    [{ ...workers[0], totalPaid: 100 }],
    debts,
    ref
  );
  assert.equal(afterSalaryPayment.workersSalariesPaid, 100);
  assert.equal(afterSalaryPayment.totalExpenses, 150);
  assert.equal(afterSalaryPayment.netProfit, -30);
});

test('getCustomerDebtLimitStatus freezes account at/above limit and rejects exceeding sales', () => {
  const debts: CustomerDebt[] = [
    {
      id: 'd-khalid',
      saleId: 's-1',
      customerName: 'خالد العتيبي',
      customerPhone: '0559876543',
      items: [],
      totalAmount: 490,
      paidAmount: 0,
      remainingAmount: 490,
      purchaseDate: '2026-12-13',
      purchaseTime: '10:00:00',
      createdBy: 'owner',
    },
  ];

  const frozen = getCustomerDebtLimitStatus({
    customerDebts: debts,
    customerName: 'خالد العتيبي',
    customerPhone: '0559876543',
    maxDebtLimit: 400,
    additionalDebtAmount: 50,
  });
  assert.equal(frozen.isFrozen, true);
  assert.equal(frozen.willExceed, true);

  const wouldExceed = getCustomerDebtLimitStatus({
    customerDebts: debts,
    customerName: 'خالد العتيبي',
    customerPhone: '0559876543',
    maxDebtLimit: 500,
    additionalDebtAmount: 50,
  });
  assert.equal(wouldExceed.isFrozen, false);
  assert.equal(wouldExceed.willExceed, true);
  assert.equal(wouldExceed.projectedRemaining, 540);

  const allowed = getCustomerDebtLimitStatus({
    customerDebts: debts,
    customerName: 'خالد العتيبي',
    customerPhone: '0559876543',
    maxDebtLimit: 1000,
    additionalDebtAmount: 200,
  });
  assert.equal(allowed.isFrozen, false);
  assert.equal(allowed.willExceed, false);
});

test('calculateDailyClosingSummary computes receipts, payments, expenses, expected, and difference', () => {
  const dateStr = '2026-12-13';
  const sales: Sale[] = [
    {
      id: 's1',
      invoiceNumber: 'INV-1',
      customerName: 'فهد',
      items: [],
      subtotal: 150,
      discount: 0,
      total: 150,
      paidAmount: 150,
      remainingAmount: 0,
      paymentMethod: 'cash',
      status: 'active',
      dateStr,
      timeStr: '09:00:00',
      createdBy: 'owner',
      createdByName: 'owner',
    },
    {
      id: 's2',
      invoiceNumber: 'INV-2',
      customerName: 'خالد',
      items: [],
      subtotal: 400,
      discount: 0,
      total: 400,
      paidAmount: 0,
      remainingAmount: 400,
      paymentMethod: 'debt',
      status: 'active',
      dateStr,
      timeStr: '10:00:00',
      createdBy: 'owner',
      createdByName: 'owner',
    },
  ];
  const debts: CustomerDebt[] = [
    {
      id: 'd1',
      saleId: 's-old',
      customerName: 'سعد',
      customerPhone: '050',
      items: [],
      totalAmount: 300,
      paidAmount: 100,
      remainingAmount: 200,
      purchaseDate: '2026-12-10',
      purchaseTime: '10:00:00',
      createdBy: 'owner',
      payments: [
        {
          id: 'dp1',
          amount: 100,
          method: 'cash',
          dateStr,
          timeStr: '11:00:00',
          actorUid: 'owner',
          actorName: 'owner',
        },
      ],
    },
  ];
  const workers: Worker[] = [
    {
      id: 'w1',
      name: 'عمر',
      phone: '051',
      baseSalary: 3000,
      totalPaid: 200,
      dateStr,
      timeStr: '08:00:00',
      createdBy: 'owner',
      payments: [
        {
          id: 'wp1',
          amount: 200,
          dateStr,
          timeStr: '12:00:00',
          actorUid: 'owner',
          actorName: 'owner',
        },
      ],
    },
  ];
  const ledger: LedgerEntry[] = [
    {
      id: 'l1',
      entityName: 'توريد',
      amount: 1000,
      paidAmount: 300,
      remainingAmount: 700,
      personName: 'ماجد',
      phone: '052',
      type: 'wholesale',
      dateStr,
      timeStr: '08:00:00',
      createdBy: 'owner',
      payments: [
        {
          id: 'lp1',
          amount: 300,
          dateStr,
          timeStr: '09:00:00',
          actorUid: 'owner',
          actorName: 'owner',
        },
      ],
    },
    {
      id: 'l2',
      entityName: 'كهرباء',
      amount: 120,
      paidAmount: 120,
      remainingAmount: 0,
      personName: 'الإدارة',
      phone: '053',
      type: 'expense',
      dateStr,
      timeStr: '10:00:00',
      createdBy: 'owner',
    },
  ];

  const closing = calculateDailyClosingSummary({
    dateStr,
    openingBalance: 1000,
    actualBalance: 600,
    sales,
    customerDebts: debts,
    workers,
    ledgerEntries: ledger,
  });

  assert.equal(closing.totalReceipts, 250);
  assert.equal(closing.totalPaymentsOut, 500);
  assert.equal(closing.expenses, 120);
  assert.equal(closing.expectedBalance, 630);
  assert.equal(closing.difference, -30);
});

test('calculateSmartFinancialAnalysis compares months, profit trend, highest expense, and debts', () => {
  const ref = new Date('2026-12-13T12:00:00Z');
  const sales: Sale[] = [
    {
      id: 's-prev',
      invoiceNumber: 'INV-P1',
      customerName: 'عميل قديم',
      items: [
        {
          productId: 'p1',
          name: 'قهوة',
          barcode: '1',
          costPrice: 50,
          sellPrice: 100,
          quantity: 2,
          lineTotal: 200,
        },
      ],
      subtotal: 200,
      discount: 0,
      total: 200,
      paidAmount: 200,
      remainingAmount: 0,
      paymentMethod: 'cash',
      status: 'active',
      dateStr: '2026-11-15',
      timeStr: '10:00:00',
      createdBy: 'owner',
      createdByName: 'owner',
    },
    {
      id: 's-cur',
      invoiceNumber: 'INV-C1',
      customerName: 'عميل جديد',
      items: [
        {
          productId: 'p1',
          name: 'قهوة',
          barcode: '1',
          costPrice: 50,
          sellPrice: 100,
          quantity: 6,
          lineTotal: 600,
        },
      ],
      subtotal: 600,
      discount: 0,
      total: 600,
      paidAmount: 600,
      remainingAmount: 0,
      paymentMethod: 'cash',
      status: 'active',
      dateStr: '2026-12-13',
      timeStr: '10:00:00',
      createdBy: 'owner',
      createdByName: 'owner',
    },
  ];
  const ledger: LedgerEntry[] = [
    {
      id: 'l-exp',
      entityName: 'كهرباء وإيجار',
      amount: 100,
      paidAmount: 100,
      remainingAmount: 0,
      personName: 'الإدارة',
      phone: '050',
      type: 'expense',
      dateStr: '2026-12-13',
      timeStr: '09:00:00',
      createdBy: 'owner',
    },
  ];
  const workers: Worker[] = [
    {
      id: 'w1',
      name: 'عمر',
      phone: '051',
      baseSalary: 1000,
      totalPaid: 50,
      dateStr: '2026-12-13',
      timeStr: '09:00:00',
      createdBy: 'owner',
      payments: [
        {
          id: 'wp1',
          amount: 50,
          dateStr: '2026-12-13',
          timeStr: '12:00:00',
          actorUid: 'owner',
          actorName: 'owner',
        },
      ],
    },
  ];
  const debts: CustomerDebt[] = [
    {
      id: 'd1',
      saleId: 's-d',
      customerName: 'خالد',
      customerPhone: '055',
      items: [],
      totalAmount: 500,
      paidAmount: 0,
      remainingAmount: 500,
      purchaseDate: '2026-12-01',
      purchaseTime: '10:00:00',
      createdBy: 'owner',
    },
  ];

  const smart = calculateSmartFinancialAnalysis({
    sales,
    ledgerEntries: ledger,
    workers,
    customerDebts: debts,
    maxCustomerDebtLimit: 400,
    referenceDate: ref,
  });

  assert.equal(smart.profitTrend, 'rising');
  assert.equal(smart.highestExpenseDrain.name, 'كهرباء وإيجار');
  assert.equal(smart.highestExpenseDrain.amount, 100);
  assert.equal(smart.monthComparison.previousMonthProfit, 100);
  assert.equal(smart.monthComparison.currentMonthProfit, 150);
  assert.equal(smart.monthComparison.profitDelta, 50);
  assert.equal(smart.followUpDebts.length, 1);
  assert.equal(smart.followUpDebts[0].isFrozen, true);
});

test('calculateCurrencyExchangeSummary aggregates spent, converted, and pair rates', () => {
  const conversions: CurrencyConversion[] = [
    {
      id: 'c1',
      fromAmount: 100,
      fromCurrency: 'دولار أمريكي',
      toAmount: 375,
      toCurrency: 'ريال سعودي',
      dateStr: '2026-12-13',
      timeStr: '10:00:00',
      createdBy: 'owner',
    },
    {
      id: 'c2',
      fromAmount: 200,
      fromCurrency: 'دولار أمريكي',
      toAmount: 750,
      toCurrency: 'ريال سعودي',
      dateStr: '2026-12-13',
      timeStr: '12:00:00',
      createdBy: 'owner',
    },
  ];
  const sum = calculateCurrencyExchangeSummary(conversions);
  assert.equal(sum.totalConversions, 2);
  assert.equal(sum.spentByCurrency[0].currency, 'دولار أمريكي');
  assert.equal(sum.spentByCurrency[0].totalAmount, 300);
  assert.equal(sum.receivedByCurrency[0].currency, 'ريال سعودي');
  assert.equal(sum.receivedByCurrency[0].totalAmount, 1125);
  assert.equal(sum.pairSummaries[0].avgRate, 3.75);
});

test('safeEmailDocId normalizes emails safely', () => {
  assert.equal(safeEmailDocId('User.Name@Gmail.com'), 'user_name_gmail_com');
});

test('validateCartStock blocks quantities exceeding stock and includes available stock count', () => {
  const catalog = [
    { id: 'p1', name: 'قهوة عربية', stock: 5 },
    { id: 'p2', name: 'زعفران', stock: 0 },
  ];

  const valid = validateCartStock(
    [{ productId: 'p1', name: 'قهوة عربية', quantity: 5 }],
    catalog
  );
  assert.equal(valid.isValid, true);
  assert.equal(valid.violations.length, 0);
  assert.equal(valid.message, null);

  const overStock = validateCartStock(
    [{ productId: 'p1', name: 'قهوة عربية', quantity: 7 }],
    catalog
  );
  assert.equal(overStock.isValid, false);
  assert.equal(overStock.violations[0].available, 5);
  assert.equal(overStock.violations[0].requested, 7);
  assert.ok(overStock.message?.includes('5'));
  assert.ok(overStock.message?.includes('7'));

  const outOfStock = validateCartStock(
    [{ productId: 'p2', name: 'زعفران', quantity: 1 }],
    catalog
  );
  assert.equal(outOfStock.isValid, false);
  assert.equal(outOfStock.violations[0].available, 0);
  assert.ok(outOfStock.message?.includes('0'));
});

