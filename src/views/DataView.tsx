import React, { useMemo, useState } from 'react';
import {
  Banknote,
  BarChart3,
  Building,
  Edit3,
  FileText,
  Printer,
  Search,
  X,
} from 'lucide-react';
import { InvoicePrintModal } from '../components/InvoicePrintModal';
import { useErp } from '../context/ErpContext';
import type { Sale } from '../types/erp';
import { calculateCartTotals, formatCurrency, round2 } from '../utils/calculations';

export function DataView({ onOpenAnalytics }: { onOpenAnalytics: () => void }) {
  const { sales, settings, hasPermission, updateSale } = useErp();

  const [activeBucket, setActiveBucket] = useState<'cash' | 'transfer' | 'debt'>('cash');
  const [search, setSearch] = useState('');
  const [printSale, setPrintSale] = useState<Sale | null>(null);
  const [editSale, setEditSale] = useState<Sale | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDiscount, setEditDiscount] = useState('0');

  // Cash & Transfer show unarchived ('active') sales; Debt shows all active/unreturned debt/partial sales
  const cashSales = useMemo(
    () =>
      sales.filter(
        (s) =>
          s.status === 'active' &&
          (s.paymentMethod === 'cash' || s.paymentMethod === 'partial_cash')
      ),
    [sales]
  );

  const transferSales = useMemo(
    () =>
      sales.filter(
        (s) =>
          s.status === 'active' &&
          (s.paymentMethod === 'transfer' || s.paymentMethod === 'partial_transfer')
      ),
    [sales]
  );

  const debtSales = useMemo(
    () =>
      sales.filter(
        (s) =>
          s.status !== 'returned' &&
          (s.paymentMethod === 'debt' ||
            s.paymentMethod === 'partial_cash' ||
            s.paymentMethod === 'partial_transfer')
      ),
    [sales]
  );

  const cashTotal = useMemo(
    () => round2(cashSales.reduce((sum, s) => sum + s.paidAmount, 0)),
    [cashSales]
  );
  const transferTotal = useMemo(
    () => round2(transferSales.reduce((sum, s) => sum + s.paidAmount, 0)),
    [transferSales]
  );
  const debtTotal = useMemo(
    () => round2(debtSales.reduce((sum, s) => sum + s.remainingAmount, 0)),
    [debtSales]
  );

  const displayedSales = useMemo(() => {
    const list =
      activeBucket === 'cash'
        ? cashSales
        : activeBucket === 'transfer'
          ? transferSales
          : debtSales;
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.customerName.toLowerCase().includes(q) ||
        (s.customerPhone || '').toLowerCase().includes(q) ||
        s.invoiceNumber.toLowerCase().includes(q)
    );
  }, [activeBucket, cashSales, debtSales, search, transferSales]);

  const openEdit = (sale: Sale) => {
    setEditSale(sale);
    setEditName(sale.customerName);
    setEditPhone(sale.customerPhone || '');
    setEditDiscount(String(sale.discount));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSale) return;
    const recalc = calculateCartTotals(editSale.items, Number(editDiscount) || 0, settings.vatRate);
    const nextPaid = Math.min(editSale.paidAmount, recalc.total);
    const nextRem =
      editSale.paymentMethod === 'debt' ||
      editSale.paymentMethod === 'partial_cash' ||
      editSale.paymentMethod === 'partial_transfer'
        ? round2(Math.max(0, recalc.total - nextPaid))
        : 0;

    await updateSale(editSale.id, {
      customerName: editName.trim() || editSale.customerName,
      customerPhone: editPhone.trim(),
      items: editSale.items,
      subtotal: recalc.subtotal,
      discount: recalc.discount,
      taxAmount: recalc.taxAmount,
      total: recalc.total,
      paidAmount: nextPaid,
      remainingAmount: nextRem,
      paymentMethod: editSale.paymentMethod,
    });
    setEditSale(null);
  };

  return (
    <div className="space-y-5">
      {/* Top Bar with (الرسم البياني) Button */}
      <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#623E2A]">بيانات المبيعات والتحصيل</h2>
          <p className="text-xs text-[#6E594D]">
            عرض جميع العمليات المسجلة من الكاشير مصنفة حسب طريقة الدفع
          </p>
        </div>

        {(hasPermission('analytics') || hasPermission('profitLoss')) && (
          <button
            type="button"
            onClick={onOpenAnalytics}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#623E2A] text-white text-sm font-bold rounded-xl hover:bg-[#4E3020] transition-colors cursor-pointer"
          >
            <BarChart3 className="w-5 h-5" />
            الرسم البياني
          </button>
        )}
      </div>

      {/* Three Main Sections: كاش / تحويل / دين */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => setActiveBucket('cash')}
          className={`p-4 rounded-xl border text-right transition-colors ${
            activeBucket === 'cash'
              ? 'bg-[#623E2A] text-white border-[#623E2A]'
              : 'bg-[#FAF7F2] text-[#2C1C14] border-[#D5C9BC] hover:bg-[#F4EFE9]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">1. كاش</span>
            <Banknote className="w-5 h-5 opacity-80" />
          </div>
          <p className="text-xl font-bold tabular-nums mt-2">
            {formatCurrency(cashTotal, settings.currency)}
          </p>
          <p className={`text-xs mt-0.5 tabular-nums ${activeBucket === 'cash' ? 'text-white/80' : 'text-[#6E594D]'}`}>
            {cashSales.length} عملية
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveBucket('transfer')}
          className={`p-4 rounded-xl border text-right transition-colors ${
            activeBucket === 'transfer'
              ? 'bg-[#623E2A] text-white border-[#623E2A]'
              : 'bg-[#FAF7F2] text-[#2C1C14] border-[#D5C9BC] hover:bg-[#F4EFE9]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">2. تحويل</span>
            <Building className="w-5 h-5 opacity-80" />
          </div>
          <p className="text-xl font-bold tabular-nums mt-2">
            {formatCurrency(transferTotal, settings.currency)}
          </p>
          <p className={`text-xs mt-0.5 tabular-nums ${activeBucket === 'transfer' ? 'text-white/80' : 'text-[#6E594D]'}`}>
            {transferSales.length} عملية
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveBucket('debt')}
          className={`p-4 rounded-xl border text-right transition-colors ${
            activeBucket === 'debt'
              ? 'bg-[#623E2A] text-white border-[#623E2A]'
              : 'bg-[#FAF7F2] text-[#2C1C14] border-[#D5C9BC] hover:bg-[#F4EFE9]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">3. دين</span>
            <FileText className="w-5 h-5 opacity-80" />
          </div>
          <p className="text-xl font-bold tabular-nums mt-2">
            {formatCurrency(debtTotal, settings.currency)}
          </p>
          <p className={`text-xs mt-0.5 tabular-nums ${activeBucket === 'debt' ? 'text-white/80' : 'text-[#6E594D]'}`}>
            {debtSales.length} عملية
          </p>
        </button>
      </div>

      {/* Search & List */}
      <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-5 space-y-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#6E594D] absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            aria-label="بحث في العمليات"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم الزبون، الرقم، أو رقم الفاتورة..."
            className="w-full pr-9 pl-3 py-2.5 rounded-lg text-sm"
          />
        </div>

        {displayedSales.length === 0 ? (
          <div className="bg-white border border-[#D5C9BC] rounded-xl p-10 text-center text-sm text-[#6E594D]">
            لا توجد عمليات مسجلة في هذا القسم حالياً.
          </div>
        ) : (
          <div className="space-y-3">
            {displayedSales.map((sale) => (
              <article
                key={sale.id}
                className="bg-white border border-[#D5C9BC] rounded-xl p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EAE2D8] pb-2.5">
                  <div>
                    <h3 className="font-bold text-base text-[#623E2A]">{sale.customerName}</h3>
                    <p className="text-xs text-[#6E594D] tabular-nums">
                      رقم الزبون: {sale.customerPhone || '-'} · فاتورة: {sale.invoiceNumber}
                    </p>
                  </div>
                  <div className="text-left text-xs text-[#6E594D] tabular-nums">
                    <p>{sale.dateStr} · {sale.timeStr}</p>
                    <p className="font-semibold text-[#623E2A]">
                      {sale.paymentMethod === 'cash'
                        ? 'نقداً (كاش)'
                        : sale.paymentMethod === 'transfer'
                          ? 'تحويل'
                          : sale.paymentMethod === 'debt'
                            ? 'دين'
                            : sale.paymentMethod === 'partial_cash'
                              ? 'جزئي (كاش + دين)'
                              : 'جزئي (تحويل + دين)'}
                    </p>
                  </div>
                </div>

                <div className="text-xs text-[#4A3528] bg-[#FAF7F2] rounded-lg p-2.5 border border-[#EAE2D8]">
                  <span className="font-semibold text-[#623E2A]">المشتريات: </span>
                  {sale.items.map((i) => `${i.name} (${i.quantity} × ${i.sellPrice})`).join(' — ')}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-4 text-sm tabular-nums">
                    <span>
                      الإجمالي:{' '}
                      <strong className="text-[#623E2A]">
                        {formatCurrency(sale.total, settings.currency)}
                      </strong>
                    </span>
                    <span>
                      المدفوع:{' '}
                      <strong className="text-emerald-700">
                        {formatCurrency(sale.paidAmount, settings.currency)}
                      </strong>
                    </span>
                    {sale.remainingAmount > 0 && (
                      <span>
                        المتبقي:{' '}
                        <strong className="text-red-700">
                          {formatCurrency(sale.remainingAmount, settings.currency)}
                        </strong>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {hasPermission('cashier') && sale.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => openEdit(sale)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg hover:bg-[#4E3020]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        تعديل
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPrintSale(sale)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg hover:bg-[#4E3020]"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      طباعة
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {editSale && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={(e) => void handleSaveEdit(e)}
            className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
              <h3 className="font-bold text-[#623E2A]">تعديل بيانات العملية</h3>
              <button type="button" onClick={() => setEditSale(null)} aria-label="إغلاق">
                <X className="w-5 h-5 text-[#623E2A]" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">اسم الزبون</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">رقم الزبون</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">الخصم</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editDiscount}
                  onChange={(e) => setEditDiscount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm tabular-nums"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditSale(null)}
                className="px-4 py-2 bg-white border border-[#D5C9BC] text-[#623E2A] text-sm rounded-lg"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#623E2A] text-white text-sm font-semibold rounded-lg"
              >
                حفظ التعديلات
              </button>
            </div>
          </form>
        </div>
      )}

      <InvoicePrintModal
        isOpen={Boolean(printSale)}
        onClose={() => setPrintSale(null)}
        sale={printSale}
        settings={settings}
      />
    </div>
  );
}
