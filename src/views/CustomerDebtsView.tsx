import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Edit3,
  FileText,
  History,
  Lock,
  MessageCircle,
  MessageSquare,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { CustomerDebt, DebtPayment } from '../types/erp';
import {
  buildDebtReminderMessage,
  buildSmsHref,
  buildWhatsAppHref,
  formatCurrency,
  getCustomerDebtLimitStatus,
  round2,
} from '../utils/calculations';

export function CustomerDebtsView() {
  const {
    customerDebts,
    settings,
    settleCustomerDebt,
    fetchDebtPayments,
    updateCustomerDebt,
    deleteCustomerDebt,
    updateMaxCustomerDebtLimit,
  } = useErp();

  const [maxLimitStr, setMaxLimitStr] = useState<string>(
    String(settings.maxCustomerDebtLimit ?? 1000)
  );

  useEffect(() => {
    setMaxLimitStr(String(settings.maxCustomerDebtLimit ?? 0));
  }, [settings.maxCustomerDebtLimit]);

  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const [settleDebt, setSettleDebt] = useState<CustomerDebt | null>(null);
  const [payAmountStr, setPayAmountStr] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'transfer'>('cash');

  const [historyDebt, setHistoryDebt] = useState<CustomerDebt | null>(null);
  const [historyPayments, setHistoryPayments] = useState<DebtPayment[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [editDebt, setEditDebt] = useState<CustomerDebt | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editTotal, setEditTotal] = useState('');

  const [printDebt, setPrintDebt] = useState<CustomerDebt | null>(null);

  const totalRemaining = useMemo(
    () => round2(customerDebts.reduce((sum, d) => sum + Math.max(0, d.remainingAmount), 0)),
    [customerDebts]
  );

  const filteredDebts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customerDebts;
    return customerDebts.filter(
      (d) =>
        d.customerName.toLowerCase().includes(q) ||
        d.customerPhone.toLowerCase().includes(q)
    );
  }, [customerDebts, search]);

  const handleConfirmSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleDebt) return;
    const amt = Number(payAmountStr) || 0;
    try {
      await settleCustomerDebt(settleDebt, amt, payMethod);
      setSettleDebt(null);
      setPayAmountStr('');
      setFeedback({ type: 'success', text: 'تم تسديد الدفعة وتحديث المبلغ المتبقي بنجاح.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر تسجيل عملية التسديد.',
      });
    }
  };

  const handleOpenHistory = async (debt: CustomerDebt) => {
    setHistoryDebt(debt);
    setLoadingHistory(true);
    try {
      const list = await fetchDebtPayments(debt.id);
      setHistoryPayments(list);
    } finally {
      setLoadingHistory(false);
    }
  };

  const openEdit = (debt: CustomerDebt) => {
    setEditDebt(debt);
    setEditName(debt.customerName);
    setEditPhone(debt.customerPhone);
    setEditTotal(String(debt.totalAmount));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDebt) return;
    const totalAmount = Math.max(0, Number(editTotal) || 0);
    const paidAmount = Math.min(editDebt.paidAmount, totalAmount);
    const remainingAmount = round2(Math.max(0, totalAmount - paidAmount));
    await updateCustomerDebt(editDebt.id, {
      customerName: editName.trim() || editDebt.customerName,
      customerPhone: editPhone.trim(),
      totalAmount,
      paidAmount,
      remainingAmount,
    });
    setEditDebt(null);
    setFeedback({ type: 'success', text: 'تم تحديث بيانات الدين بنجاح.' });
  };

  const handleLimitChange = (val: string) => {
    setMaxLimitStr(val);
    const num = Number(val);
    if (val.trim() === '') {
      void updateMaxCustomerDebtLimit(0);
    } else if (Number.isFinite(num) && num >= 0) {
      void updateMaxCustomerDebtLimit(num);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#623E2A]">ديون الزبائن</h2>
          <p className="text-xs text-[#6E594D]">
            إدارة الديون المستحقة، الحد الأقصى لتجميد الحساب، والتذكير عبر واتساب العادي والرسائل النصية (SMS)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-white border border-[#D5C9BC] rounded-xl px-3 py-2 flex items-center gap-2">
            <label
              htmlFor="max-customer-debt-limit"
              className="text-xs font-bold text-[#623E2A] whitespace-nowrap"
            >
              الحد الأقصى للدين:
            </label>
            <input
              id="max-customer-debt-limit"
              data-testid="max-debt-limit-input"
              type="number"
              min="0"
              step="10"
              value={maxLimitStr}
              onChange={(e) => handleLimitChange(e.target.value)}
              placeholder="0 = بدون حد"
              className="w-24 px-2 py-1 rounded-lg text-sm font-bold text-[#623E2A] tabular-nums text-center border border-[#D5C9BC] bg-[#FAF7F2]"
            />
            <span className="text-[11px] text-[#6E594D]">{settings.currency}</span>
          </div>

          <div className="bg-white border border-[#D5C9BC] rounded-xl px-4 py-2 text-center">
            <p className="text-[11px] text-[#6E594D]">إجمالي الديون المتبقية</p>
            <p className="text-lg font-bold text-red-700 tabular-nums">
              {formatCurrency(totalRemaining, settings.currency)}
            </p>
          </div>
        </div>
      </div>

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

      <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-5 space-y-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#6E594D] absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            aria-label="بحث في ديون الزبائن"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم الزبون أو رقم الجوال..."
            className="w-full pr-9 pl-3 py-2.5 rounded-lg text-sm"
          />
        </div>

        {filteredDebts.length === 0 ? (
          <div className="bg-white border border-[#D5C9BC] rounded-xl p-10 text-center space-y-2">
            <FileText className="w-10 h-10 text-[#CBBFB3] mx-auto" />
            <p className="text-sm font-semibold text-[#623E2A]">لا توجد ديون مسجلة</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredDebts.map((debt) => {
              const reminderMsg = buildDebtReminderMessage(debt.remainingAmount, settings.currency);
              const waHref = buildWhatsAppHref(debt.customerPhone, reminderMsg);
              const smsHref = buildSmsHref(debt.customerPhone, reminderMsg);
              const limitStatus = getCustomerDebtLimitStatus({
                customerDebts,
                customerName: debt.customerName,
                customerPhone: debt.customerPhone,
                maxDebtLimit: settings.maxCustomerDebtLimit,
              });
              const isFrozenCard = limitStatus.isFrozen && debt.remainingAmount > 0;

              return (
                <article
                  key={debt.id}
                  data-frozen={isFrozenCard ? 'true' : 'false'}
                  className={`rounded-xl p-4 space-y-3 transition-colors ${
                    isFrozenCard
                      ? 'bg-red-50 border-2 border-red-600 shadow-sm'
                      : 'bg-white border border-[#D5C9BC]'
                  }`}
                >
                  {isFrozenCard && (
                    <div
                      role="status"
                      className="bg-red-700 text-white rounded-lg px-3 py-2 text-xs font-bold flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Lock className="w-4 h-4 shrink-0" />
                        حساب مجمد — تجاوز أو بلغ الحد الأقصى للدين ({formatCurrency(limitStatus.maxLimit, settings.currency)})
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] tabular-nums">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        إجمالي دين الزبون: {formatCurrency(limitStatus.currentRemaining, settings.currency)}
                      </span>
                    </div>
                  )}

                  <div className={`flex flex-wrap items-start justify-between gap-2 border-b pb-2.5 ${isFrozenCard ? 'border-red-200' : 'border-[#EAE2D8]'}`}>
                    <div>
                      <h3 className={`font-bold text-base ${isFrozenCard ? 'text-red-800' : 'text-[#623E2A]'}`}>
                        {debt.customerName}
                      </h3>
                      <p className="text-xs text-[#6E594D] tabular-nums">
                        رقم الزبون: {debt.customerPhone || '-'}
                      </p>
                    </div>
                    <div className="text-left text-xs text-[#6E594D] tabular-nums">
                      <p>تاريخ الشراء: {debt.purchaseDate}</p>
                      <p>وقت الشراء: {debt.purchaseTime}</p>
                    </div>
                  </div>

                  {debt.items && debt.items.length > 0 && (
                    <div className="text-xs text-[#4A3528] bg-[#FAF7F2] border border-[#EAE2D8] rounded-lg p-2.5">
                      <span className="font-semibold text-[#623E2A]">المشتريات: </span>
                      {debt.items.map((i) => `${i.name} (${i.quantity})`).join(' — ')}
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 bg-[#FAF7F2] border border-[#EAE2D8] rounded-lg p-3 text-center">
                    <div>
                      <p className="text-[11px] text-[#6E594D]">المبلغ الإجمالي</p>
                      <p className="text-sm font-bold text-[#623E2A] tabular-nums">
                        {formatCurrency(debt.totalAmount, settings.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#6E594D]">المبلغ المدفوع</p>
                      <p className="text-sm font-bold text-emerald-700 tabular-nums">
                        {formatCurrency(debt.paidAmount, settings.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#6E594D]">المبلغ المتبقي</p>
                      <p className="text-sm font-bold text-red-700 tabular-nums">
                        {formatCurrency(debt.remainingAmount, settings.currency)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(debt)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg hover:bg-[#4E3020]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        تعديل
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintDebt(debt)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg hover:bg-[#4E3020]"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        طباعة
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteCustomerDebt(debt)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-700 text-white text-xs font-semibold rounded-lg hover:bg-red-800"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        حذف
                      </button>
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="إرسال عبر واتساب العادي"
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg hover:bg-[#4E3020]"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        واتساب
                      </a>
                      <a
                        href={smsHref}
                        title="إرسال رسالة نصية SMS"
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg hover:bg-[#4E3020]"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        رسالة نصية SMS
                      </a>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {debt.remainingAmount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSettleDebt(debt);
                            setPayAmountStr(String(debt.remainingAmount));
                            setPayMethod('cash');
                          }}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 bg-[#623E2A] text-white text-xs font-bold rounded-lg hover:bg-[#4E3020]"
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          تسديد الدين
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleOpenHistory(debt)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#EFEBE5] text-[#623E2A] border border-[#D5C9BC] text-xs font-semibold rounded-lg hover:bg-[#E5DDD2]"
                      >
                        <History className="w-3.5 h-3.5" />
                        سجل التسديد
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal: تسديد الدين كلياً أو جزئياً */}
      {settleDebt && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={(e) => void handleConfirmSettle(e)}
            className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
              <h3 className="font-bold text-[#623E2A]">تسديد دين: {settleDebt.customerName}</h3>
              <button type="button" onClick={() => setSettleDebt(null)} aria-label="إغلاق">
                <X className="w-5 h-5 text-[#623E2A]" />
              </button>
            </div>
            <div className="bg-white border border-[#D5C9BC] rounded-lg p-3 text-sm flex justify-between">
              <span className="text-[#6E594D]">المبلغ المتبقي حالياً:</span>
              <span className="font-bold text-red-700 tabular-nums">
                {formatCurrency(settleDebt.remainingAmount, settings.currency)}
              </span>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">
                  المبلغ المدفوع (كلي أو جزئي)
                </label>
                <input
                  type="number"
                  min="0.01"
                  max={settleDebt.remainingAmount}
                  step="0.01"
                  value={payAmountStr}
                  onChange={(e) => setPayAmountStr(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm font-bold tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">طريقة التسديد</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPayMethod('cash')}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold border ${
                      payMethod === 'cash'
                        ? 'bg-[#623E2A] text-white border-[#623E2A]'
                        : 'bg-white text-[#623E2A] border-[#D5C9BC]'
                    }`}
                  >
                    نقداً (كاش)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayMethod('transfer')}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold border ${
                      payMethod === 'transfer'
                        ? 'bg-[#623E2A] text-white border-[#623E2A]'
                        : 'bg-white text-[#623E2A] border-[#D5C9BC]'
                    }`}
                  >
                    تحويل
                  </button>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSettleDebt(null)}
                className="px-4 py-2 bg-white border border-[#D5C9BC] text-[#623E2A] text-sm rounded-lg"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#623E2A] text-white text-sm font-semibold rounded-lg"
              >
                تأكيد التسديد
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: سجل التسديد */}
      {historyDebt && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
              <h3 className="font-bold text-[#623E2A]">سجل تسديدات: {historyDebt.customerName}</h3>
              <button type="button" onClick={() => setHistoryDebt(null)} aria-label="إغلاق">
                <X className="w-5 h-5 text-[#623E2A]" />
              </button>
            </div>
            {loadingHistory ? (
              <p className="text-sm text-[#6E594D] py-6 text-center">جاري تحميل السجل...</p>
            ) : historyPayments.length === 0 ? (
              <p className="text-sm text-[#6E594D] py-6 text-center">لا توجد عمليات تسديد مسجلة بعد.</p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {historyPayments.map((p) => (
                  <div
                    key={p.id}
                    className="bg-white border border-[#D5C9BC] rounded-lg p-3 flex items-center justify-between text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-[#623E2A] tabular-nums">
                        {formatCurrency(p.amount, settings.currency)}
                      </p>
                      <p className="text-[#6E594D]">
                        الطريقة: {p.method === 'cash' ? 'نقداً (كاش)' : 'تحويل'}
                      </p>
                    </div>
                    <div className="text-left text-[#6E594D] tabular-nums">
                      <p>{p.dateStr}</p>
                      <p>{p.timeStr}</p>
                      <p>{p.actorName}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: تعديل الدين */}
      {editDebt && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={(e) => void handleSaveEdit(e)}
            className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
              <h3 className="font-bold text-[#623E2A]">تعديل بيانات الدين</h3>
              <button type="button" onClick={() => setEditDebt(null)} aria-label="إغلاق">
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
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">المبلغ الإجمالي</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editTotal}
                  onChange={(e) => setEditTotal(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm tabular-nums"
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditDebt(null)}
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

      {/* Modal: طباعة كشف الدين */}
      {printDebt && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3 no-print">
              <h3 className="font-bold text-[#623E2A]">طباعة تفاصيل الدين</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg"
                >
                  طباعة
                </button>
                <button type="button" onClick={() => setPrintDebt(null)} aria-label="إغلاق">
                  <X className="w-5 h-5 text-[#623E2A]" />
                </button>
              </div>
            </div>
            <div className="print-area bg-white border border-[#D5C9BC] rounded-lg p-5 space-y-3 text-sm">
              <h4 className="text-lg font-bold text-[#623E2A] text-center">{settings.companyName}</h4>
              <p className="text-center text-xs text-[#6E594D]">إشعار ذمة مالية لزبون</p>
              <div className="border-y border-[#EAE2D8] py-3 space-y-1">
                <p>اسم الزبون: <strong>{printDebt.customerName}</strong></p>
                <p className="tabular-nums">رقم الزبون: {printDebt.customerPhone || '-'}</p>
                <p className="tabular-nums">تاريخ الشراء: {printDebt.purchaseDate} ({printDebt.purchaseTime})</p>
              </div>
              <div className="space-y-1 tabular-nums">
                <p>الإجمالي: {formatCurrency(printDebt.totalAmount, settings.currency)}</p>
                <p>المدفوع: {formatCurrency(printDebt.paidAmount, settings.currency)}</p>
                <p className="font-bold text-[#623E2A]">
                  المبلغ المتبقي: {formatCurrency(printDebt.remainingAmount, settings.currency)}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
