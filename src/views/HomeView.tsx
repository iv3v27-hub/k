import React from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  Bot,
  CreditCard,
  Database,
  Package,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Users,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { AppSection } from '../types/erp';

interface HomeViewProps {
  onSelectSection: (section: AppSection) => void;
}

interface HomeActionItem {
  id: string;
  section: AppSection;
  label: string;
  description: string;
  meta?: string;
  icon: React.ReactNode;
  visible: boolean;
  onClick: () => void;
}

export function HomeView({ onSelectSection }: HomeViewProps) {
  const {
    currentUser,
    settings,
    products,
    workers,
    sales,
    customerDebts,
    ledgerEntries,
    tasks,
    currencyConversions,
    hasPermission,
  } = useErp();

  const activeDebtsCount = customerDebts.filter((d) => d.remainingAmount > 0).length;
  const activeSalesCount = sales.filter((s) => s.status === 'active').length;
  const openLedgerCount = ledgerEntries.filter((l) => l.remainingAmount > 0).length;
  const pendingTasksCount = tasks.filter((t) => t.status !== 'completed').length;
  const lowStockCount = products.filter((p) => p.stock <= p.minStock).length;

  const allActions: HomeActionItem[] = [
    {
      id: 'cashier',
      section: 'cashier',
      label: 'الكاشير (المبيعات)',
      description: 'إصدار الفواتير والبيع بالباركود والدفع النقدي والتحويل والآجل',
      meta: `${activeSalesCount} فاتورة نشطة`,
      icon: <ShoppingCart className="w-5 h-5 shrink-0" />,
      visible: hasPermission('cashier'),
      onClick: () => onSelectSection('cashier'),
    },
    {
      id: 'inventory',
      section: 'inventory',
      label: 'الأصناف والمخزون',
      description: 'إضافة وتعديل الأصناف، متابعة الكميات والحد الأدنى والباركود',
      meta: `${products.length} صنف${lowStockCount > 0 ? ` · ${lowStockCount} ناقص` : ''}`,
      icon: <Package className="w-5 h-5 shrink-0" />,
      visible: hasPermission('inventory'),
      onClick: () => onSelectSection('inventory'),
    },
    {
      id: 'workers',
      section: 'workers',
      label: 'رواتب العمال',
      description: 'إدارة بيانات العمال وصرف الرواتب والدفعات وسجل المدفوعات',
      meta: `${workers.length} عامل`,
      icon: <Users className="w-5 h-5 shrink-0" />,
      visible: hasPermission('workers'),
      onClick: () => onSelectSection('workers'),
    },
    {
      id: 'data',
      section: 'data',
      label: 'البيانات والتحليل',
      description: 'استعراض فواتير الكاش والتحويل والآجل والرسم البياني للأرباح',
      meta: `${sales.length} عملية بيع`,
      icon: <Database className="w-5 h-5 shrink-0" />,
      visible:
        hasPermission('cashier') ||
        hasPermission('analytics') ||
        hasPermission('profitLoss') ||
        hasPermission('excelExport'),
      onClick: () => onSelectSection('data'),
    },
    {
      id: 'debts',
      section: 'debts',
      label: 'ديون الزبائن',
      description: 'تسديد الديون، تحديد الحد الأقصى وتجميد الحساب، والتذكير عبر واتساب وSMS',
      meta: `${activeDebtsCount} دين نشط`,
      icon: <CreditCard className="w-5 h-5 shrink-0" />,
      visible: hasPermission('customerDebts'),
      onClick: () => onSelectSection('debts'),
    },
    {
      id: 'ledger',
      section: 'ledger',
      label: 'دفتر الجملة والخرج',
      description: 'متابعة فواتير الموردين والجملة والمصروفات اليومية والدفعات',
      meta: `${openLedgerCount} سجل مستحق`,
      icon: <BookOpen className="w-5 h-5 shrink-0" />,
      visible: hasPermission('ledger'),
      onClick: () => onSelectSection('ledger'),
    },
    {
      id: 'currency',
      section: 'currency',
      label: 'تحويل العملات',
      description: 'تسجيل وتعديل أسعار وتحويلات العملات وملخص المصروف والتحويل',
      meta: `${currencyConversions.length} عملية تحويل`,
      icon: <ArrowLeftRight className="w-5 h-5 shrink-0" />,
      visible: true,
      onClick: () => onSelectSection('currency'),
    },
    {
      id: 'smartAnalyst',
      section: 'smartAnalyst',
      label: 'المحلل المالي الذكي',
      description: 'تحليل اتجاه الأرباح، أعلى المصروفات استنزافاً، نسبة الربح، ومقارنة الأشهر',
      meta: 'تحليلات مالية فورية',
      icon: <Sparkles className="w-5 h-5 shrink-0" />,
      visible: true,
      onClick: () => onSelectSection('smartAnalyst'),
    },
    {
      id: 'tasks',
      section: 'tasks',
      label: 'إسألني',
      description: 'البحث الذكي في البرنامج ومتابعة المهام والمنتجات الناقصة من المخزون',
      meta: `${pendingTasksCount} متابعة · ${lowStockCount} ناقص`,
      icon: <Bot className="w-5 h-5 shrink-0" />,
      visible: true,
      onClick: () => onSelectSection('tasks'),
    },
    {
      id: 'admin',
      section: 'admin',
      label: 'الإعدادات والسجل',
      description: 'تحديث بيانات الشركة والضريبة والنسخ الاحتياطي وسجل التدقيق',
      icon: <ShieldCheck className="w-5 h-5 shrink-0" />,
      visible: currentUser?.role === 'admin',
      onClick: () => onSelectSection('admin'),
    },
  ];

  const actions = allActions.filter((item) => item.visible);

  return (
    <section
      aria-label="الصفحة الرئيسية لأقسام التطبيق"
      className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-2xl p-4 sm:p-5 space-y-4 max-w-4xl mx-auto"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#D5C9BC] pb-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-[#623E2A] text-balance">
            الصفحة الرئيسية — {settings.companyName}
          </h1>
          <p className="text-xs text-[#6E594D]">
            اختر القسم المطلوب لإدارة المبيعات والمخزون والرواتب والحسابات
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#6E594D] tabular-nums">
          <span>الأصناف: {products.length}</span>
          <span aria-hidden="true">·</span>
          <span>العمال: {workers.length}</span>
          <span aria-hidden="true">·</span>
          <span>الديون: {activeDebtsCount}</span>
          <span aria-hidden="true">·</span>
          <span>الفواتير: {activeSalesCount}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {actions.map((action) => {
          const isFullWidth = action.id === 'admin';
          return (
            <button
              key={action.id}
              type="button"
              onClick={action.onClick}
              data-testid={`home-btn-${action.id}`}
              title={action.description}
              className={`group text-right rounded-xl p-3.5 transition-colors cursor-pointer bg-[#623E2A] hover:bg-[#4E3020] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#623E2A] ${
                isFullWidth
                  ? 'col-span-full flex flex-row items-center justify-between gap-3 min-h-[68px]'
                  : 'flex flex-col justify-between gap-2.5 min-h-[92px]'
              }`}
            >
              {isFullWidth ? (
                <>
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                      {action.icon}
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <span className="block text-sm font-bold text-white truncate">
                        {action.label}
                      </span>
                      <span className="block text-[11px] text-[#EFEBE5]/85 truncate">
                        {action.description}
                      </span>
                    </div>
                  </div>
                  <ArrowLeft className="w-4 h-4 text-white/75 group-hover:-translate-x-0.5 transition-transform shrink-0" />
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                      {action.icon}
                    </div>
                    <ArrowLeft className="w-3.5 h-3.5 text-white/75 group-hover:-translate-x-0.5 transition-transform shrink-0" />
                  </div>

                  <div className="space-y-0.5 min-w-0">
                    <span className="block text-sm font-bold text-white truncate">
                      {action.label}
                    </span>
                    <span className="block text-[11px] text-[#EFEBE5]/85 tabular-nums truncate">
                      {action.meta || 'فتح القسم'}
                    </span>
                  </div>
                </>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
