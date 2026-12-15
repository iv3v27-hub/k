import * as XLSX from 'xlsx';
import type { Sale } from '../types/erp';
import { round2 } from './calculations';

export interface ExcelExportSummary {
  cashSales: Sale[];
  transferSales: Sale[];
  cashTotal: number;
  transferTotal: number;
  grandTotal: number;
  fileName: string;
}

function paymentMethodLabel(method: Sale['paymentMethod']): string {
  switch (method) {
    case 'cash':
      return 'نقداً (كاش)';
    case 'transfer':
      return 'تحويل بنكي';
    case 'debt':
      return 'دين';
    case 'partial_cash':
      return 'جزئي نقداً + دين';
    case 'partial_transfer':
      return 'جزئي تحويل + دين';
  }
}

export function prepareExcelExportData(activeSales: Sale[], dateStr: string): ExcelExportSummary {
  const cashSales = activeSales.filter(
    (s) => s.status === 'active' && (s.paymentMethod === 'cash' || s.paymentMethod === 'partial_cash') && s.paidAmount > 0
  );
  const transferSales = activeSales.filter(
    (s) =>
      s.status === 'active' &&
      (s.paymentMethod === 'transfer' || s.paymentMethod === 'partial_transfer') &&
      s.paidAmount > 0
  );

  const cashTotal = round2(cashSales.reduce((sum, s) => sum + s.paidAmount, 0));
  const transferTotal = round2(transferSales.reduce((sum, s) => sum + s.paidAmount, 0));
  const grandTotal = round2(cashTotal + transferTotal);

  return {
    cashSales,
    transferSales,
    cashTotal,
    transferTotal,
    grandTotal,
    fileName: `ترحيل_المبيعات_${dateStr}.xlsx`,
  };
}

function mapSalesRows(sales: Sale[]) {
  return sales.map((s, idx) => ({
    '#': idx + 1,
    'رقم الفاتورة': s.invoiceNumber,
    'التاريخ': s.dateStr,
    'الوقت': s.timeStr,
    'اسم الزبون': s.customerName,
    'رقم الزبون': s.customerPhone || '-',
    'المنتجات': s.items.map((i) => `${i.name} (${i.quantity})`).join(' | '),
    'طريقة الدفع': paymentMethodLabel(s.paymentMethod),
    'الإجمالي قبل الخصم': round2(s.subtotal),
    'الخصم': round2(s.discount),
    'الضريبة': round2(s.taxAmount || 0),
    'إجمالي الفاتورة': round2(s.total),
    'المبلغ المدفوع': round2(s.paidAmount),
    'المبلغ المتبقي': round2(s.remainingAmount),
    'الموظف': s.createdByName,
  }));
}

export function exportSalesWorkbook(summary: ExcelExportSummary, companyName: string): boolean {
  const wb = XLSX.utils.book_new();

  const summaryRows = [
    { 'البيان': 'اسم الشركة', 'القيمة': companyName },
    { 'البيان': 'عدد عمليات الكاش', 'القيمة': summary.cashSales.length },
    { 'البيان': 'إجمالي مبيعات الكاش', 'القيمة': summary.cashTotal },
    { 'البيان': 'عدد عمليات التحويل', 'القيمة': summary.transferSales.length },
    { 'البيان': 'إجمالي مبيعات التحويل', 'القيمة': summary.transferTotal },
    { 'البيان': 'الإجمالي المرحل الكلي', 'القيمة': summary.grandTotal },
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'ملخص الترحيل');

  const cashRows = mapSalesRows(summary.cashSales);
  const wsCash = XLSX.utils.json_to_sheet(
    cashRows.length > 0 ? cashRows : [{ 'ملاحظة': 'لا توجد عمليات نقدية مرحلة' }]
  );
  XLSX.utils.book_append_sheet(wb, wsCash, 'مبيعات الكاش');

  const transferRows = mapSalesRows(summary.transferSales);
  const wsTransfer = XLSX.utils.json_to_sheet(
    transferRows.length > 0 ? transferRows : [{ 'ملاحظة': 'لا توجد عمليات تحويل مرحلة' }]
  );
  XLSX.utils.book_append_sheet(wb, wsTransfer, 'مبيعات التحويل');

  XLSX.writeFile(wb, summary.fileName);
  return true;
}
