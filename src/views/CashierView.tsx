import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Banknote,
  Barcode,
  Building,
  Camera,
  CheckCircle2,
  CreditCard,
  Edit3,
  FileText,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { InvoicePrintModal } from '../components/InvoicePrintModal';
import { useErp } from '../context/ErpContext';
import type { PaymentMethod, Product, Sale, SaleItem } from '../types/erp';
import {
  calculateCartTotals,
  calculateCashChange,
  calculatePartialPayment,
  formatCurrency,
  formatNowDateTime,
  getCustomerDebtLimitStatus,
  round2,
  validateCartStock,
} from '../utils/calculations';
import { makeId } from '../services/erpService';

export function CashierView({
  onGoToData,
}: {
  onGoToData: () => void;
}) {
  const {
    products,
    customerDebts,
    settings,
    currentUser,
    hasPermission,
    createSale,
    updateSale,
  } = useErp();

  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [barcodeInput, setBarcodeInput] = useState<string>('');
  const [leftSearch, setLeftSearch] = useState<string>('');
  const [cart, setCart] = useState<SaleItem[]>([]);
  const [discountStr, setDiscountStr] = useState<string>('0');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [nowClock, setNowClock] = useState(() => formatNowDateTime());

  const [scannerOpen, setScannerOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<'cash' | 'transfer' | 'debt'>('cash');
  const [isPartial, setIsPartial] = useState(false);
  const [partialMethod, setPartialMethod] = useState<'cash' | 'transfer'>('cash');
  const [cashReceivedStr, setCashReceivedStr] = useState<string>('');
  const [partialPaidStr, setPartialPaidStr] = useState<string>('');
  const [pendingTxId, setPendingTxId] = useState<string>(() => makeId('sale'));
  const [submitting, setSubmitting] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);
  const [printModalSale, setPrintModalSale] = useState<Sale | null>(null);
  const [editingSaleOpen, setEditingSaleOpen] = useState(false);
  const [editCustomerName, setEditCustomerName] = useState('');
  const [editCustomerPhone, setEditCustomerPhone] = useState('');
  const [editDiscount, setEditDiscount] = useState('0');

  useEffect(() => {
    const id = setInterval(() => {
      setNowClock(formatNowDateTime());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const stockValidation = useMemo(
    () => validateCartStock(cart, products),
    [cart, products]
  );

  const totals = useMemo(() => {
    const disc = Number(discountStr) || 0;
    return calculateCartTotals(cart, disc, settings.vatRate);
  }, [cart, discountStr, settings.vatRate]);

  const addProductToCart = (product: Product) => {
    setFeedback(null);
    const existingItem = cart.find((c) => c.productId === product.id);
    const desiredQty = (existingItem?.quantity || 0) + 1;

    if (product.stock <= 0) {
      setFeedback({
        type: 'error',
        text: `لا يمكن بيع "${product.name}" لأن المخزون نفد (المتوفر في المخزون: 0).`,
      });
      return;
    }

    if (product.stock < desiredQty) {
      setFeedback({
        type: 'error',
        text: `لا يمكن بيع كمية تتجاوز المخزون للمنتج "${product.name}" (المطلوب: ${desiredQty}، المتوفر في المخزون: ${product.stock}).`,
      });
      return;
    }

    setCart((prev) => {
      if (existingItem) {
        return prev.map((item) =>
          item.productId === product.id
            ? {
                ...item,
                quantity: desiredQty,
                lineTotal: round2(item.sellPrice * desiredQty),
              }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          barcode: product.barcode,
          costPrice: product.costPrice,
          sellPrice: product.sellPrice,
          quantity: 1,
          lineTotal: round2(product.sellPrice),
        },
      ];
    });
  };

  const handleBarcodeLookup = (code: string) => {
    const cleaned = code.trim();
    if (!cleaned) return;
    const match = products.find(
      (p) => p.barcode.toLowerCase() === cleaned.toLowerCase() || p.name.includes(cleaned)
    );
    if (!match) {
      setFeedback({ type: 'error', text: `لم يتم العثور على منتج بالباركود: ${cleaned}` });
      return;
    }
    addProductToCart(match);
    setBarcodeInput('');
  };

  const updateCartQuantity = (productId: string, nextQty: number) => {
    setFeedback(null);
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((item) => item.productId !== productId));
      return;
    }
    const product = products.find((p) => p.id === productId);
    if (product && product.stock < nextQty) {
      setFeedback({
        type: 'error',
        text: `لا يمكن بيع كمية تتجاوز المخزون للمنتج "${product.name}" — الكمية المتوفرة في المخزون: ${product.stock}.`,
      });
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? {
              ...item,
              quantity: nextQty,
              lineTotal: round2(item.sellPrice * nextQty),
            }
          : item
      )
    );
  };

  const filteredCart = useMemo(() => {
    const q = leftSearch.trim().toLowerCase();
    if (!q) return cart;
    return cart.filter(
      (item) => item.name.toLowerCase().includes(q) || item.barcode.toLowerCase().includes(q)
    );
  }, [cart, leftSearch]);

  const matchingCatalogSuggestions = useMemo(() => {
    const q = leftSearch.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => p.name.toLowerCase().includes(q) || p.barcode.toLowerCase().includes(q))
      .slice(0, 5);
  }, [products, leftSearch]);

  const openPaymentModal = () => {
    if (cart.length === 0) {
      setFeedback({ type: 'error', text: 'يرجى إضافة منتج واحد على الأقل إلى قائمة المشتريات.' });
      return;
    }
    if (!stockValidation.isValid) {
      setFeedback({
        type: 'error',
        text: stockValidation.message || 'الكمية المطلوبة تتجاوز المخزون المتاح.',
      });
      return;
    }
    setFeedback(null);
    setSelectedMethod('cash');
    setIsPartial(false);
    setCashReceivedStr(String(totals.total));
    setPartialPaidStr('');
    setPaymentModalOpen(true);
  };

  const cashCalc = useMemo(() => {
    const received = Number(cashReceivedStr) || 0;
    return calculateCashChange(totals.total, received);
  }, [cashReceivedStr, totals.total]);

  const partialCalc = useMemo(() => {
    const paid = Number(partialPaidStr) || 0;
    return calculatePartialPayment(totals.total, paid);
  }, [partialPaidStr, totals.total]);

  const prospectiveDebtAmount = useMemo(() => {
    if (isPartial) {
      return partialCalc.isValid ? partialCalc.remainingAmount : totals.total;
    }
    if (selectedMethod === 'debt') {
      return totals.total;
    }
    return 0;
  }, [isPartial, partialCalc.isValid, partialCalc.remainingAmount, selectedMethod, totals.total]);

  const customerDebtStatus = useMemo(() => {
    return getCustomerDebtLimitStatus({
      customerDebts,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      maxDebtLimit: settings.maxCustomerDebtLimit,
      additionalDebtAmount: prospectiveDebtAmount,
    });
  }, [
    customerDebts,
    customerName,
    customerPhone,
    prospectiveDebtAmount,
    settings.maxCustomerDebtLimit,
  ]);

  const handleConfirmPayment = async () => {
    if (submitting || cart.length === 0) return;

    const latestStockCheck = validateCartStock(cart, products);
    if (!latestStockCheck.isValid) {
      setFeedback({
        type: 'error',
        text: latestStockCheck.message || 'لا يمكن إتمام البيع لأن الكمية تتجاوز المخزون المتاح.',
      });
      return;
    }

    const finalCustomerName = customerName.trim() || 'زبون نقدي';
    const finalCustomerPhone = customerPhone.trim();

    let paymentMethod: PaymentMethod = selectedMethod;
    let paidAmount = totals.total;
    let remainingAmount = 0;
    let cashReceived: number | undefined;
    let changeAmount: number | undefined;

    if (isPartial) {
      if (!partialCalc.isValid) {
        setFeedback({
          type: 'error',
          text: 'في الدفع الجزئي يجب إدخال مبلغ مدفوع أكبر من 0 وأقل من الإجمالي.',
        });
        return;
      }
      if (!customerName.trim()) {
        setFeedback({
          type: 'error',
          text: 'يرجى كتابة اسم الزبون لتسجيل المبلغ المتبقي في صفحة الديون.',
        });
        return;
      }
      if (customerDebtStatus.willExceed) {
        setFeedback({
          type: 'error',
          text: `تم رفض العملية بالدين: الزبون "${finalCustomerName}" ${customerDebtStatus.isFrozen ? 'حسابه مجمد لأنه بلغ الحد الأقصى للدين' : 'سيتجاوز الحد الأقصى للدين'} (${formatCurrency(customerDebtStatus.maxLimit, settings.currency)}).`,
        });
        return;
      }
      paymentMethod = partialMethod === 'cash' ? 'partial_cash' : 'partial_transfer';
      paidAmount = partialCalc.paidAmount;
      remainingAmount = partialCalc.remainingAmount;
      if (partialMethod === 'cash') {
        cashReceived = paidAmount;
        changeAmount = 0;
      }
    } else if (selectedMethod === 'cash') {
      const rec = Number(cashReceivedStr) || 0;
      if (!cashCalc.isSufficient) {
        setFeedback({
          type: 'error',
          text: 'المبلغ المستلم من الزبون أقل من إجمالي الفاتورة.',
        });
        return;
      }
      cashReceived = round2(rec);
      changeAmount = cashCalc.change;
    } else if (selectedMethod === 'debt') {
      if (!customerName.trim()) {
        setFeedback({
          type: 'error',
          text: 'يرجى كتابة اسم الزبون عند اختيار الدفع بالدين.',
        });
        return;
      }
      if (customerDebtStatus.willExceed) {
        setFeedback({
          type: 'error',
          text: `تم رفض العملية بالدين: الزبون "${finalCustomerName}" ${customerDebtStatus.isFrozen ? 'حسابه مجمد لأنه بلغ الحد الأقصى للدين' : 'سيتجاوز الحد الأقصى للدين'} (${formatCurrency(customerDebtStatus.maxLimit, settings.currency)}).`,
        });
        return;
      }
      paidAmount = 0;
      remainingAmount = totals.total;
    }

    try {
      setSubmitting(true);
      const { dateStr, timeStr } = formatNowDateTime();
      const invoiceNumber = `INV-${Date.now().toString().slice(-6)}`;
      const created = await createSale(pendingTxId, {
        invoiceNumber,
        customerName: finalCustomerName,
        customerPhone: finalCustomerPhone,
        items: cart,
        subtotal: totals.subtotal,
        discount: totals.discount,
        taxAmount: totals.taxAmount,
        total: totals.total,
        paidAmount,
        remainingAmount,
        cashReceived,
        changeAmount,
        paymentMethod,
        status: 'active',
        dateStr,
        timeStr,
      });

      setPaymentModalOpen(false);
      setCompletedSale(created);
      setCart([]);
      setDiscountStr('0');
      setCustomerName('');
      setCustomerPhone('');
      setSelectedProductId('');
      setPendingTxId(makeId('sale'));
      setFeedback({ type: 'success', text: `تم إتمام عملية البيع (${invoiceNumber}) بنجاح وخصم المخزون.` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'حدث خطأ أثناء حفظ عملية البيع.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenPreviewPdf = () => {
    if (completedSale && cart.length === 0) {
      setPrintModalSale(completedSale);
      return;
    }
    if (cart.length === 0) {
      setFeedback({ type: 'error', text: 'أضف منتجات أولاً أو أتمم عملية بيع لطباعة الفاتورة PDF.' });
      return;
    }
    const previewSale: Sale = {
      id: 'preview-draft',
      invoiceNumber: 'DRAFT-PDF',
      customerName: customerName.trim() || 'زبون نقدي',
      customerPhone: customerPhone.trim(),
      items: cart,
      subtotal: totals.subtotal,
      discount: totals.discount,
      taxAmount: totals.taxAmount,
      total: totals.total,
      paidAmount: totals.total,
      remainingAmount: 0,
      paymentMethod: 'cash',
      status: 'active',
      dateStr: nowClock.dateStr,
      timeStr: nowClock.timeStr,
      createdBy: currentUser?.uid || '',
      createdByName: currentUser?.displayName || '',
    };
    setPrintModalSale(previewSale);
  };

  const openEditCompletedSale = () => {
    if (!completedSale) return;
    setEditCustomerName(completedSale.customerName);
    setEditCustomerPhone(completedSale.customerPhone || '');
    setEditDiscount(String(completedSale.discount));
    setEditingSaleOpen(true);
  };

  const handleSaveSaleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completedSale) return;
    const recalc = calculateCartTotals(
      completedSale.items,
      Number(editDiscount) || 0,
      settings.vatRate
    );
    const nextPaid = Math.min(completedSale.paidAmount, recalc.total);
    const nextRem =
      completedSale.paymentMethod === 'debt' ||
      completedSale.paymentMethod === 'partial_cash' ||
      completedSale.paymentMethod === 'partial_transfer'
        ? round2(Math.max(0, recalc.total - nextPaid))
        : 0;
    const updates: Partial<Sale> = {
      customerName: editCustomerName.trim() || completedSale.customerName,
      customerPhone: editCustomerPhone.trim(),
      items: completedSale.items,
      subtotal: recalc.subtotal,
      discount: recalc.discount,
      taxAmount: recalc.taxAmount,
      total: recalc.total,
      paidAmount: nextPaid,
      remainingAmount: nextRem,
      paymentMethod: completedSale.paymentMethod,
    };
    await updateSale(completedSale.id, updates);
    setCompletedSale({ ...completedSale, ...updates });
    setEditingSaleOpen(false);
    setFeedback({ type: 'success', text: 'تم تحديث بيانات عملية البيع بنجاح.' });
  };

  // Dedicated Sale Details View immediately after completing a sale
  if (completedSale) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4">
          <div className="flex items-center gap-2 text-[#623E2A]">
            <CheckCircle2 className="w-6 h-6 text-emerald-700" />
            <h2 className="text-lg font-bold">بيانات عملية البيع ({completedSale.invoiceNumber})</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCompletedSale(null)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#623E2A] text-white text-sm font-semibold rounded-lg hover:bg-[#4E3020] transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
              عملية بيع جديدة
            </button>
            <button
              type="button"
              onClick={onGoToData}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-[#623E2A] text-[#623E2A] text-sm font-semibold rounded-lg hover:bg-[#EFEBE5] transition-colors"
            >
              عرض قسم البيانات
            </button>
          </div>
        </div>

        <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-6 space-y-5">
          <div className="border-b border-[#D5C9BC] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#6E594D]">اسم الزبون</p>
              <h3 className="text-xl font-bold text-[#623E2A]">{completedSale.customerName}</h3>
              <p className="text-sm text-[#4A3528] tabular-nums mt-0.5">
                رقم الزبون: {completedSale.customerPhone || 'غير مسجل'}
              </p>
            </div>
            <div className="text-sm space-y-1 text-[#4A3528]">
              <p className="tabular-nums">التاريخ: {completedSale.dateStr}</p>
              <p className="tabular-nums">الوقت: {completedSale.timeStr}</p>
              <p className="font-semibold text-[#623E2A]">
                طريقة الدفع:{' '}
                {completedSale.paymentMethod === 'cash'
                  ? 'نقداً (كاش)'
                  : completedSale.paymentMethod === 'transfer'
                    ? 'تحويل'
                    : completedSale.paymentMethod === 'debt'
                      ? 'دين'
                      : completedSale.paymentMethod === 'partial_cash'
                        ? 'دفع جزئي نقداً + دين'
                        : 'دفع جزئي تحويل + دين'}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse bg-white border border-[#D5C9BC] rounded-lg overflow-hidden">
              <thead>
                <tr className="bg-[#EFEBE5] text-[#623E2A] border-b border-[#D5C9BC]">
                  <th className="py-2.5 px-3 text-right">المنتج</th>
                  <th className="py-2.5 px-3 text-center">الكمية</th>
                  <th className="py-2.5 px-3 text-left">السعر</th>
                  <th className="py-2.5 px-3 text-left">الإجمالي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE2D8]">
                {completedSale.items.map((item, i) => (
                  <tr key={`${item.productId}_${i}`}>
                    <td className="py-2.5 px-3 font-medium">{item.name}</td>
                    <td className="py-2.5 px-3 text-center tabular-nums">{item.quantity}</td>
                    <td className="py-2.5 px-3 text-left tabular-nums">
                      {formatCurrency(item.sellPrice, settings.currency)}
                    </td>
                    <td className="py-2.5 px-3 text-left font-semibold tabular-nums">
                      {formatCurrency(item.lineTotal, settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white border border-[#D5C9BC] rounded-lg p-3">
              <p className="text-xs text-[#6E594D]">الخصم</p>
              <p className="text-base font-bold tabular-nums text-[#2C1C14]">
                {formatCurrency(completedSale.discount, settings.currency)}
              </p>
            </div>
            <div className="bg-white border border-[#D5C9BC] rounded-lg p-3">
              <p className="text-xs text-[#6E594D]">الإجمالي</p>
              <p className="text-base font-bold tabular-nums text-[#623E2A]">
                {formatCurrency(completedSale.total, settings.currency)}
              </p>
            </div>
            <div className="bg-white border border-[#D5C9BC] rounded-lg p-3">
              <p className="text-xs text-[#6E594D]">المبلغ المدفوع</p>
              <p className="text-base font-bold tabular-nums text-emerald-700">
                {formatCurrency(completedSale.paidAmount, settings.currency)}
              </p>
            </div>
            <div className="bg-white border border-[#D5C9BC] rounded-lg p-3">
              <p className="text-xs text-[#6E594D]">المبلغ المتبقي</p>
              <p className="text-base font-bold tabular-nums text-red-700">
                {formatCurrency(completedSale.remainingAmount, settings.currency)}
              </p>
            </div>
            {typeof completedSale.cashReceived === 'number' && (
              <div className="bg-white border border-[#D5C9BC] rounded-lg p-3">
                <p className="text-xs text-[#6E594D]">المبلغ المستلم</p>
                <p className="text-base font-bold tabular-nums text-[#2C1C14]">
                  {formatCurrency(completedSale.cashReceived, settings.currency)}
                </p>
              </div>
            )}
            {typeof completedSale.changeAmount === 'number' && completedSale.changeAmount > 0 && (
              <div className="bg-white border border-[#D5C9BC] rounded-lg p-3">
                <p className="text-xs text-[#6E594D]">الباقي للزبون</p>
                <p className="text-base font-bold tabular-nums text-[#623E2A]">
                  {formatCurrency(completedSale.changeAmount, settings.currency)}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {hasPermission('cashier') && (
              <button
                type="button"
                onClick={openEditCompletedSale}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#623E2A] text-white text-sm font-semibold rounded-lg hover:bg-[#4E3020] transition-colors"
              >
                <Edit3 className="w-4 h-4" />
                تعديل
              </button>
            )}
            <button
              type="button"
              onClick={() => setPrintModalSale(completedSale)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#623E2A] text-white text-sm font-semibold rounded-lg hover:bg-[#4E3020] transition-colors"
            >
              <Printer className="w-4 h-4" />
              طباعة
            </button>
          </div>
        </div>

        {editingSaleOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="تعديل عملية البيع">
            <form
              onSubmit={handleSaveSaleEdit}
              className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-md w-full p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
                <h3 className="font-bold text-[#623E2A]">تعديل بيانات عملية البيع</h3>
                <button type="button" onClick={() => setEditingSaleOpen(false)} aria-label="إغلاق">
                  <X className="w-5 h-5 text-[#623E2A]" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#623E2A] mb-1">اسم الزبون</label>
                  <input
                    type="text"
                    value={editCustomerName}
                    onChange={(e) => setEditCustomerName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#623E2A] mb-1">رقم الزبون</label>
                  <input
                    type="text"
                    value={editCustomerPhone}
                    onChange={(e) => setEditCustomerPhone(e.target.value)}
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
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingSaleOpen(false)}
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
          isOpen={Boolean(printModalSale)}
          onClose={() => setPrintModalSale(null)}
          sale={printModalSale}
          settings={settings}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          role="alert"
          className={`rounded-xl px-4 py-3 text-sm font-medium border ${
            feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 50/50 Split Screen: Right = Input & Payment, Left = Cart List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {/* النصف الأيمن: إدخال المنتجات والدفع */}
        <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
            <h2 className="text-lg font-bold text-[#623E2A] flex items-center gap-2">
              <ShoppingBag className="w-5 h-5" />
              إدخال المنتجات والدفع
            </h2>
          </div>

          {/* 1. مربع السلع لإضافة المنتجات */}
          <div className="space-y-1.5">
            <label htmlFor="cashier-product-select" className="block text-sm font-semibold text-[#623E2A]">
              1. مربع السلع
            </label>
            <div className="flex gap-2">
              <select
                id="cashier-product-select"
                value={selectedProductId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedProductId(id);
                  const found = products.find((p) => p.id === id);
                  if (found) addProductToCart(found);
                }}
                className="flex-1 min-w-0 px-3 py-2.5 rounded-lg text-sm"
              >
                <option value="">اختر منتجاً من المخزون...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatCurrency(p.sellPrice, settings.currency)} (
                    {p.stock <= 0 ? 'نفد المخزون: 0' : `المتوفر: ${p.stock}`})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const found = products.find((p) => p.id === selectedProductId);
                  if (found) addProductToCart(found);
                }}
                className="px-4 py-2.5 bg-[#623E2A] text-white text-sm font-semibold rounded-lg hover:bg-[#4E3020] transition-colors whitespace-nowrap shrink-0"
              >
                إضافة
              </button>
            </div>
          </div>

          {/* 2. مربع لتصوير الباركود والتعرف على المنتج */}
          <div className="space-y-1.5">
            <label htmlFor="cashier-barcode-input" className="block text-sm font-semibold text-[#623E2A]">
              2. تصوير / إدخال الباركود
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1 min-w-0">
                <Barcode className="w-4 h-4 text-[#6E594D] absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  id="cashier-barcode-input"
                  type="text"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleBarcodeLookup(barcodeInput);
                    }
                  }}
                  placeholder="امسح الباركود أو اكتبه واضغط Enter"
                  className="w-full pr-9 pl-3 py-2.5 rounded-lg text-sm tabular-nums"
                />
              </div>
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#623E2A] text-white text-sm font-semibold rounded-lg hover:bg-[#4E3020] transition-colors whitespace-nowrap shrink-0"
              >
                <Camera className="w-4 h-4" />
                تصوير الباركود
              </button>
            </div>
          </div>

          {/* 3. مربع الإجمالي & 4. مربع الخصم */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="cashier-total-box" className="block text-sm font-semibold text-[#623E2A]">
                3. الإجمالي
              </label>
              <input
                id="cashier-total-box"
                type="text"
                readOnly
                value={formatCurrency(totals.total, settings.currency)}
                className="w-full px-3 py-2.5 rounded-lg text-base font-bold text-[#623E2A] tabular-nums bg-[#F4EFE9]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cashier-discount-box" className="block text-sm font-semibold text-[#623E2A]">
                4. الخصم
              </label>
              <input
                id="cashier-discount-box"
                type="number"
                min="0"
                step="0.01"
                value={discountStr}
                onChange={(e) => setDiscountStr(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums"
              />
            </div>
          </div>

          {/* 5. مربع التاريخ & 6. مربع الوقت */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="cashier-date-box" className="block text-sm font-semibold text-[#623E2A]">
                5. التاريخ
              </label>
              <input
                id="cashier-date-box"
                type="text"
                readOnly
                value={nowClock.dateStr}
                className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums bg-[#F4EFE9]"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="cashier-time-box" className="block text-sm font-semibold text-[#623E2A]">
                6. الوقت
              </label>
              <input
                id="cashier-time-box"
                type="text"
                readOnly
                value={nowClock.timeStr}
                className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums bg-[#F4EFE9]"
              />
            </div>
          </div>

          {/* 7. اسم الزبون & 8. رقم الزبون */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="cashier-customer-name" className="block text-sm font-semibold text-[#623E2A]">
                7. اسم الزبون
              </label>
              <input
                id="cashier-customer-name"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="اكتب اسم الزبون"
                className="w-full px-3 py-2.5 rounded-lg text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="cashier-customer-phone" className="block text-sm font-semibold text-[#623E2A]">
                8. رقم الزبون
              </label>
              <input
                id="cashier-customer-phone"
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="05XXXXXXXX"
                className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums"
              />
            </div>
          </div>

          {customerDebtStatus.isFrozen && (
            <div
              role="alert"
              className="bg-red-50 border-2 border-red-600 text-red-800 rounded-xl px-3.5 py-2.5 text-xs font-bold"
            >
              تنبيه تجميد حساب: الزبون "{customerName.trim() || customerPhone.trim()}" بلغ الحد الأقصى للدين ({formatCurrency(customerDebtStatus.maxLimit, settings.currency)}) — أي عملية بيع بالدين سيتم رفضها.
            </div>
          )}

          {/* أزرار الدفع */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#D5C9BC]">
            <button
              type="button"
              onClick={openPaymentModal}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#623E2A] text-white text-sm font-bold rounded-xl hover:bg-[#4E3020] transition-colors cursor-pointer"
            >
              <CreditCard className="w-5 h-5" />
              الدفع
            </button>
            <button
              type="button"
              onClick={handleOpenPreviewPdf}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#623E2A] text-white text-sm font-bold rounded-xl hover:bg-[#4E3020] transition-colors cursor-pointer"
            >
              <FileText className="w-5 h-5" />
              طباعة الفاتورة PDF
            </button>
          </div>
        </section>

        {/* النصف الأيسر: قائمة المشتريات */}
        <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
            <h2 className="text-lg font-bold text-[#623E2A]">قائمة المشتريات</h2>
            <span className="text-xs font-semibold text-[#6E594D] tabular-nums">
              {cart.length} صنف · {formatCurrency(totals.total, settings.currency)}
            </span>
          </div>

          {/* مربع بحث في أعلى النصف الأيسر */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6E594D] absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="البحث عن اسم المنتج"
                value={leftSearch}
                onChange={(e) => setLeftSearch(e.target.value)}
                placeholder="ابحث عن اسم المنتج لإضافته أو تصفيته..."
                className="w-full pr-9 pl-3 py-2.5 rounded-lg text-sm"
              />
            </div>

            {matchingCatalogSuggestions.length > 0 && (
              <div className="bg-white border border-[#D5C9BC] rounded-lg divide-y divide-[#EAE2D8]">
                {matchingCatalogSuggestions.map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => {
                      addProductToCart(prod);
                      setLeftSearch('');
                    }}
                    className="w-full px-3 py-2 text-right flex items-center justify-between text-sm hover:bg-[#FAF7F2] transition-colors"
                  >
                    <span className="font-medium text-[#2C1C14]">{prod.name}</span>
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        prod.stock <= 0 ? 'text-red-700' : 'text-[#623E2A]'
                      }`}
                    >
                      {prod.stock <= 0
                        ? 'نفد المخزون (0)'
                        : `+ إضافة (${formatCurrency(prod.sellPrice, settings.currency)} · المتوفر: ${prod.stock})`}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {!stockValidation.isValid && (
            <div
              role="alert"
              className="bg-red-50 border-2 border-red-600 text-red-800 rounded-xl px-3.5 py-2.5 text-xs font-bold"
            >
              {stockValidation.message}
            </div>
          )}

          {filteredCart.length === 0 ? (
            <div className="bg-white border border-[#D5C9BC] rounded-xl p-10 text-center space-y-2">
              <ShoppingBag className="w-10 h-10 text-[#CBBFB3] mx-auto" />
              <p className="text-sm font-semibold text-[#623E2A]">قائمة المشتريات فارغة</p>
              <p className="text-xs text-[#6E594D]">
                اختر سلعة من مربع السلع أو امسح الباركود لإضافتها هنا.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
              {filteredCart.map((item) => {
                const catalogProd = products.find((p) => p.id === item.productId);
                const availableStock = catalogProd?.stock ?? 0;
                const exceedsStock = item.quantity > availableStock;
                return (
                <div
                  key={item.productId}
                  className={`rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 border ${
                    exceedsStock
                      ? 'bg-red-50/60 border-red-500'
                      : 'bg-white border-[#D5C9BC]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm text-[#2C1C14] truncate">{item.name}</p>
                    <p className="text-xs text-[#6E594D] tabular-nums">
                      السعر: {formatCurrency(item.sellPrice, settings.currency)} · الإجمالي:{' '}
                      <span className="font-bold text-[#623E2A]">
                        {formatCurrency(item.lineTotal, settings.currency)}
                      </span>{' '}
                      ·{' '}
                      <span className={exceedsStock ? 'font-bold text-red-700' : 'text-[#6E594D]'}>
                        المتوفر بالمخزون: {availableStock}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`زيادة كمية ${item.name}`}
                      onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                      className="w-8 h-8 rounded-lg bg-[#623E2A] text-white flex items-center justify-center hover:bg-[#4E3020] transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      min="1"
                      aria-label={`كمية ${item.name}`}
                      value={item.quantity}
                      onChange={(e) =>
                        updateCartQuantity(item.productId, Math.max(0, Number(e.target.value) || 0))
                      }
                      className="w-14 h-8 text-center rounded-lg text-sm font-bold tabular-nums"
                    />
                    <button
                      type="button"
                      aria-label={`تقليل كمية ${item.name}`}
                      onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                      className="w-8 h-8 rounded-lg bg-[#623E2A] text-white flex items-center justify-center hover:bg-[#4E3020] transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`حذف ${item.name}`}
                      onClick={() => updateCartQuantity(item.productId, 0)}
                      className="w-8 h-8 rounded-lg bg-red-700 text-white flex items-center justify-center hover:bg-red-800 transition-colors mr-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          )}

          <div className="bg-white border border-[#D5C9BC] rounded-xl p-4 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-[#6E594D]">المجموع قبل الخصم:</span>
              <span className="tabular-nums font-semibold">
                {formatCurrency(totals.subtotal, settings.currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6E594D]">الخصم:</span>
              <span className="tabular-nums font-semibold">
                {formatCurrency(totals.discount, settings.currency)}
              </span>
            </div>
            {totals.taxAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-[#6E594D]">الضريبة ({settings.vatRate}%):</span>
                <span className="tabular-nums font-semibold">
                  {formatCurrency(totals.taxAmount, settings.currency)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-[#623E2A] border-t border-[#EAE2D8] pt-2">
              <span>الإجمالي المطلوب:</span>
              <span className="tabular-nums">{formatCurrency(totals.total, settings.currency)}</span>
            </div>
          </div>
        </section>
      </div>

      {/* نافذة الدفع */}
      {paymentModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="نافذة الدفع"
        >
          <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-lg w-full p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
              <h3 className="text-lg font-bold text-[#623E2A]">اختيار طريقة الدفع</h3>
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                aria-label="إغلاق نافذة الدفع"
                className="p-1.5 rounded-lg text-[#623E2A] hover:bg-[#EFEBE5]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-white border border-[#D5C9BC] rounded-lg p-3.5 flex items-center justify-between">
              <span className="text-sm font-semibold text-[#6E594D]">إجمالي الفاتورة:</span>
              <span className="text-xl font-bold text-[#623E2A] tabular-nums">
                {formatCurrency(totals.total, settings.currency)}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsPartial(false);
                  setSelectedMethod('cash');
                }}
                className={`py-3 px-2 rounded-xl text-sm font-bold flex flex-col items-center gap-1.5 border transition-colors ${
                  !isPartial && selectedMethod === 'cash'
                    ? 'bg-[#623E2A] text-white border-[#623E2A]'
                    : 'bg-white text-[#623E2A] border-[#D5C9BC] hover:bg-[#EFEBE5]'
                }`}
              >
                <Banknote className="w-5 h-5" />
                نقداً (كاش)
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPartial(false);
                  setSelectedMethod('transfer');
                }}
                className={`py-3 px-2 rounded-xl text-sm font-bold flex flex-col items-center gap-1.5 border transition-colors ${
                  !isPartial && selectedMethod === 'transfer'
                    ? 'bg-[#623E2A] text-white border-[#623E2A]'
                    : 'bg-white text-[#623E2A] border-[#D5C9BC] hover:bg-[#EFEBE5]'
                }`}
              >
                <Building className="w-5 h-5" />
                تحويل
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPartial(false);
                  setSelectedMethod('debt');
                }}
                className={`py-3 px-2 rounded-xl text-sm font-bold flex flex-col items-center gap-1.5 border transition-colors ${
                  !isPartial && selectedMethod === 'debt'
                    ? 'bg-[#623E2A] text-white border-[#623E2A]'
                    : 'bg-white text-[#623E2A] border-[#D5C9BC] hover:bg-[#EFEBE5]'
                }`}
              >
                <FileText className="w-5 h-5" />
                دين
              </button>
            </div>

            {/* خيار الدفع الجزئي */}
            <label className="flex items-center gap-2.5 bg-white border border-[#D5C9BC] rounded-lg p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={isPartial}
                onChange={(e) => setIsPartial(e.target.checked)}
                className="w-4 h-4 accent-[#623E2A]"
              />
              <span className="text-sm font-semibold text-[#623E2A]">
                دفع جزئي (سداد جزء نقداً أو تحويلاً وتسجيل المتبقي كدين)
              </span>
            </label>

            {!isPartial && selectedMethod === 'cash' && (
              <div className="bg-white border border-[#D5C9BC] rounded-xl p-4 space-y-3">
                <div>
                  <label htmlFor="cash-received-input" className="block text-xs font-semibold text-[#623E2A] mb-1">
                    المبلغ المستلم من الزبون
                  </label>
                  <input
                    id="cash-received-input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={cashReceivedStr}
                    onChange={(e) => setCashReceivedStr(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg text-base font-bold tabular-nums"
                  />
                </div>
                <div className="flex items-center justify-between text-sm pt-1 border-t border-[#EAE2D8]">
                  <span className="text-[#6E594D]">الباقي للزبون تلقائياً:</span>
                  <span className="text-lg font-bold text-[#623E2A] tabular-nums">
                    {formatCurrency(cashCalc.change, settings.currency)}
                  </span>
                </div>
              </div>
            )}

            {!isPartial && selectedMethod === 'transfer' && (
              <div className="bg-white border border-[#D5C9BC] rounded-xl p-4 text-sm text-[#4A3528]">
                سيتم حفظ العملية بالكامل ({formatCurrency(totals.total, settings.currency)}) في قسم{' '}
                <strong className="text-[#623E2A]">التحويل</strong>.
              </div>
            )}

            {!isPartial && selectedMethod === 'debt' && (
              <div className="bg-white border border-[#D5C9BC] rounded-xl p-4 text-sm text-[#4A3528] space-y-2">
                <p>
                  سيتم تسجيل كامل المبلغ ({formatCurrency(totals.total, settings.currency)}) في قسم{' '}
                  <strong className="text-[#623E2A]">الدين</strong> ونقل البيانات إلى صفحة ديون الزبائن.
                </p>
                {!customerName.trim() && (
                  <p className="text-xs text-red-700 font-semibold">
                    تنبيه: اسم الزبون مطلوب لتسجيل الدين.
                  </p>
                )}
                {customerDebtStatus.willExceed && (
                  <div
                    role="alert"
                    className="bg-red-50 border-2 border-red-600 text-red-800 rounded-lg p-3 text-xs font-bold"
                  >
                    مرفوض: الزبون بلغ أو سيتجاوز الحد الأقصى للدين ({formatCurrency(customerDebtStatus.maxLimit, settings.currency)}). الرصيد الحالي: {formatCurrency(customerDebtStatus.currentRemaining, settings.currency)}.
                  </div>
                )}
              </div>
            )}

            {isPartial && (
              <div className="bg-white border border-[#D5C9BC] rounded-xl p-4 space-y-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPartialMethod('cash')}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold border ${
                      partialMethod === 'cash'
                        ? 'bg-[#623E2A] text-white border-[#623E2A]'
                        : 'bg-[#FAF7F2] text-[#623E2A] border-[#D5C9BC]'
                    }`}
                  >
                    المدفوع نقداً (كاش)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPartialMethod('transfer')}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold border ${
                      partialMethod === 'transfer'
                        ? 'bg-[#623E2A] text-white border-[#623E2A]'
                        : 'bg-[#FAF7F2] text-[#623E2A] border-[#D5C9BC]'
                    }`}
                  >
                    المدفوع تحويل
                  </button>
                </div>
                <div>
                  <label htmlFor="partial-paid-input" className="block text-xs font-semibold text-[#623E2A] mb-1">
                    المبلغ المدفوع الآن
                  </label>
                  <input
                    id="partial-paid-input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={partialPaidStr}
                    onChange={(e) => setPartialPaidStr(e.target.value)}
                    placeholder="أدخل المبلغ المدفوع"
                    className="w-full px-3 py-2.5 rounded-lg text-sm font-bold tabular-nums"
                  />
                </div>
                <div className="flex justify-between text-sm border-t border-[#EAE2D8] pt-2">
                  <span className="text-[#6E594D]">المتبقي (يُسجل كدين على الزبون):</span>
                  <span className="font-bold text-red-700 tabular-nums">
                    {formatCurrency(
                      partialCalc.isValid ? partialCalc.remainingAmount : totals.total,
                      settings.currency
                    )}
                  </span>
                </div>
                {customerDebtStatus.willExceed && (
                  <div
                    role="alert"
                    className="bg-red-50 border-2 border-red-600 text-red-800 rounded-lg p-3 text-xs font-bold"
                  >
                    مرفوض: الزبون بلغ أو سيتجاوز الحد الأقصى للدين ({formatCurrency(customerDebtStatus.maxLimit, settings.currency)}).
                  </div>
                )}
              </div>
            )}

            {feedback?.type === 'error' && (
              <div
                role="alert"
                className="bg-red-50 border border-red-300 text-red-800 rounded-lg px-3 py-2 text-xs font-bold"
              >
                {feedback.text}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="px-4 py-2.5 bg-white border border-[#D5C9BC] text-[#623E2A] text-sm font-semibold rounded-lg"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirmPayment()}
                className="px-6 py-2.5 bg-[#623E2A] text-white text-sm font-bold rounded-lg hover:bg-[#4E3020] disabled:opacity-60 transition-colors"
              >
                {submitting ? 'جاري الحفظ...' : 'تأكيد وإتمام البيع'}
              </button>
            </div>
          </div>
        </div>
      )}

      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={handleBarcodeLookup}
      />

      <InvoicePrintModal
        isOpen={Boolean(printModalSale)}
        onClose={() => setPrintModalSale(null)}
        sale={printModalSale}
        settings={settings}
      />
    </div>
  );
}
