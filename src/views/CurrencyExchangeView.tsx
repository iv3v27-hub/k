import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Edit3,
  Printer,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { CurrencyConversion } from '../types/erp';
import {
  calculateCurrencyExchangeSummary,
  formatNowDateTime,
} from '../utils/calculations';

const COMMON_CURRENCIES = [
  'ريال سعودي',
  'دولار أمريكي',
  'يورو',
  'درهم إماراتي',
  'دينار كويتي',
  'ريال عماني',
  'ريال قطري',
  'جنيه مصري',
  'ريال يمني',
];

export function CurrencyExchangeView() {
  const {
    settings,
    currencyConversions,
    saveCurrencyConversion,
    updateCurrencyConversion,
    deleteCurrencyConversion,
  } = useErp();

  const [fromAmountStr, setFromAmountStr] = useState('');
  const [fromCurrency, setFromCurrency] = useState('دولار أمريكي');
  const [toAmountStr, setToAmountStr] = useState('');
  const [toCurrency, setToCurrency] = useState('ريال سعودي');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [lastSavedId, setLastSavedId] = useState<string | null>(null);
  const [nowClock, setNowClock] = useState(() => formatNowDateTime());
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );
  const [printTarget, setPrintTarget] = useState<CurrencyConversion | null>(null);

  useEffect(() => {
    const id = setInterval(() => {
      setNowClock(formatNowDateTime());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const summary = useMemo(
    () => calculateCurrencyExchangeSummary(currencyConversions),
    [currencyConversions]
  );

  const filteredConversions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return currencyConversions;
    return currencyConversions.filter(
      (c) =>
        c.fromCurrency.toLowerCase().includes(q) ||
        c.toCurrency.toLowerCase().includes(q) ||
        c.dateStr.includes(q)
    );
  }, [currencyConversions, search]);

  const startEditingConversion = (conv: CurrencyConversion) => {
    setFeedback(null);
    setEditingId(conv.id);
    setFromAmountStr(String(conv.fromAmount));
    setFromCurrency(conv.fromCurrency);
    setToAmountStr(String(conv.toAmount));
    setToCurrency(conv.toCurrency);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setFromAmountStr('');
    setToAmountStr('');
  };

  const buildDraftConversion = (): CurrencyConversion | null => {
    const fromAmt = Number(fromAmountStr);
    const toAmt = Number(toAmountStr);
    if (!Number.isFinite(fromAmt) || fromAmt <= 0) {
      setFeedback({ type: 'error', text: 'يرجى كتابة السعر الأول بشكل صحيح (أكبر من صفر).' });
      return null;
    }
    if (!fromCurrency.trim()) {
      setFeedback({ type: 'error', text: 'يرجى كتابة اسم العملة الأولى.' });
      return null;
    }
    if (!Number.isFinite(toAmt) || toAmt <= 0) {
      setFeedback({ type: 'error', text: 'يرجى كتابة السعر الثاني بشكل صحيح (أكبر من صفر).' });
      return null;
    }
    if (!toCurrency.trim()) {
      setFeedback({ type: 'error', text: 'يرجى كتابة اسم العملة الثانية.' });
      return null;
    }

    return {
      id: editingId || 'draft-print',
      fromAmount: fromAmt,
      fromCurrency: fromCurrency.trim(),
      toAmount: toAmt,
      toCurrency: toCurrency.trim(),
      dateStr: nowClock.dateStr,
      timeStr: nowClock.timeStr,
      createdBy: 'owner',
    };
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const draft = buildDraftConversion();
    if (!draft) return;

    if (editingId) {
      await updateCurrencyConversion(editingId, {
        fromAmount: draft.fromAmount,
        fromCurrency: draft.fromCurrency,
        toAmount: draft.toAmount,
        toCurrency: draft.toCurrency,
        dateStr: draft.dateStr,
        timeStr: draft.timeStr,
      });
      setLastSavedId(editingId);
      setEditingId(null);
      setFromAmountStr('');
      setToAmountStr('');
      setFeedback({ type: 'success', text: 'تم تعديل عملية تحويل العملة وتحديث الإحصائيات بنجاح.' });
      return;
    }

    const created = await saveCurrencyConversion({
      fromAmount: draft.fromAmount,
      fromCurrency: draft.fromCurrency,
      toAmount: draft.toAmount,
      toCurrency: draft.toCurrency,
      dateStr: draft.dateStr,
      timeStr: draft.timeStr,
    });

    setLastSavedId(created.id);
    setFromAmountStr('');
    setToAmountStr('');
    setFeedback({ type: 'success', text: 'تم حفظ عملية تحويل العملة بنجاح.' });
  };

  const handleQuickEditLatestOrSelected = () => {
    const target =
      (lastSavedId && currencyConversions.find((c) => c.id === lastSavedId)) ||
      currencyConversions[0];
    if (!target) {
      setFeedback({ type: 'error', text: 'لا توجد عملية تحويل محفوظة لتعديلها بعد.' });
      return;
    }
    startEditingConversion(target);
  };

  const handlePrintCurrent = () => {
    setFeedback(null);
    if (fromAmountStr.trim() || toAmountStr.trim()) {
      const draft = buildDraftConversion();
      if (draft) {
        setPrintTarget(draft);
      }
      return;
    }
    if (currencyConversions.length > 0) {
      setPrintTarget(currencyConversions[0]);
      return;
    }
    setFeedback({ type: 'error', text: 'أدخل بيانات التحويل أو اختر سجل تحويل للطباعة.' });
  };

  return (
    <div className="space-y-4">
      <datalist id="currency-suggestions">
        {COMMON_CURRENCIES.map((cur) => (
          <option key={cur} value={cur} />
        ))}
      </datalist>

      {/* المربع العلوي الشامل: كم المصروف وكم التحويل وجميع معلومات تحويل العملات */}
      <section
        aria-label="ملخص جميع معلومات تحويل العملات"
        data-testid="currency-summary-box"
        className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D5C9BC] pb-2.5">
          <div className="flex items-center gap-2 text-[#623E2A]">
            <ArrowLeftRight className="w-5 h-5" />
            <h2 className="text-base sm:text-lg font-bold">
              ملخص تحويل العملات والمصروفات والتحويلات
            </h2>
          </div>
          <span className="text-xs font-bold text-[#623E2A] tabular-nums">
            إجمالي العمليات: {summary.totalConversions} عملية
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* 1. كم المصروف (المحوّل منه) */}
          <div className="bg-white border border-[#D5C9BC] rounded-xl p-3 space-y-1.5">
            <p className="text-xs font-bold text-[#623E2A] border-b border-[#EAE2D8] pb-1">
              كم المصروف (إجمالي المبالغ المحوّلة منها)
            </p>
            {summary.spentByCurrency.length === 0 ? (
              <p className="text-xs text-[#6E594D]">لا توجد مبالغ مصروفة مسجلة بعد.</p>
            ) : (
              <ul className="space-y-1 text-xs tabular-nums">
                {summary.spentByCurrency.map((item) => (
                  <li key={item.currency} className="flex items-center justify-between gap-2">
                    <span className="text-[#4A3528] font-medium">
                      {item.currency} ({item.count} عملية)
                    </span>
                    <strong className="text-red-700">
                      {item.totalAmount.toLocaleString('en-US')} {item.currency}
                    </strong>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 2. كم التحويل (المحوّل إليه) */}
          <div className="bg-white border border-[#D5C9BC] rounded-xl p-3 space-y-1.5">
            <p className="text-xs font-bold text-[#623E2A] border-b border-[#EAE2D8] pb-1">
              كم التحويل (إجمالي المبالغ المحوّل إليها)
            </p>
            {summary.receivedByCurrency.length === 0 ? (
              <p className="text-xs text-[#6E594D]">لا توجد تحويلات مستلمة مسجلة بعد.</p>
            ) : (
              <ul className="space-y-1 text-xs tabular-nums">
                {summary.receivedByCurrency.map((item) => (
                  <li key={item.currency} className="flex items-center justify-between gap-2">
                    <span className="text-[#4A3528] font-medium">
                      {item.currency} ({item.count} عملية)
                    </span>
                    <strong className="text-emerald-700">
                      {item.totalAmount.toLocaleString('en-US')} {item.currency}
                    </strong>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 3. جميع معلومات تحويل العملات وأسعار الصرف */}
          <div className="bg-white border border-[#D5C9BC] rounded-xl p-3 space-y-1.5">
            <p className="text-xs font-bold text-[#623E2A] border-b border-[#EAE2D8] pb-1">
              تفاصيل أزواج العملات ومتوسط الصرف
            </p>
            {summary.pairSummaries.length === 0 ? (
              <p className="text-xs text-[#6E594D]">لا توجد تفاصيل تحويل مسجلة بعد.</p>
            ) : (
              <div className="space-y-1.5 text-xs tabular-nums">
                {summary.pairSummaries.map((pair, idx) => (
                  <div
                    key={`${pair.fromCurrency}_${pair.toCurrency}_${idx}`}
                    className="space-y-0.5"
                  >
                    <p className="font-bold text-[#623E2A]">
                      {pair.totalFrom.toLocaleString('en-US')} {pair.fromCurrency} ⇄{' '}
                      {pair.totalTo.toLocaleString('en-US')} {pair.toCurrency}
                    </p>
                    <p className="text-[11px] text-[#6E594D]">
                      {pair.count} عملية · متوسط الصرف: 1 {pair.fromCurrency} = {pair.avgRate}{' '}
                      {pair.toCurrency}
                    </p>
                  </div>
                ))}
                {summary.latestConversion && (
                  <p className="text-[11px] text-[#6E594D] border-t border-[#EAE2D8] pt-1">
                    آخر عملية: {summary.latestConversion.dateStr} ({summary.latestConversion.timeStr})
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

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

      {/* Split Screen 50/50: Right = Entry & Edit Form, Left = Saved Conversions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {/* النصف الأيمن: نموذج تحويل العملات */}
        <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
            <h2 className="text-lg font-bold text-[#623E2A] flex items-center gap-2">
              <ArrowLeftRight className="w-5 h-5" />
              {editingId ? 'تعديل عملية تحويل العملة' : 'تحويل العملات'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={cancelEditing}
                className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
              >
                إلغاء التعديل
              </button>
            )}
          </div>

          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            {/* الصف الأول: السعر + العملة */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="conv-from-amount"
                  className="block text-sm font-semibold text-[#623E2A]"
                >
                  السعر (من)
                </label>
                <input
                  id="conv-from-amount"
                  type="number"
                  min="0"
                  step="any"
                  value={fromAmountStr}
                  onChange={(e) => setFromAmountStr(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2.5 rounded-lg text-sm font-bold tabular-nums"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="conv-from-currency"
                  className="block text-sm font-semibold text-[#623E2A]"
                >
                  العملة
                </label>
                <input
                  id="conv-from-currency"
                  type="text"
                  list="currency-suggestions"
                  value={fromCurrency}
                  onChange={(e) => setFromCurrency(e.target.value)}
                  placeholder="مثال: دولار أمريكي"
                  className="w-full px-3 py-2.5 rounded-lg text-sm"
                  required
                />
              </div>
            </div>

            {/* الصف الثاني: السعر + العملة */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="conv-to-amount"
                  className="block text-sm font-semibold text-[#623E2A]"
                >
                  السعر (إلى)
                </label>
                <input
                  id="conv-to-amount"
                  type="number"
                  min="0"
                  step="any"
                  value={toAmountStr}
                  onChange={(e) => setToAmountStr(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2.5 rounded-lg text-sm font-bold tabular-nums"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="conv-to-currency"
                  className="block text-sm font-semibold text-[#623E2A]"
                >
                  العملة
                </label>
                <input
                  id="conv-to-currency"
                  type="text"
                  list="currency-suggestions"
                  value={toCurrency}
                  onChange={(e) => setToCurrency(e.target.value)}
                  placeholder="مثال: ريال سعودي"
                  className="w-full px-3 py-2.5 rounded-lg text-sm"
                  required
                />
              </div>
            </div>

            {/* الصف الثالث: التاريخ مع الوقت */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="conv-date" className="block text-sm font-semibold text-[#623E2A]">
                  التاريخ
                </label>
                <input
                  id="conv-date"
                  type="text"
                  readOnly
                  value={nowClock.dateStr}
                  className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums bg-[#F4EFE9]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="conv-time" className="block text-sm font-semibold text-[#623E2A]">
                  الوقت
                </label>
                <input
                  id="conv-time"
                  type="text"
                  readOnly
                  value={nowClock.timeStr}
                  className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums bg-[#F4EFE9]"
                />
              </div>
            </div>

            {/* الصف الرابع: طباعة وحفظ وتعديل */}
            <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-[#D5C9BC]">
              <button
                type="button"
                onClick={handlePrintCurrent}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-3 bg-[#623E2A] text-white text-sm font-bold rounded-xl hover:bg-[#4E3020] transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4 shrink-0" />
                طباعة
              </button>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-3 bg-[#623E2A] text-white text-sm font-bold rounded-xl hover:bg-[#4E3020] transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4 shrink-0" />
                {editingId ? 'حفظ التعديل' : 'حفظ'}
              </button>
              <button
                type="button"
                onClick={editingId ? cancelEditing : handleQuickEditLatestOrSelected}
                data-testid="currency-form-edit-btn"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-3 bg-[#623E2A] text-white text-sm font-bold rounded-xl hover:bg-[#4E3020] transition-colors cursor-pointer"
              >
                <Edit3 className="w-4 h-4 shrink-0" />
                {editingId ? 'إلغاء' : 'تعديل'}
              </button>
            </div>
          </form>
        </section>

        {/* النصف الأيسر: سجل التحويلات المحفوظة */}
        <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
            <h2 className="text-lg font-bold text-[#623E2A]">التحويلات المحفوظة</h2>
            <span className="text-xs font-semibold text-[#6E594D] tabular-nums">
              {currencyConversions.length} عملية
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#6E594D] absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="بحث في تحويلات العملات"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث باسم العملة أو التاريخ..."
              className="w-full pr-9 pl-3 py-2.5 rounded-lg text-sm"
            />
          </div>

          {filteredConversions.length === 0 ? (
            <div className="bg-white border border-[#D5C9BC] rounded-xl p-10 text-center space-y-2">
              <ArrowLeftRight className="w-10 h-10 text-[#CBBFB3] mx-auto" />
              <p className="text-sm font-semibold text-[#623E2A]">لا توجد عمليات تحويل محفوظة</p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto">
              {filteredConversions.map((conv) => {
                const isBeingEdited = editingId === conv.id;
                const unitRate =
                  conv.fromAmount > 0
                    ? Math.round((conv.toAmount / conv.fromAmount) * 10000) / 10000
                    : 0;
                return (
                  <article
                    key={conv.id}
                    className={`rounded-xl p-3.5 space-y-2.5 border ${
                      isBeingEdited
                        ? 'bg-[#FAF3EB] border-2 border-[#623E2A]'
                        : 'bg-white border-[#D5C9BC]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-bold text-[#623E2A] tabular-nums">
                        <span>
                          {conv.fromAmount.toLocaleString('en-US')} {conv.fromCurrency}
                        </span>
                        <span className="mx-2 text-[#6E594D]">⇄</span>
                        <span>
                          {conv.toAmount.toLocaleString('en-US')} {conv.toCurrency}
                        </span>
                      </div>
                      <div className="text-xs text-[#6E594D] tabular-nums">
                        {conv.dateStr} · {conv.timeStr}
                      </div>
                    </div>

                    <p className="text-[11px] text-[#6E594D] tabular-nums">
                      سعر الصرف: 1 {conv.fromCurrency} = {unitRate} {conv.toCurrency}
                    </p>

                    <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-[#EAE2D8]">
                      <button
                        type="button"
                        onClick={() => startEditingConversion(conv)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg hover:bg-[#4E3020] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        تعديل
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintTarget(conv)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg hover:bg-[#4E3020] cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        طباعة
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (editingId === conv.id) cancelEditing();
                          void deleteCurrencyConversion(conv);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-700 text-white text-xs font-semibold rounded-lg hover:bg-red-800 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        حذف
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Modal: طباعة إيصال تحويل العملة */}
      {printTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3 no-print">
              <h3 className="font-bold text-[#623E2A]">طباعة إيصال تحويل عملة</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg"
                >
                  طباعة
                </button>
                <button type="button" onClick={() => setPrintTarget(null)} aria-label="إغلاق">
                  <X className="w-5 h-5 text-[#623E2A]" />
                </button>
              </div>
            </div>

            <div className="print-area bg-white border border-[#D5C9BC] rounded-lg p-5 space-y-3 text-sm">
              <h4 className="text-lg font-bold text-[#623E2A] text-center">
                {settings.companyName}
              </h4>
              <p className="text-center text-xs text-[#6E594D]">إيصال تحويل عملات</p>
              <div className="border-y border-[#EAE2D8] py-3 space-y-2 text-center tabular-nums">
                <p className="text-base font-bold text-[#623E2A]">
                  {printTarget.fromAmount.toLocaleString('en-US')} {printTarget.fromCurrency}
                </p>
                <p className="text-xs text-[#6E594D]">يعادل / مقابل</p>
                <p className="text-base font-bold text-emerald-700">
                  {printTarget.toAmount.toLocaleString('en-US')} {printTarget.toCurrency}
                </p>
              </div>
              <div className="flex justify-between text-xs text-[#6E594D] tabular-nums">
                <span>التاريخ: {printTarget.dateStr}</span>
                <span>الوقت: {printTarget.timeStr}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
