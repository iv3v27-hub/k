import React, { useEffect, useState } from 'react';
import {
  Banknote,
  Edit3,
  History,
  Save,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { Worker, WorkerSalaryPayment } from '../types/erp';
import {
  calculateWorkerRemaining,
  formatCurrency,
  formatNowDateTime,
} from '../utils/calculations';

export function WorkersView() {
  const {
    workers,
    settings,
    saveWorker,
    payWorkerSalary,
    fetchWorkerPayments,
    deleteWorker,
  } = useErp();

  const [nowClock, setNowClock] = useState(() => formatNowDateTime());
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [salary, setSalary] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const [payModalWorker, setPayModalWorker] = useState<Worker | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payNote, setPayNote] = useState('');

  const [historyWorker, setHistoryWorker] = useState<Worker | null>(null);
  const [historyItems, setHistoryItems] = useState<WorkerSalaryPayment[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNowClock(formatNowDateTime()), 1000);
    return () => clearInterval(id);
  }, []);

  const resetForm = () => {
    setEditingWorker(null);
    setName('');
    setPhone('');
    setSalary('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFeedback({ type: 'error', text: 'يرجى كتابة اسم العامل.' });
      return;
    }
    const baseSalary = Math.max(0, Number(salary) || 0);
    try {
      setSaving(true);
      await saveWorker(
        {
          name: name.trim(),
          phone: phone.trim(),
          baseSalary,
          dateStr: nowClock.dateStr,
          timeStr: nowClock.timeStr,
        },
        editingWorker || undefined
      );
      setFeedback({
        type: 'success',
        text: editingWorker ? 'تم تعديل بيانات العامل.' : 'تم حفظ بيانات العامل وتفريغ النموذج.',
      });
      resetForm();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر حفظ بيانات العامل.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (w: Worker) => {
    setEditingWorker(w);
    setName(w.name);
    setPhone(w.phone);
    setSalary(String(w.baseSalary));
    setFeedback(null);
  };

  const handleConfirmPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalWorker) return;
    const amt = Number(payAmount) || 0;
    if (amt <= 0) {
      setFeedback({ type: 'error', text: 'يرجى إدخال مبلغ صحيح للدفعة.' });
      return;
    }
    await payWorkerSalary(payModalWorker, amt, payNote);
    setPayModalWorker(null);
    setPayAmount('');
    setPayNote('');
    setFeedback({ type: 'success', text: 'تم تسجيل دفعة الراتب وتحديث المتبقي تلقائياً.' });
  };

  const openHistory = async (w: Worker) => {
    setHistoryWorker(w);
    setLoadingHistory(true);
    try {
      const list = await fetchWorkerPayments(w.id);
      setHistoryItems(list);
    } finally {
      setLoadingHistory(false);
    }
  };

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

      {/* 50/50 Split Screen */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {/* النصف الأيمن: إضافة عامل */}
        <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5">
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
              <h2 className="text-lg font-bold text-[#623E2A] flex items-center gap-2">
                <UserPlus className="w-5 h-5" />
                {editingWorker ? 'تعديل بيانات العامل' : 'إضافة عامل'}
              </h2>
              {editingWorker && (
                <button type="button" onClick={resetForm} className="text-xs text-[#623E2A] underline">
                  إلغاء التعديل
                </button>
              )}
            </div>

            {/* 1. التاريخ والوقت تلقائياً */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="worker-date" className="block text-sm font-semibold text-[#623E2A]">
                  1. التاريخ (تلقائي)
                </label>
                <input
                  id="worker-date"
                  type="text"
                  readOnly
                  value={nowClock.dateStr}
                  className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums bg-[#F4EFE9]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="worker-time" className="block text-sm font-semibold text-[#623E2A]">
                  الوقت (تلقائي)
                </label>
                <input
                  id="worker-time"
                  type="text"
                  readOnly
                  value={nowClock.timeStr}
                  className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums bg-[#F4EFE9]"
                />
              </div>
            </div>

            {/* 2. اسم العامل */}
            <div className="space-y-1">
              <label htmlFor="worker-name" className="block text-sm font-semibold text-[#623E2A]">
                2. اسم العامل
              </label>
              <input
                id="worker-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="أدخل اسم العامل"
                className="w-full px-3 py-2.5 rounded-lg text-sm"
                required
              />
            </div>

            {/* 3. رقم العامل */}
            <div className="space-y-1">
              <label htmlFor="worker-phone" className="block text-sm font-semibold text-[#623E2A]">
                3. رقم العامل
              </label>
              <input
                id="worker-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="05XXXXXXXX"
                className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums"
              />
            </div>

            {/* 4. راتبه */}
            <div className="space-y-1">
              <label htmlFor="worker-salary" className="block text-sm font-semibold text-[#623E2A]">
                4. الراتب المستحق
              </label>
              <input
                id="worker-salary"
                type="number"
                min="0"
                step="0.01"
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums"
                required
              />
            </div>

            {/* 5. زر حفظ */}
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#623E2A] text-white text-sm font-bold rounded-xl hover:bg-[#4E3020] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Save className="w-5 h-5" />
              {saving ? 'جاري الحفظ...' : editingWorker ? 'حفظ التعديلات' : 'حفظ'}
            </button>
          </form>
        </section>

        {/* النصف الأيسر: العمال المحفوظون */}
        <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
            <h2 className="text-lg font-bold text-[#623E2A]">العمال المحفوظون</h2>
            <span className="text-xs font-semibold text-[#6E594D] tabular-nums">
              العدد: {workers.length}
            </span>
          </div>

          {workers.length === 0 ? (
            <div className="bg-white border border-[#D5C9BC] rounded-xl p-10 text-center space-y-2">
              <Users className="w-10 h-10 text-[#CBBFB3] mx-auto" />
              <p className="text-sm font-semibold text-[#623E2A]">لا يوجد عمال مسجلون بعد</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[650px] overflow-y-auto">
              {workers.map((w) => {
                const remaining = calculateWorkerRemaining(w.baseSalary, w.totalPaid);
                return (
                  <article
                    key={w.id}
                    className="bg-white border border-[#D5C9BC] rounded-xl p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-base text-[#2C1C14]">{w.name}</h3>
                        <p className="text-xs text-[#6E594D] tabular-nums">
                          الرقم: {w.phone || '-'} · تاريخ التسجيل: {w.dateStr} ({w.timeStr})
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-[#FAF7F2] border border-[#EAE2D8] rounded-lg p-3 text-center">
                      <div>
                        <p className="text-[11px] text-[#6E594D]">الراتب المستحق</p>
                        <p className="text-sm font-bold text-[#623E2A] tabular-nums">
                          {formatCurrency(w.baseSalary, settings.currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#6E594D]">المبلغ المدفوع</p>
                        <p className="text-sm font-bold text-emerald-700 tabular-nums">
                          {formatCurrency(w.totalPaid, settings.currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#6E594D]">الراتب المتبقي</p>
                        <p className="text-sm font-bold text-red-700 tabular-nums">
                          {formatCurrency(remaining, settings.currency)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(w)}
                          aria-label={`تعديل ${w.name}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg hover:bg-[#4E3020]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          تعديل
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteWorker(w)}
                          aria-label={`حذف ${w.name}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-700 text-white text-xs font-semibold rounded-lg hover:bg-red-800"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          حذف
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPayModalWorker(w);
                            setPayAmount('');
                            setPayNote('');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg hover:bg-[#4E3020]"
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          صرف دفعة راتب
                        </button>
                        <button
                          type="button"
                          onClick={() => void openHistory(w)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#EFEBE5] text-[#623E2A] border border-[#D5C9BC] text-xs font-semibold rounded-lg hover:bg-[#E5DDD2]"
                        >
                          <History className="w-3.5 h-3.5" />
                          سجل المدفوعات
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Modal: صرف دفعة راتب */}
      {payModalWorker && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={(e) => void handleConfirmPay(e)}
            className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
              <h3 className="font-bold text-[#623E2A]">صرف دفعة راتب: {payModalWorker.name}</h3>
              <button type="button" onClick={() => setPayModalWorker(null)} aria-label="إغلاق">
                <X className="w-5 h-5 text-[#623E2A]" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">المبلغ المدفوع</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">ملاحظة</label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="مثال: سلفة / راتب شهر"
                  className="w-full px-3 py-2 rounded-lg text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayModalWorker(null)}
                className="px-4 py-2 bg-white border border-[#D5C9BC] text-[#623E2A] text-sm rounded-lg"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#623E2A] text-white text-sm font-semibold rounded-lg"
              >
                تسجيل الدفعة
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: سجل مدفوعات العامل */}
      {historyWorker && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
              <h3 className="font-bold text-[#623E2A]">سجل مدفوعات: {historyWorker.name}</h3>
              <button type="button" onClick={() => setHistoryWorker(null)} aria-label="إغلاق">
                <X className="w-5 h-5 text-[#623E2A]" />
              </button>
            </div>
            {loadingHistory ? (
              <p className="text-sm text-[#6E594D] py-6 text-center">جاري تحميل السجل...</p>
            ) : historyItems.length === 0 ? (
              <p className="text-sm text-[#6E594D] py-6 text-center">لا توجد دفعات رواتب مسجلة بعد.</p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {historyItems.map((p) => (
                  <div
                    key={p.id}
                    className="bg-white border border-[#D5C9BC] rounded-lg p-3 flex items-center justify-between text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-[#623E2A] tabular-nums">
                        {formatCurrency(p.amount, settings.currency)}
                      </p>
                      <p className="text-[#6E594D]">{p.note || 'دفعة راتب'}</p>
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
