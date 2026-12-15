import type { CompanyDatabase } from '../data/seedData';
import {
  calculateAnalytics,
  calculateSmartFinancialAnalysis,
  calculateWorkerRemaining,
  formatCurrency,
  formatNowDateTime,
  getCustomerDebtLimitStatus,
} from './calculations';

export interface AssistantResultBlock {
  heading: string;
  items: string[];
}

export interface AssistantReply {
  summary: string;
  blocks: AssistantResultBlock[];
}

function normalizeArabicText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '');
}

function containsAny(haystack: string, needles: string[]): boolean {
  return needles.some((n) => haystack.includes(normalizeArabicText(n)));
}

export function searchErpAssistant(
  rawQuery: string,
  db: CompanyDatabase,
  referenceDate = new Date()
): AssistantReply {
  const query = rawQuery.trim();
  const norm = normalizeArabicText(query);
  const currency = db.settings.currency || 'ر.س';
  const maxDebtLimit = Number(db.settings.maxCustomerDebtLimit) || 0;
  const todayStr = formatNowDateTime(referenceDate).dateStr;

  if (!norm) {
    return {
      summary: 'اكتب ما تريد البحث عنه من بيانات البرنامج وسأبحث لك في أدق التفاصيل.',
      blocks: [],
    };
  }

  const blocks: AssistantResultBlock[] = [];

  const asksDebts = containsAny(norm, ['دين', 'ديون', 'الزبائن', 'مدين', 'متجمد', 'مجمد', 'متاخر']);
  const asksLowStock = containsAny(norm, ['ناقص', 'ناقصة', 'نقص', 'منخفض', 'نفاد', 'مخزون', 'توفير', 'منتج', 'اصناف', 'سلع']);
  const asksWorkers = containsAny(norm, ['عامل', 'عمال', 'راتب', 'رواتب', 'سلفه']);
  const asksLedger = containsAny(norm, ['جمله', 'خرج', 'مصروف', 'مصروفات', 'مورد', 'دفتر', 'فاتوره كهرباء']);
  const asksSales = containsAny(norm, ['بيع', 'مبيعات', 'فاتوره', 'فواتير', 'كاش', 'تحويل', 'ارباح', 'ربح']);
  const asksTasks = containsAny(norm, ['مهمه', 'مهام', 'تذكير', 'تذكيرات', 'متاخره', 'منجزه']);
  const asksCurrency = containsAny(norm, ['عمله', 'عملات', 'صرف', 'دولار', 'يورو', 'تحويل العملات']);
  const asksClosing = containsAny(norm, ['اغلاق', 'يوميه', 'جرد', 'صندوق']);

  // Tokenize free-text search terms (ignoring short stop words)
  const stopWords = new Set(
    [
      'عن',
      'في',
      'من',
      'الى',
      'على',
      'لي',
      'ابحث',
      'بحث',
      'ارسل',
      'كم',
      'ما',
      'هي',
      'هو',
      'كل',
      'الكل',
      'تفاصيل',
      'ادق',
      'برنامج',
      'البرنامج',
      'شوف',
      'عطني',
    ].map(normalizeArabicText)
  );
  const queryTerms = norm
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stopWords.has(t));

  const matchesText = (fields: Array<string | undefined | null>): boolean => {
    if (queryTerms.length === 0) return false;
    const joined = normalizeArabicText(fields.filter(Boolean).join(' '));
    return queryTerms.some((term) => joined.includes(term));
  };

  // 1. Customer Debts search (full fine-grained details)
  const matchingDebts = db.customerDebts.filter((d) => {
    if (asksDebts) return true;
    return matchesText([
      d.customerName,
      d.customerPhone,
      d.saleId,
      d.purchaseDate,
      ...d.items.map((i) => i.name),
    ]);
  });

  if (matchingDebts.length > 0) {
    const totalDueAll = matchingDebts.reduce((s, d) => s + Math.max(0, d.remainingAmount), 0);
    const items = matchingDebts.map((d) => {
      const status = getCustomerDebtLimitStatus({
        customerDebts: db.customerDebts,
        customerName: d.customerName,
        customerPhone: d.customerPhone,
        maxDebtLimit,
      });
      const goods =
        d.items.length > 0
          ? d.items.map((i) => `${i.name} × ${i.quantity} (${formatCurrency(i.lineTotal, currency)})`).join('، ')
          : 'غير محددة';
      const payCount = d.payments?.length || 0;
      const lastPay = payCount > 0 ? d.payments![0] : null;
      const lastPayText = lastPay
        ? `آخر سداد: ${formatCurrency(lastPay.amount, currency)} بتاريخ ${lastPay.dateStr}`
        : 'لا توجد دفعات سداد مسجلة بعد';
      const freezeFlag = status.isFrozen
        ? `حساب مجمد (تجاوز الحد الأقصى ${formatCurrency(maxDebtLimit, currency)})`
        : d.remainingAmount <= 0
          ? 'مسدد بالكامل'
          : 'نشط';

      return [
        `الزبون: ${d.customerName} (جوال: ${d.customerPhone || 'غير مسجل'})`,
        `الحالة: ${freezeFlag}`,
        `الإجمالي: ${formatCurrency(d.totalAmount, currency)} | المدفوع: ${formatCurrency(d.paidAmount, currency)} | المتبقي: ${formatCurrency(d.remainingAmount, currency)}`,
        `تاريخ الشراء: ${d.purchaseDate} الساعة ${d.purchaseTime} | ${lastPayText}`,
        `المشتريات: ${goods}`,
      ].join(' — ');
    });
    blocks.push({
      heading: `ديون الزبائن (${matchingDebts.length} سجل · إجمالي المتبقي ${formatCurrency(totalDueAll, currency)})`,
      items,
    });
  }

  // 2. Products & Low/Missing Stock search
  const matchingProducts = db.products.filter((p) => {
    if (asksLowStock) {
      if (containsAny(norm, ['ناقص', 'ناقصة', 'نقص', 'منخفض', 'نفاد', 'توفير'])) {
        return p.stock <= p.minStock;
      }
      return true;
    }
    return matchesText([p.name, p.barcode, p.notes]);
  });

  if (matchingProducts.length > 0) {
    const items = matchingProducts.map((p) => {
      const stockState =
        p.stock <= 0
          ? 'نافد تماماً (0) — يجب التوفير فوراً'
          : p.stock <= p.minStock
            ? `منخفض (${p.stock} من الحد الأدنى ${p.minStock}) — يحتاج توفير`
            : `متوفر (${p.stock} قطعة)`;
      return `الصنف: ${p.name} | باركود: ${p.barcode || '-'} | الكمية: ${stockState} | الشراء: ${formatCurrency(p.costPrice, currency)} | البيع: ${formatCurrency(p.sellPrice, currency)}${p.notes ? ` | ملاحظة: ${p.notes}` : ''}`;
    });
    blocks.push({
      heading: `الأصناف والمخزون (${matchingProducts.length} صنف)`,
      items,
    });
  }

  // 3. Workers & Salaries search
  const matchingWorkers = db.workers.filter((w) => {
    if (asksWorkers) return true;
    return matchesText([w.name, w.phone, ...(w.payments || []).map((p) => p.note)]);
  });

  if (matchingWorkers.length > 0) {
    const items = matchingWorkers.map((w) => {
      const rem = calculateWorkerRemaining(w.baseSalary, w.totalPaid);
      const lastP = w.payments && w.payments.length > 0 ? w.payments[0] : null;
      const lastInfo = lastP
        ? `آخر دفعة: ${formatCurrency(lastP.amount, currency)} (${lastP.dateStr}${lastP.note ? ` - ${lastP.note}` : ''})`
        : 'لا توجد دفعات مصروفة';
      return `العامل: ${w.name} (جوال: ${w.phone || '-'}) | الراتب الأساسي: ${formatCurrency(w.baseSalary, currency)} | المدفوع: ${formatCurrency(w.totalPaid, currency)} | المتبقي: ${formatCurrency(rem, currency)} | ${lastInfo}`;
    });
    blocks.push({
      heading: `رواتب العمال (${matchingWorkers.length})`,
      items,
    });
  }

  // 4. Ledger (Wholesale & Expenses) search
  const matchingLedger = db.ledgerEntries.filter((l) => {
    if (asksLedger) return true;
    return matchesText([l.entityName, l.personName, l.phone, l.dateStr]);
  });

  if (matchingLedger.length > 0) {
    const items = matchingLedger.map((l) => {
      const kind = l.type === 'wholesale' ? 'جملة' : 'خرج / مصروف';
      return `${kind}: ${l.entityName} | المسؤول: ${l.personName || '-'} (${l.phone || '-'}) | الإجمالي: ${formatCurrency(l.amount, currency)} | المسدد: ${formatCurrency(l.paidAmount, currency)} | المتبقي: ${formatCurrency(l.remainingAmount, currency)} | التاريخ: ${l.dateStr} ${l.timeStr}`;
    });
    blocks.push({
      heading: `دفتر الجملة والخرج (${matchingLedger.length})`,
      items,
    });
  }

  // 5. Sales search
  const matchingSales = db.sales.filter((s) => {
    if (asksSales) return true;
    return matchesText([
      s.invoiceNumber,
      s.customerName,
      s.customerPhone,
      s.dateStr,
      ...s.items.map((i) => i.name),
    ]);
  });

  if (matchingSales.length > 0) {
    const items = matchingSales.slice(0, 12).map((s) => {
      const methodLabel =
        s.paymentMethod === 'cash'
          ? 'كاش'
          : s.paymentMethod === 'transfer'
            ? 'تحويل'
            : s.paymentMethod === 'debt'
              ? 'دين'
              : 'دفع جزئي';
      const lines = s.items.map((i) => `${i.name} (${i.quantity})`).join('، ');
      return `فاتورة ${s.invoiceNumber} | الزبون: ${s.customerName} (${s.customerPhone || '-'}) | الطريقة: ${methodLabel} | الإجمالي: ${formatCurrency(s.total, currency)} | المدفوع: ${formatCurrency(s.paidAmount, currency)} | المتبقي: ${formatCurrency(s.remainingAmount, currency)} | التاريخ: ${s.dateStr} ${s.timeStr} | الأصناف: ${lines}`;
    });
    blocks.push({
      heading: `عمليات المبيعات والفواتير (${matchingSales.length})`,
      items,
    });
  }

  // 6. Tasks search
  const matchingTasks = db.tasks.filter((t) => {
    if (asksTasks) return true;
    return matchesText([t.title, t.assignee, t.notes, t.dueDate]);
  });

  if (matchingTasks.length > 0) {
    const items = matchingTasks.map((t) => {
      const state =
        t.status === 'completed'
          ? 'منجزة'
          : t.dueDate < todayStr
            ? 'متأخرة!'
            : 'قيد التنفيذ';
      return `المهمة: ${t.title} | المسؤول: ${t.assignee || 'غير محدد'} | الموعد: ${t.dueDate}${t.dueTime ? ` ${t.dueTime}` : ''} | الحالة: ${state}${t.notes ? ` | ملاحظة: ${t.notes}` : ''}`;
    });
    blocks.push({
      heading: `المهام والتذكيرات (${matchingTasks.length})`,
      items,
    });
  }

  // 7. Currency Conversions search
  const matchingConversions = db.currencyConversions.filter((c) => {
    if (asksCurrency) return true;
    return matchesText([c.fromCurrency, c.toCurrency, c.dateStr, c.note]);
  });

  if (matchingConversions.length > 0) {
    const items = matchingConversions.map(
      (c) =>
        `${c.fromAmount} ${c.fromCurrency} ⇄ ${c.toAmount} ${c.toCurrency} | التاريخ: ${c.dateStr} ${c.timeStr}`
    );
    blocks.push({
      heading: `تحويل العملات (${matchingConversions.length})`,
      items,
    });
  }

  // 8. Daily Closings search
  const matchingClosings = db.dailyClosings.filter((dc) => {
    if (asksClosing) return true;
    return matchesText([dc.dateStr, dc.notes]);
  });

  if (matchingClosings.length > 0) {
    const items = matchingClosings.map(
      (dc) =>
        `إغلاق ${dc.dateStr} | بداية اليوم: ${formatCurrency(dc.openingBalance, currency)} | المقبوضات: ${formatCurrency(dc.totalReceipts, currency)} | المدفوعات: ${formatCurrency(dc.totalPaymentsOut, currency)} | المصروفات: ${formatCurrency(dc.expenses, currency)} | المتوقع: ${formatCurrency(dc.expectedBalance, currency)} | الفعلي: ${formatCurrency(dc.actualBalance, currency)} | الفرق: ${formatCurrency(dc.difference, currency)}`
    );
    blocks.push({
      heading: `تقارير إغلاق اليومية (${matchingClosings.length})`,
      items,
    });
  }

  if (blocks.length === 0) {
    const analytics = calculateAnalytics(
      db.sales,
      db.ledgerEntries,
      db.workers,
      db.customerDebts,
      referenceDate
    );
    const smart = calculateSmartFinancialAnalysis({
      sales: db.sales,
      ledgerEntries: db.ledgerEntries,
      workers: db.workers,
      customerDebts: db.customerDebts,
      maxCustomerDebtLimit: maxDebtLimit,
      referenceDate,
    });
    return {
      summary: `لم أجد سجلاً مطابقاً تماماً لعبارة "${query}". جرب البحث بكلمات مثل: ديون الزبائن، المنتجات الناقصة، رواتب العمال، المبيعات، المصروفات، أو اسم زبون/صنف محدد.`,
      blocks: [
        {
          heading: 'ملخص سريع للحالة الحالية',
          items: [
            `إجمالي المبيعات: ${formatCurrency(analytics.totalSales, currency)} | صافي الربح: ${formatCurrency(analytics.netProfit, currency)} (نسبة الربح ${smart.profitMarginPercent}%)`,
            `إجمالي ديون الزبائن المستحقة: ${formatCurrency(analytics.totalCustomerDebtsDue, currency)}`,
            `أصناف ناقصة أو منخفضة المخزون: ${db.products.filter((p) => p.stock <= p.minStock).length} صنف`,
          ],
        },
      ],
    };
  }

  const totalMatches = blocks.reduce((sum, b) => sum + b.items.length, 0);
  return {
    summary: `تم العثور على ${totalMatches} تفصيل مطابق لبحثك عن "${query}":`,
    blocks,
  };
}
