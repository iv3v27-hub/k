import React, { useMemo } from 'react';
import { ArrowRight, BarChart3, TrendingUp } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { calculateAnalytics, formatCurrency } from '../utils/calculations';

export function AnalyticsView({ onBackToData }: { onBackToData: () => void }) {
  const { sales, ledgerEntries, workers, customerDebts, settings, hasPermission } = useErp();

  const canViewProfit = hasPermission('profitLoss');

  const stats = useMemo(
    () => calculateAnalytics(sales, ledgerEntries, workers, customerDebts),
    [sales, ledgerEntries, workers, customerDebts]
  );

  const maxChartVal = useMemo(() => {
    const m = Math.max(...stats.dailyChartSeries.map((d) => Math.max(d.sales, d.profit, 0)), 1);
    return m;
  }, [stats.dailyChartSeries]);

  return (
    <div className="space-y-5">
      <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[#623E2A]">
          <BarChart3 className="w-6 h-6" />
          <div>
            <h2 className="text-lg font-bold">التحليل البياني والأرباح والخسائر</h2>
            <p className="text-xs text-[#6E594D]">
              ملخص الأداء المالي والمبيعات والأرباح والمصروفات والديون
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBackToData}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#623E2A] text-white text-sm font-semibold rounded-lg hover:bg-[#4E3020] transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
          العودة إلى صفحة البيانات
        </button>
      </div>

      {/* 1. المبيعات اليومية / 2. الأسبوعية / 3. الشهرية / 7. إجمالي المبيعات */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#6E594D]">1. المبيعات اليومية</p>
          <p className="text-xl font-bold text-[#623E2A] tabular-nums">
            {formatCurrency(stats.dailySales, settings.currency)}
          </p>
        </div>
        <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#6E594D]">2. المبيعات الأسبوعية</p>
          <p className="text-xl font-bold text-[#623E2A] tabular-nums">
            {formatCurrency(stats.weeklySales, settings.currency)}
          </p>
        </div>
        <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#6E594D]">3. المبيعات الشهرية</p>
          <p className="text-xl font-bold text-[#623E2A] tabular-nums">
            {formatCurrency(stats.monthlySales, settings.currency)}
          </p>
        </div>
        <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#6E594D]">7. إجمالي المبيعات</p>
          <p className="text-xl font-bold text-[#623E2A] tabular-nums">
            {formatCurrency(stats.totalSales, settings.currency)}
          </p>
        </div>
      </div>

      {/* الأرباح والمصروفات ورواتب العمال وصافي الربح والديون */}
      {canViewProfit ? (
        <section className="space-y-3" aria-label="ملخص الأرباح والمصروفات ورواتب العمال">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-1">
              <p className="text-xs text-[#6E594D]">إجمالي الأرباح (قبل المصروفات والرواتب)</p>
              <p
                data-testid="analytics-gross-profit"
                className="text-lg font-bold text-emerald-700 tabular-nums"
              >
                {formatCurrency(stats.totalGrossProfit, settings.currency)}
              </p>
            </div>
            <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-1">
              <p className="text-xs text-[#6E594D]">مصروفات الدفتر (الخرج)</p>
              <p
                data-testid="analytics-ledger-expenses"
                className="text-lg font-bold text-red-700 tabular-nums"
              >
                {formatCurrency(stats.ledgerExpenses, settings.currency)}
              </p>
            </div>
            <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-1">
              <p className="text-xs text-[#6E594D]">رواتب العمال المدفوعة (مربوطة تلقائياً)</p>
              <p
                data-testid="analytics-workers-salaries"
                className="text-lg font-bold text-red-700 tabular-nums"
              >
                {formatCurrency(stats.workersSalariesPaid, settings.currency)}
              </p>
            </div>
            <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-1">
              <p className="text-xs text-[#6E594D]">إجمالي المصروفات والرواتب</p>
              <p
                data-testid="analytics-total-expenses"
                className="text-lg font-bold text-red-700 tabular-nums"
              >
                {formatCurrency(stats.totalExpenses, settings.currency)}
              </p>
            </div>
            <div className="bg-[#FAF7F2] border-2 border-[#623E2A] rounded-xl p-4 space-y-1">
              <p className="text-xs font-semibold text-[#623E2A]">صافي الربح (بعد خصم المصروفات والرواتب)</p>
              <p
                data-testid="analytics-net-profit"
                className={`text-xl font-bold tabular-nums ${
                  stats.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {formatCurrency(stats.netProfit, settings.currency)}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-1">
                <p className="text-xs text-[#6E594D]">نسبة الربح</p>
                <p
                  dir="ltr"
                  className={`text-lg font-bold tabular-nums text-right ${
                    stats.profitMarginPercent >= 0 ? 'text-[#623E2A]' : 'text-red-700'
                  }`}
                >
                  {stats.profitMarginPercent}%
                </p>
              </div>
              <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-1">
                <p className="text-xs text-[#6E594D]">ديون الزبائن</p>
                <p className="text-base font-bold text-red-700 tabular-nums">
                  {formatCurrency(stats.totalCustomerDebtsDue, settings.currency)}
                </p>
              </div>
            </div>
          </div>

          <div
            data-testid="analytics-profit-equation"
            className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl px-4 py-3 text-xs sm:text-sm text-[#4A3528] flex flex-wrap items-center gap-x-2 gap-y-1"
          >
            <span className="font-bold text-[#623E2A]">معادلة صافي الأرباح:</span>
            <span className="tabular-nums font-semibold text-emerald-700">
              {formatCurrency(stats.totalGrossProfit, settings.currency)}
            </span>
            <span>(إجمالي الأرباح)</span>
            <span className="font-bold">−</span>
            <span className="tabular-nums font-semibold text-red-700">
              {formatCurrency(stats.ledgerExpenses, settings.currency)}
            </span>
            <span>(مصروفات الخرج)</span>
            <span className="font-bold">−</span>
            <span className="tabular-nums font-semibold text-red-700">
              {formatCurrency(stats.workersSalariesPaid, settings.currency)}
            </span>
            <span>(رواتب العمال المدفوعة)</span>
            <span className="font-bold">=</span>
            <span
              className={`tabular-nums font-bold ${
                stats.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {formatCurrency(stats.netProfit, settings.currency)}
            </span>
          </div>
        </section>
      ) : (
        <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#6E594D]">إجمالي ديون الزبائن المستحقة</p>
          <p className="text-lg font-bold text-red-700 tabular-nums">
            {formatCurrency(stats.totalCustomerDebtsDue, settings.currency)}
          </p>
        </div>
      )}

      {/* 4. رسم بياني يوضح حركة المبيعات + 5. أعلى 10 أصناف مبيعاً */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
            <h3 className="font-bold text-base text-[#623E2A] flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              4. حركة المبيعات والأرباح (آخر 7 أيام)
            </h3>
            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-3 rounded-sm bg-[#623E2A] inline-block" />
                المبيعات
              </span>
              {canViewProfit && (
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-3 rounded-sm bg-[#A67B5B] inline-block" />
                  الربح
                </span>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#D5C9BC] rounded-xl p-4 overflow-x-auto">
            <svg
              viewBox="0 0 640 240"
              className="w-full h-60"
              role="img"
              aria-label="رسم بياني لحركة المبيعات خلال آخر 7 أيام"
            >
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = 200 - ratio * 165;
                return (
                  <line
                    key={ratio}
                    x1="40"
                    y1={y}
                    x2="620"
                    y2={y}
                    stroke="#EAE2D8"
                    strokeDasharray="4 4"
                  />
                );
              })}

              {stats.dailyChartSeries.map((pt, idx) => {
                const groupX = 60 + idx * 80;
                const salesH = Math.max(2, (pt.sales / maxChartVal) * 160);
                const profitH = Math.max(2, (Math.max(0, pt.profit) / maxChartVal) * 160);
                return (
                  <g key={pt.dateStr}>
                    <rect
                      x={groupX}
                      y={200 - salesH}
                      width="22"
                      height={salesH}
                      rx="4"
                      fill="#623E2A"
                    >
                      <title>{`${pt.dateStr} - المبيعات: ${pt.sales}`}</title>
                    </rect>
                    {canViewProfit && (
                      <rect
                        x={groupX + 26}
                        y={200 - profitH}
                        width="22"
                        height={profitH}
                        rx="4"
                        fill="#A67B5B"
                      >
                        <title>{`${pt.dateStr} - الربح: ${pt.profit}`}</title>
                      </rect>
                    )}
                    <text
                      x={groupX + 24}
                      y="222"
                      textAnchor="middle"
                      fontSize="11"
                      fill="#6E594D"
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-5 space-y-4">
          <div className="border-b border-[#D5C9BC] pb-3">
            <h3 className="font-bold text-base text-[#623E2A]">5. أعلى 10 أصناف مبيعاً</h3>
          </div>

          {stats.topProducts.length === 0 ? (
            <div className="bg-white border border-[#D5C9BC] rounded-xl p-8 text-center text-sm text-[#6E594D]">
              لا توجد بيانات مبيعات للأصناف بعد.
            </div>
          ) : (
            <div className="bg-white border border-[#D5C9BC] rounded-xl overflow-hidden">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#EFEBE5] text-[#623E2A] border-b border-[#D5C9BC]">
                    <th className="py-2.5 px-3 text-right">#</th>
                    <th className="py-2.5 px-3 text-right">المنتج</th>
                    <th className="py-2.5 px-3 text-center">الكمية</th>
                    <th className="py-2.5 px-3 text-left">المبيعات</th>
                    {canViewProfit && <th className="py-2.5 px-3 text-left">الربح</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE2D8]">
                  {stats.topProducts.map((item, idx) => (
                    <tr key={item.productId}>
                      <td className="py-2.5 px-3 tabular-nums font-semibold text-[#623E2A]">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-medium">{item.name}</td>
                      <td className="py-2.5 px-3 text-center tabular-nums font-bold">
                        {item.quantitySold}
                      </td>
                      <td className="py-2.5 px-3 text-left tabular-nums">
                        {formatCurrency(item.revenue, settings.currency)}
                      </td>
                      {canViewProfit && (
                        <td className="py-2.5 px-3 text-left tabular-nums text-emerald-700 font-semibold">
                          {formatCurrency(item.profit, settings.currency)}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
