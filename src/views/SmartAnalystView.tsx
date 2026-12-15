import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CalendarRange,
  Flame,
  Percent,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  calculateAnalytics,
  calculateSmartFinancialAnalysis,
  formatCurrency,
} from '../utils/calculations';

export function SmartAnalystView() {
  const { sales, ledgerEntries, workers, customerDebts, settings } = useErp();

  const analytics = useMemo(
    () => calculateAnalytics(sales, ledgerEntries, workers, customerDebts),
    [sales, ledgerEntries, workers, customerDebts]
  );

  const analysis = useMemo(
    () =>
      calculateSmartFinancialAnalysis({
        sales,
        ledgerEntries,
        workers,
        customerDebts,
        maxCustomerDebtLimit: settings.maxCustomerDebtLimit,
      }),
    [sales, ledgerEntries, workers, customerDebts, settings.maxCustomerDebtLimit]
  );

  const TrendIcon =
    analysis.profitTrend === 'falling'
      ? TrendingDown
      : TrendingUp;

  return (
    <div className="space-y-5">
      <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-[#623E2A]">
          <div className="w-10 h-10 rounded-xl bg-[#623E2A] text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">المحلل المالي الذكي</h2>
            <p className="text-xs text-[#6E594D]">
              تحليل فوري لحركة الأرباح والمصروفات والديون ومقارنة الأداء الشهري
            </p>
          </div>
        </div>

        <div className="text-xs font-semibold text-[#6E594D] tabular-nums">
          صافي الربح الإجمالي:{' '}
          <strong className={analytics.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}>
            {formatCurrency(analytics.netProfit, settings.currency)}
          </strong>
        </div>
      </div>

      {/* Top 3 Questions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. هل الأرباح ترتفع أم تنخفض؟ */}
        <article className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#6E594D]">هل الأرباح ترتفع أم تنخفض؟</span>
            <TrendIcon
              className={`w-5 h-5 ${
                analysis.profitTrend === 'rising'
                  ? 'text-emerald-700'
                  : analysis.profitTrend === 'falling'
                    ? 'text-red-700'
                    : 'text-[#623E2A]'
              }`}
            />
          </div>
          <p
            className={`text-lg font-bold ${
              analysis.profitTrend === 'rising'
                ? 'text-emerald-700'
                : analysis.profitTrend === 'falling'
                  ? 'text-red-700'
                  : 'text-[#623E2A]'
            }`}
          >
            {analysis.profitTrendHeadline}
          </p>
          <p className="text-xs text-[#4A3528] leading-relaxed">{analysis.profitTrendReason}</p>
        </article>

        {/* 2. ما أكثر المصروفات استنزافاً للمال؟ */}
        <article className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#6E594D]">
              ما أكثر المصروفات استنزافاً للمال؟
            </span>
            <Flame className="w-5 h-5 text-red-700" />
          </div>
          <p className="text-lg font-bold text-[#623E2A]">
            {analysis.highestExpenseDrain.name}
          </p>
          <p className="text-xs text-[#4A3528] tabular-nums leading-relaxed">
            القيمة:{' '}
            <strong className="text-red-700">
              {formatCurrency(analysis.highestExpenseDrain.amount, settings.currency)}
            </strong>{' '}
            ({analysis.highestExpenseDrain.sharePercent}% من إجمالي المصروفات والرواتب)
          </p>
        </article>

        {/* 3. كم تبلغ نسبة الربح؟ */}
        <article className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#6E594D]">كم تبلغ نسبة الربح؟</span>
            <Percent className="w-5 h-5 text-[#623E2A]" />
          </div>
          <p
            className={`text-2xl font-bold tabular-nums ${
              analysis.profitMarginPercent >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {analysis.profitMarginPercent}%
          </p>
          <p className="text-xs text-[#4A3528] tabular-nums leading-relaxed">
            إجمالي المبيعات: {formatCurrency(analytics.totalSales, settings.currency)} · إجمالي
            المصروفات والرواتب: {formatCurrency(analytics.totalExpenses, settings.currency)}
          </p>
        </article>
      </div>

      {/* Bottom 2 Panels: Follow-up Debts + Month Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {/* 4. ما الديون التي تحتاج إلى متابعة؟ */}
        <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
            <h3 className="font-bold text-base text-[#623E2A] flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-700" />
              ما الديون التي تحتاج إلى متابعة؟
            </h3>
            <span className="text-xs text-[#6E594D] tabular-nums">
              {analysis.followUpDebts.length} سجل
            </span>
          </div>

          {analysis.followUpDebts.length === 0 ? (
            <p className="text-sm text-[#6E594D] py-6 text-center bg-white border border-[#D5C9BC] rounded-xl">
              لا توجد ديون مستحقة تحتاج إلى متابعة حالياً.
            </p>
          ) : (
            <div className="space-y-2.5">
              {analysis.followUpDebts.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-xl p-3 border text-xs space-y-1 ${
                    item.isFrozen
                      ? 'bg-red-50 border-red-500'
                      : 'bg-white border-[#D5C9BC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-bold text-sm ${item.isFrozen ? 'text-red-800' : 'text-[#623E2A]'}`}>
                      {item.customerName}
                    </span>
                    <span className="font-bold text-red-700 tabular-nums">
                      {formatCurrency(item.remainingAmount, settings.currency)}
                    </span>
                  </div>
                  <p className="text-[#4A3528] tabular-nums">
                    جوال: {item.customerPhone || '-'} · تاريخ الدين: {item.purchaseDate}
                  </p>
                  <p className={item.isFrozen ? 'text-red-700 font-bold' : 'text-[#6E594D]'}>
                    السبب: {item.reason}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 5. مقارنة أرباح هذا الشهر بالشهر الماضي + تفصيل المصروفات */}
        <div className="space-y-4">
          <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
              <h3 className="font-bold text-base text-[#623E2A] flex items-center gap-2">
                <CalendarRange className="w-5 h-5" />
                مقارنة أرباح هذا الشهر بالشهر الماضي
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="bg-white border border-[#D5C9BC] rounded-xl p-3 space-y-1">
                <p className="text-[11px] text-[#6E594D] tabular-nums">
                  هذا الشهر ({analysis.monthComparison.currentMonthLabel})
                </p>
                <p className="text-base font-bold text-[#623E2A] tabular-nums">
                  {formatCurrency(analysis.monthComparison.currentMonthProfit, settings.currency)}
                </p>
                <p className="text-[11px] text-[#6E594D] tabular-nums">
                  مبيعات: {formatCurrency(analysis.monthComparison.currentMonthSales, settings.currency)}
                </p>
              </div>
              <div className="bg-white border border-[#D5C9BC] rounded-xl p-3 space-y-1">
                <p className="text-[11px] text-[#6E594D] tabular-nums">
                  الشهر الماضي ({analysis.monthComparison.previousMonthLabel})
                </p>
                <p className="text-base font-bold text-[#623E2A] tabular-nums">
                  {formatCurrency(analysis.monthComparison.previousMonthProfit, settings.currency)}
                </p>
                <p className="text-[11px] text-[#6E594D] tabular-nums">
                  مبيعات: {formatCurrency(analysis.monthComparison.previousMonthSales, settings.currency)}
                </p>
              </div>
            </div>

            <div className="bg-white border border-[#D5C9BC] rounded-xl p-3 text-xs text-[#4A3528] leading-relaxed">
              {analysis.monthComparison.summaryText}
            </div>
          </section>

          <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5 space-y-2.5">
            <h3 className="font-bold text-sm text-[#623E2A] border-b border-[#D5C9BC] pb-2">
              ترتيب بنود المصروفات والرواتب حسب الاستنزاف
            </h3>
            {analysis.expenseBreakdown.length === 0 ? (
              <p className="text-xs text-[#6E594D] py-3 text-center">لا توجد مصروفات مسجلة.</p>
            ) : (
              <div className="space-y-2">
                {analysis.expenseBreakdown.map((exp, idx) => (
                  <div
                    key={`${exp.name}_${idx}`}
                    className="bg-white border border-[#D5C9BC] rounded-lg px-3 py-2 flex items-center justify-between text-xs"
                  >
                    <span className="font-semibold text-[#623E2A]">{exp.name}</span>
                    <span className="tabular-nums text-[#4A3528]">
                      <strong>{formatCurrency(exp.amount, settings.currency)}</strong> (
                      {exp.sharePercent}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
