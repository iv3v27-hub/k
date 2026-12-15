import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Bot,
  Building2,
  CreditCard,
  Database,
  FileSpreadsheet,
  Home,
  Menu,
  Package,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { AppSection } from '../types/erp';
import { formatCurrency, formatNowDateTime } from '../utils/calculations';
import { prepareExcelExportData } from '../utils/excelExport';
import { AdminView } from '../views/AdminView';
import { AnalyticsView } from '../views/AnalyticsView';
import { CashierView } from '../views/CashierView';
import { CurrencyExchangeView } from '../views/CurrencyExchangeView';
import { CustomerDebtsView } from '../views/CustomerDebtsView';
import { DataView } from '../views/DataView';
import { HomeView } from '../views/HomeView';
import { InventoryView } from '../views/InventoryView';
import { LedgerView } from '../views/LedgerView';
import { SmartAnalystView } from '../views/SmartAnalystView';
import { TasksRemindersView } from '../views/TasksRemindersView';
import { WorkersView } from '../views/WorkersView';

export function AppShell() {
  const {
    currentUser,
    settings,
    sales,
    hasPermission,
    updateFooterQuickNumber,
    exportAndArchiveSales,
  } = useErp();

  const navItems = useMemo(() => {
    const items: Array<{
      id: AppSection;
      label: string;
      icon: React.ReactNode;
      allowed: boolean;
    }> = [
      {
        id: 'cashier',
        label: 'الكاشير (المبيعات)',
        icon: <ShoppingCart className="w-4 h-4 shrink-0" />,
        allowed: hasPermission('cashier'),
      },
      {
        id: 'inventory',
        label: 'الأصناف والمخزون',
        icon: <Package className="w-4 h-4 shrink-0" />,
        allowed: hasPermission('inventory'),
      },
      {
        id: 'workers',
        label: 'رواتب العمال',
        icon: <Users className="w-4 h-4 shrink-0" />,
        allowed: hasPermission('workers'),
      },
      {
        id: 'data',
        label: 'البيانات والتحليل',
        icon: <Database className="w-4 h-4 shrink-0" />,
        allowed:
          hasPermission('cashier') ||
          hasPermission('analytics') ||
          hasPermission('profitLoss') ||
          hasPermission('excelExport'),
      },
      {
        id: 'debts',
        label: 'ديون الزبائن',
        icon: <CreditCard className="w-4 h-4 shrink-0" />,
        allowed: hasPermission('customerDebts'),
      },
      {
        id: 'ledger',
        label: 'دفتر الجملة والخرج',
        icon: <BookOpen className="w-4 h-4 shrink-0" />,
        allowed: hasPermission('ledger'),
      },
      {
        id: 'currency',
        label: 'تحويل العملات',
        icon: <ArrowLeftRight className="w-4 h-4 shrink-0" />,
        allowed: true,
      },
      {
        id: 'smartAnalyst',
        label: 'المحلل المالي الذكي',
        icon: <Sparkles className="w-4 h-4 shrink-0" />,
        allowed: true,
      },
      {
        id: 'tasks',
        label: 'إسألني',
        icon: <Bot className="w-4 h-4 shrink-0" />,
        allowed: true,
      },
      {
        id: 'admin',
        label: 'الإعدادات والسجل',
        icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
        allowed: currentUser?.role === 'admin',
      },
    ];
    return items.filter((i) => i.allowed);
  }, [currentUser?.role, hasPermission]);

  const [section, setSection] = useState<AppSection>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);

  const effectiveSection = useMemo(() => {
    if (section === 'home') return 'home';
    if (section === 'analytics' && (hasPermission('analytics') || hasPermission('profitLoss'))) {
      return 'analytics';
    }
    if (navItems.some((n) => n.id === section)) return section;
    return 'home';
  }, [hasPermission, navItems, section]);

  const exportPreview = useMemo(() => {
    const { dateStr } = formatNowDateTime();
    return prepareExcelExportData(sales, dateStr);
  }, [sales]);

  const handleConfirmExport = async () => {
    try {
      setExporting(true);
      setExportFeedback(null);
      await exportAndArchiveSales();
      setExportModalOpen(false);
      setExportFeedback({
        type: 'success',
        text: 'تم إنشاء ملف Excel وتحميله بنجاح، وتم ترحيل مبيعات الكاش والتحويل مع الاحتفاظ بالديون والمخزون والعمال والدفتر.',
      });
    } catch (err) {
      setExportFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر ترحيل البيانات إلى Excel.',
      });
    } finally {
      setExporting(false);
    }
  };

  const sectionTitle = useMemo(() => {
    if (effectiveSection === 'home') return 'الصفحة الرئيسية';
    if (effectiveSection === 'analytics') return 'التحليل البياني';
    return navItems.find((n) => n.id === effectiveSection)?.label || 'إدارة الشركة';
  }, [effectiveSection, navItems]);

  const isHome = effectiveSection === 'home';

  return (
    <div className="min-h-screen bg-[#EFEBE5] text-[#2C1C14] flex flex-col" dir="rtl">
      {/* Top Header (Without الرئيسية or قفل بكلمة سر buttons) */}
      <header className="bg-[#FAF7F2] border-b border-[#D5C9BC] px-4 lg:px-6 h-16 flex items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3 min-w-0">
          {!isHome && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="قائمة الأقسام"
              className="xl:hidden p-2 rounded-lg bg-[#623E2A] text-white shrink-0 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setSection('home');
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-2.5 min-w-0 text-right cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-[#623E2A] text-white flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <span className="font-bold text-base lg:text-lg text-[#623E2A] truncate whitespace-nowrap">
              {settings.companyName}
            </span>
          </button>
        </div>

        <div className="text-sm font-bold text-[#623E2A] whitespace-nowrap">
          {sectionTitle}
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 flex flex-col xl:flex-row max-w-[1440px] w-full mx-auto">
        {!isHome && (
          <aside
            className={`${
              mobileMenuOpen ? 'block' : 'hidden'
            } xl:block xl:w-60 shrink-0 bg-[#FAF7F2] border-b xl:border-b-0 xl:border-l border-[#D5C9BC] p-4 no-print`}
          >
            <nav aria-label="الأقسام الرئيسية" className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setSection('home');
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap text-right cursor-pointer text-[#623E2A] hover:bg-[#EFEBE5]"
              >
                <Home className="w-4 h-4 shrink-0" />
                <span>الصفحة الرئيسية</span>
              </button>

              {navItems.map((item) => {
                const isActive = effectiveSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap text-right cursor-pointer ${
                      isActive
                        ? 'bg-[#623E2A] text-white'
                        : 'text-[#623E2A] hover:bg-[#EFEBE5]'
                    }`}
                  >
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}

              {(hasPermission('analytics') || hasPermission('profitLoss')) && (
                <button
                  type="button"
                  onClick={() => {
                    setSection('analytics');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap text-right cursor-pointer ${
                    effectiveSection === 'analytics'
                      ? 'bg-[#623E2A] text-white'
                      : 'text-[#623E2A] hover:bg-[#EFEBE5]'
                  }`}
                >
                  <BarChart3 className="w-4 h-4 shrink-0" />
                  <span>الرسم البياني</span>
                </button>
              )}
            </nav>
          </aside>
        )}

        {/* Main Content Area */}
        <main className={`flex-1 p-4 lg:p-6 space-y-4 min-w-0 ${isHome ? 'max-w-[1280px] mx-auto w-full' : ''}`}>
          {exportFeedback && (
            <div
              role="alert"
              className={`rounded-xl px-4 py-3 text-sm font-medium border no-print ${
                exportFeedback.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {exportFeedback.text}
            </div>
          )}

          {effectiveSection === 'home' && (
            <HomeView
              onSelectSection={(next) => {
                setSection(next);
                setMobileMenuOpen(false);
              }}
            />
          )}
          {effectiveSection === 'cashier' && (
            <CashierView onGoToData={() => setSection('data')} />
          )}
          {effectiveSection === 'inventory' && <InventoryView />}
          {effectiveSection === 'workers' && <WorkersView />}
          {effectiveSection === 'data' && (
            <DataView onOpenAnalytics={() => setSection('analytics')} />
          )}
          {effectiveSection === 'analytics' && (
            <AnalyticsView onBackToData={() => setSection('data')} />
          )}
          {effectiveSection === 'debts' && <CustomerDebtsView />}
          {effectiveSection === 'ledger' && <LedgerView />}
          {effectiveSection === 'currency' && <CurrencyExchangeView />}
          {effectiveSection === 'smartAnalyst' && <SmartAnalystView />}
          {effectiveSection === 'tasks' && <TasksRemindersView />}
          {effectiveSection === 'admin' && <AdminView />}
        </main>
      </div>

      {/* Bottom Footer with Small Numeric Box next to Small Red (ترحيل) Button */}
      <footer className="bg-[#FAF7F2] border-t border-[#D5C9BC] px-4 lg:px-6 py-3 no-print">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[#6E594D]">
            {settings.companyName} · نظام إدارة الشركة المتكامل
          </span>

          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              aria-label="مربع كتابة الأرقام السريع"
              data-testid="footer-quick-number"
              value={settings.footerQuickNumber ?? ''}
              onChange={(e) => updateFooterQuickNumber(e.target.value)}
              placeholder="رقم..."
              className="w-24 px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#623E2A] tabular-nums text-center bg-white border border-[#D5C9BC]"
            />

            {hasPermission('excelExport') && (
              <button
                type="button"
                onClick={() => {
                  setExportFeedback(null);
                  setExportModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-700 hover:bg-red-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                ترحيل
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Modal: تأكيد ترحيل البيانات إلى Excel */}
      {exportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد ترحيل البيانات إلى Excel"
        >
          <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
              <h3 className="text-lg font-bold text-[#623E2A] flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-red-700" />
                تأكيد الترحيل إلى Excel
              </h3>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                aria-label="إغلاق"
                className="p-1 rounded-lg text-[#623E2A] hover:bg-[#EFEBE5]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-white border border-[#D5C9BC] rounded-xl p-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#6E594D]">عمليات الكاش ({exportPreview.cashSales.length}):</span>
                <span className="font-bold text-[#623E2A] tabular-nums">
                  {formatCurrency(exportPreview.cashTotal, settings.currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E594D]">عمليات التحويل ({exportPreview.transferSales.length}):</span>
                <span className="font-bold text-[#623E2A] tabular-nums">
                  {formatCurrency(exportPreview.transferTotal, settings.currency)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#EAE2D8] pt-2 text-base font-bold">
                <span className="text-[#623E2A]">الإجمالي الكلي للترحيل:</span>
                <span className="text-red-700 tabular-nums">
                  {formatCurrency(exportPreview.grandTotal, settings.currency)}
                </span>
              </div>
            </div>

            <p className="text-xs text-[#4A3528] leading-relaxed">
              بعد التأكد من تحميل ملف Excel، سيتم تصفير مبيعات الكاش والتحويل الحالية وحفظها في الأرشيف، مع الاحتفاظ بجميع ديون الزبائن والمخزون والأصناف ورواتب العمال ودفتر الجملة والخرج دون حذف.
            </p>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                className="px-4 py-2 bg-white border border-[#D5C9BC] text-[#623E2A] text-sm font-semibold rounded-lg"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleConfirmExport()}
                className="px-5 py-2 bg-red-700 hover:bg-red-800 text-white text-sm font-bold rounded-lg disabled:opacity-60"
              >
                {exporting ? 'جاري الترحيل...' : 'تأكيد الترحيل وتحميل Excel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
