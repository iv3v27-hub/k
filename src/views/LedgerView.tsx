import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  BookOpen,
  Edit3,
  History,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { LedgerEntry, LedgerPayment } from '../types/erp';
import {
  calculateLedgerSummary,
  formatCurrency,
  formatNowDateTime,
} from '../utils/calculations';

export function LedgerView() {
  const {
    ledgerEntries,
    settings,
    saveLedgerEntry,
    payLedgerEntry,
    fetchLedgerPayments,
    deleteLedgerEntry,
  } = useErp();

  const [nowClock, setNowClock] = useState(() => formatNowDateTime());
  const [editingEntry, setEditingEntry] = useState<LedgerEntry | null>(null);

  const [entityName, setEntityName] = useState('');
  const [amount, setAmount] = useState('');
  const [personName, setPersonName] = useState('');
  const [phone, setPhone] = useState('');
  const [entryType, setEntryType] = useState<'wholesale' | 'expense'>('wholesale');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const [payModalEntry, setPayModalEntry] = useState<LedgerEntry | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payNote, setPayNote] = useState('');

  const [historyEntry, setHistoryEntry] = useState<LedgerEntry | null>(null);
  const [historyItems, setHistoryItems] = useState<LedgerPayment[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNowClock(formatNowDateTime()), 1000);
    return () => clearInterval(id);
  }, []);

  const summary = useMemo(() => calculateLedgerSummary(ledgerEntries), [ledgerEntries]);

  const resetForm = () => {
    setEditingEntry(null);
    setEntityName('');
    setAmount('');
    setPersonName('');
    setPhone('');
    setEntryType('wholesale');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entityName.trim()) {
      setFeedback({ type: 'error', text: 'يرجى إدخال اسم الخرج أو الجهة.' });
      return;
    }
    const amt = Math.max(0, Number(amount) || 0);
    try {
      setSaving(true);
      await saveLedgerEntry(
        {
          entityName: entityName.trim(),
          amount: amt,
          personName: personName.trim(),
          phone: phone.trim(),
          type: entryType,
          dateStr: nowClock.dateStr,
          timeStr: nowClock.timeStr,
        },
        editingEntry || undefined
      );
      setFeedback({
        type: 'success',
        text: editingEntry ? 'تم تعديل العملية بنجاح.' : 'تم تسجيل العملية وتفريغ النموذج.',
      });
      resetForm();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر حفظ العملية.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (entry: LedgerEntry) => {
    setEditingEntry(entry);
    setEntityName(entry.entityName);
    setAmount(String(entry.amount));
    setPersonName(entry.personName);
    setPhone(entry.phone);
    setEntryType(entry.type);
    setFeedback(null);
  };

  const handleConfirmPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalEntry) return;
    const amt = Number(payAmount) || 0;
    if (amt <= 0 || amt > payModalEntry.remainingAmount) {
      setFeedback({
        type: 'error',
        text: 'المبلغ المدفوع يجب أن يكون أكبر من 0 ولا يتجاوز المبلغ المتبقي.',
      });
      return;
    }
    await payLedgerEntry(payModalEntry, amt, payNote);
    setPayModalEntry(null);
    setPayAmount('');
    setPayNote('');
    setFeedback({ type: 'success', text: 'تم تسجيل السداد وتحديث المتبقي تلقائياً.' });
  };

  const openHistory = async (entry: LedgerEntry) => {
    setHistoryEntry(entry);
    setLoadingHistory(true);
    try {
      const list = await fetchLedgerPayments(entry.id);
      setHistoryItems(list);
    } finally {
      setLoadingHistory(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Totals strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#6E594D]">إجمالي ديون الجملة</p>
          <p className="text-xl font-bold text-[#623E2A] tabular-nums">
            {formatCurrency(summary.wholesaleTotal, settings.currency)}
          </p>
        </div>
        <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#6E594D]">إجمالي الخرج (المصروفات)</p>
          <p className="text-xl font-bold text-[#623E2A] tabular-nums">
            {formatCurrency(summary.expenseTotal, settings.currency)}
          </p>
        </div>
        <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#6E594D]">إجمالي المبالغ المتبقية</p>
          <p className="text-xl font-bold text-red-700 tabular-nums">
            {formatCurrency(summary.totalRemaining, settings.currency)}
          </p>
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

      {/* 50/50 Split Screen */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {/* النصف الأيمن: إضافة عملية جديدة */}
        <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5">
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
              <h2 className="text-lg font-bold text-[#623E2A]">
                {editingEntry ? 'تعديل عملية في الدفتر' : 'إضافة عملية جديدة'}
              </h2>
              {editingEntry && (
                <button type="button" onClick={resetForm} className="text-xs text-[#623E2A] underline">
                  إلغاء التعديل
                </button>
              )}
            </div>

            {/* 1. اسم الخرج أو الجهة */}
            <div className="space-y-1">
              <label htmlFor="ledger-entity" className="block text-sm font-semibold text-[#623E2A]">
                1. اسم الخرج أو الجهة
              </label>
              <input
                id="ledger-entity"
                type="text"
                value={entityName}
                onChange={(e) => setEntityName(e.target.value)}
                placeholder="مثال: شركة التوريد / فاتورة كهرباء"
                className="w-full px-3 py-2.5 rounded-lg text-sm"
                required
              />
            </div>

            {/* 2. السعر أو المبلغ */}
            <div className="space-y-1">
              <label htmlFor="ledger-amount" className="block text-sm font-semibold text-[#623E2A]">
                2. السعر أو المبلغ
              </label>
              <input
                id="ledger-amount"
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums"
                required
              />
            </div>

            {/* 3. التاريخ والوقت تلقائياً */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="ledger-date" className="block text-sm font-semibold text-[#623E2A]">
                  3. التاريخ (تلقائي)
                </label>
                <input
                  id="ledger-date"
                  type="text"
                  readOnly
                  value={nowClock.dateStr}
                  className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums bg-[#F4EFE9]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ledger-time" className="block text-sm font-semibold text-[#623E2A]">
                  الوقت (تلقائي)
                </label>
                <input
                  id="ledger-time"
                  type="text"
                  readOnly
                  value={nowClock.timeStr}
                  className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums bg-[#F4EFE9]"
                />
              </div>
            </div>

            {/* 4. مربع الاسم & 5. مربع الرقم */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="ledger-person" className="block text-sm font-semibold text-[#623E2A]">
                  4. الاسم
                </label>
                <input
                  id="ledger-person"
                  type="text"
                  value={personName}
                  onChange={(e) => setPersonName(e.target.value)}
                  placeholder="اسم المسؤول أو المندوب"
                  className="w-full px-3 py-2.5 rounded-lg text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ledger-phone" className="block text-sm font-semibold text-[#623E2A]">
                  5. الرقم
                </label>
                <input
                  id="ledger-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="05XXXXXXXX"
                  className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums"
                />
              </div>
            </div>

            {/* 6. نوع العملية: جملة / خرج */}
            <div className="space-y-1.5">
              <span className="block text-sm font-semibold text-[#623E2A]">6. نوع العملية</span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setEntryType('wholesale')}
                  className={`py-2.5 rounded-lg text-sm font-bold border transition-colors ${
                    entryType === 'wholesale'
                      ? 'bg-[#623E2A] text-white border-[#623E2A]'
                      : 'bg-white text-[#623E2A] border-[#D5C9BC] hover:bg-[#EFEBE5]'
                  }`}
                >
                  جملة
                </button>
                <button
                  type="button"
                  onClick={() => setEntryType('expense')}
                  className={`py-2.5 rounded-lg text-sm font-bold border transition-colors ${
                    entryType === 'expense'
                      ? 'bg-[#623E2A] text-white border-[#623E2A]'
                      : 'bg-white text-[#623E2A] border-[#D5C9BC] hover:bg-[#EFEBE5]'
                  }`}
                >
                  خرج
                </button>
              </div>
            </div>

            {/* 7. زر حفظ */}
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#623E2A] text-white text-sm font-bold rounded-xl hover:bg-[#4E3020] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Save className="w-5 h-5" />
              {saving ? 'جاري الحفظ...' : editingEntry ? 'حفظ التعديلات' : 'حفظ'}
            </button>
          </form>
        </section>

        {/* النصف الأيسر: العمليات المحفوظة */}
        <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
            <h2 className="text-lg font-bold text-[#623E2A]">العمليات المحفوظة</h2>
            <span className="text-xs font-semibold text-[#6E594D] tabular-nums">
              {ledgerEntries.length} عملية
            </span>
          </div>

          {ledgerEntries.length === 0 ? (
            <div className="bg-white border border-[#D5C9BC] rounded-xl p-10 text-center space-y-2">
              <BookOpen className="w-10 h-10 text-[#CBBFB3] mx-auto" />
              <p className="text-sm font-semibold text-[#623E2A]">لا توجد عمليات مسجلة بعد</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[650px] overflow-y-auto">
              {ledgerEntries.map((entry) => (
                <article
                  key={entry.id}
                  className="bg-white border border-[#D5C9BC] rounded-xl p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EAE2D8] pb-2">
                    <div>
                      <h3 className="font-bold text-base text-[#623E2A]">{entry.entityName}</h3>
                      <p className="text-xs text-[#6E594D]">
                        النوع: <strong className="text-[#2C1C14]">{entry.type === 'wholesale' ? 'جملة' : 'خرج'}</strong>
                        {' · '}الاسم: {entry.personName || '-'}
                        {' · '}الرقم: <span className="tabular-nums">{entry.phone || '-'}</span>
                      </p>
                    </div>
                    <div className="text-left text-xs text-[#6E594D] tabular-nums">
                      <p>{entry.dateStr}</p>
                      <p>{entry.timeStr}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-[#FAF7F2] border border-[#EAE2D8] rounded-lg p-3 text-center">
                    <div>
                      <p className="text-[11px] text-[#6E594D]">المبلغ الإجمالي</p>
                      <p className="text-sm font-bold text-[#623E2A] tabular-nums">
                        {formatCurrency(entry.amount, settings.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#6E594D]">المبلغ المسدد</p>
                      <p className="text-sm font-bold text-emerald-700 tabular-nums">
                        {formatCurrency(entry.paidAmount, settings.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#6E594D]">المبلغ المتبقي</p>
                      <p className="text-sm font-bold text-red-700 tabular-nums">
                        {formatCurrency(entry.remainingAmount, settings.currency)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(entry)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg hover:bg-[#4E3020]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        تعديل
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteLedgerEntry(entry)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-700 text-white text-xs font-semibold rounded-lg hover:bg-red-800"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        حذف
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {entry.remainingAmount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayModalEntry(entry);
                            setPayAmount(String(entry.remainingAmount));
                            setPayNote('');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg hover:bg-[#4E3020]"
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          تسديد كلي / جزئي
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void openHistory(entry)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#EFEBE5] text-[#623E2A] border border-[#D5C9BC] text-xs font-semibold rounded-lg hover:bg-[#E5DDD2]"
                      >
                        <History className="w-3.5 h-3.5" />
                        سجل السداد
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Modal: تسديد مبلغ */}
      {payModalEntry && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={(e) => void handleConfirmPay(e)}
            className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
              <h3 className="font-bold text-[#623E2A]">تسديد: {payModalEntry.entityName}</h3>
              <button type="button" onClick={() => setPayModalEntry(null)} aria-label="إغلاق">
                <X className="w-5 h-5 text-[#623E2A]" />
              </button>
            </div>
            <div className="bg-white border border-[#D5C9BC] rounded-lg p-3 text-sm flex justify-between">
              <span className="text-[#6E594D]">المتبقي:</span>
              <span className="font-bold text-red-700 tabular-nums">
                {formatCurrency(payModalEntry.remainingAmount, settings.currency)}
              </span>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">المبلغ المسدد</label>
                <input
                  type="number"
                  min="0.01"
                  max={payModalEntry.remainingAmount}
                  step="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm font-bold tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">ملاحظة</label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="مثال: حوالة بنكية"
                  className="w-full px-3 py-2 rounded-lg text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayModalEntry(null)}
                className="px-4 py-2 bg-white border border-[#D5C9BC] text-[#623E2A] text-sm rounded-lg"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#623E2A] text-white text-sm font-semibold rounded-lg"
              >
                تأكيد السداد
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: سجل سداد الدفتر */}
      {historyEntry && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
              <h3 className="font-bold text-[#623E2A]">سجل سداد: {historyEntry.entityName}</h3>
              <button type="button" onClick={() => setHistoryEntry(null)} aria-label="إغلاق">
                <X className="w-5 h-5 text-[#623E2A]" />
              </button>
            </div>
            {loadingHistory ? (
              <p className="text-sm text-[#6E594D] py-6 text-center">جاري التحميل...</p>
            ) : historyItems.length === 0 ? (
              <p className="text-sm text-[#6E594D] py-6 text-center">لا توجد دفعات مسجلة بعد.</p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {historyItems.map((p) => (
                  <div
                    key={p.id}
                    className="bg-white border border-[#D5C9BC] rounded-lg p-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#623E2A] tabular-nums">
                        {formatCurrency(p.amount, settings.currency)}
                      </p>
                      <p className="text-[#6E594D]">{p.note || 'دفعة سداد'}</p>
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
    </div>
  );
}
