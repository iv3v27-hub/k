import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  createEmptyCompanyDatabase,
  createInitialPreviewDatabase,
  type CompanyDatabase,
} from '../data/seedData';
import * as storage from '../services/erpService';
import type {
  AuditLog,
  CompanySettings,
  CurrencyConversion,
  CustomerDebt,
  DailyClosing,
  DebtPayment,
  ExportArchive,
  LedgerEntry,
  LedgerPayment,
  PermissionKey,
  Product,
  Sale,
  StockMovement,
  TaskItem,
  UserProfile,
  Worker,
  WorkerSalaryPayment,
} from '../types/erp';
import {
  calculateDebtSettlement,
  formatNowDateTime,
  getCustomerDebtLimitStatus,
  round2,
  validateCartStock,
} from '../utils/calculations';
import { exportSalesWorkbook, prepareExcelExportData } from '../utils/excelExport';
import {
  createPasswordRecord,
  verifyPasswordRecord,
  type StoredPasswordLock,
} from '../utils/passwordLock';

interface ErpContextValue {
  authReady: boolean;
  mode: 'local' | 'preview';
  currentUser: UserProfile;
  hasPassword: boolean;
  isLocked: boolean;
  settings: CompanySettings;
  products: Product[];
  stockMovements: StockMovement[];
  sales: Sale[];
  customerDebts: CustomerDebt[];
  workers: Worker[];
  ledgerEntries: LedgerEntry[];
  currencyConversions: CurrencyConversion[];
  dailyClosings: DailyClosing[];
  tasks: TaskItem[];
  exportArchives: ExportArchive[];
  auditLogs: AuditLog[];
  hasPermission: (perm: PermissionKey) => boolean;
  setAppPassword: (newPassword: string, currentPassword?: string) => Promise<void>;
  removeAppPassword: (currentPassword: string) => Promise<void>;
  unlockApp: (password: string) => Promise<boolean>;
  lockApp: () => void;
  createSale: (
    saleId: string,
    payload: Omit<Sale, 'id' | 'createdBy' | 'createdByName' | 'createdAt' | 'updatedAt'>
  ) => Promise<Sale>;
  updateSale: (saleId: string, updates: Partial<Sale>) => Promise<void>;
  saveProduct: (
    product: Omit<Product, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  adjustProductStock: (
    product: Product,
    delta: number,
    type: 'in' | 'return',
    note: string
  ) => Promise<void>;
  deleteProduct: (product: Product) => Promise<void>;
  settleCustomerDebt: (
    debt: CustomerDebt,
    payAmount: number,
    method: 'cash' | 'transfer'
  ) => Promise<void>;
  fetchDebtPayments: (debtId: string) => Promise<DebtPayment[]>;
  updateCustomerDebt: (
    debtId: string,
    updates: {
      customerName: string;
      customerPhone: string;
      totalAmount: number;
      paidAmount: number;
      remainingAmount: number;
    }
  ) => Promise<void>;
  deleteCustomerDebt: (debt: CustomerDebt) => Promise<void>;
  saveWorker: (
    worker: { name: string; phone: string; baseSalary: number; dateStr: string; timeStr: string },
    existing?: Worker
  ) => Promise<void>;
  payWorkerSalary: (worker: Worker, amount: number, note: string) => Promise<void>;
  fetchWorkerPayments: (workerId: string) => Promise<WorkerSalaryPayment[]>;
  deleteWorker: (worker: Worker) => Promise<void>;
  saveLedgerEntry: (
    entry: {
      entityName: string;
      amount: number;
      personName: string;
      phone: string;
      type: 'wholesale' | 'expense';
      dateStr: string;
      timeStr: string;
    },
    existing?: LedgerEntry
  ) => Promise<void>;
  payLedgerEntry: (entry: LedgerEntry, amount: number, note: string) => Promise<void>;
  fetchLedgerPayments: (entryId: string) => Promise<LedgerPayment[]>;
  deleteLedgerEntry: (entry: LedgerEntry) => Promise<void>;
  saveCurrencyConversion: (
    conv: Omit<CurrencyConversion, 'id' | 'createdBy'>
  ) => Promise<CurrencyConversion>;
  updateCurrencyConversion: (
    id: string,
    updates: {
      fromAmount: number;
      fromCurrency: string;
      toAmount: number;
      toCurrency: string;
      dateStr: string;
      timeStr: string;
    }
  ) => Promise<void>;
  deleteCurrencyConversion: (conv: CurrencyConversion) => Promise<void>;
  saveDailyClosing: (closing: Omit<DailyClosing, 'id' | 'createdBy'>) => Promise<DailyClosing>;
  deleteDailyClosing: (closing: DailyClosing) => Promise<void>;
  saveTask: (
    task: {
      title: string;
      assignee: string;
      dueDate: string;
      dueTime?: string;
      notes?: string;
      relatedProductId?: string;
    },
    existingId?: string
  ) => Promise<void>;
  toggleTaskStatus: (task: TaskItem) => Promise<void>;
  deleteTask: (task: TaskItem) => Promise<void>;
  updateMaxCustomerDebtLimit: (limit: number) => Promise<void>;
  updateFooterQuickNumber: (val: string) => void;
  exportAndArchiveSales: () => Promise<void>;
  saveCompanySettings: (s: Omit<CompanySettings, 'id' | 'updatedAt'>) => Promise<void>;
  restoreBackupJson: (jsonText: string) => Promise<void>;
  resetAllData: () => Promise<void>;
}

const ErpContext = createContext<ErpContextValue | null>(null);

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const isAutostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const mode: 'local' | 'preview' = isAutostart ? 'preview' : 'local';

  const [passwordRecord, setPasswordRecord] = useState<StoredPasswordLock | null>(() =>
    isAutostart ? null : storage.loadPasswordLock()
  );
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    if (isAutostart) return false;
    const record = storage.loadPasswordLock();
    if (!record) return false;
    return !storage.isSessionUnlocked();
  });

  const useSeedData = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('seed') === '1';
  }, []);

  const [dbState, setDbState] = useState<CompanyDatabase>(() =>
    isAutostart
      ? useSeedData
        ? createInitialPreviewDatabase()
        : createEmptyCompanyDatabase()
      : storage.loadCompanyDatabase()
  );

  const currentUser = useMemo<UserProfile>(
    () => ({
      uid: 'owner',
      displayName: 'إدارة الشركة',
      email: '',
      role: 'admin',
      active: true,
    }),
    []
  );

  useEffect(() => {
    if (mode === 'local') {
      storage.saveCompanyDatabase(dbState);
    }
  }, [dbState, mode]);

  const hasPermission = useCallback(
    (_perm: PermissionKey): boolean => true,
    []
  );

  const setAppPassword = useCallback(
    async (newPassword: string, currentPassword?: string) => {
      if (passwordRecord) {
        const ok = await verifyPasswordRecord(currentPassword || '', passwordRecord);
        if (!ok) {
          throw new Error('كلمة السر الحالية غير صحيحة.');
        }
      }
      const nextRecord = await createPasswordRecord(newPassword);
      storage.savePasswordLock(nextRecord);
      storage.setSessionUnlocked(true);
      setPasswordRecord(nextRecord);
      setIsLocked(false);
    },
    [passwordRecord]
  );

  const removeAppPassword = useCallback(
    async (currentPassword: string) => {
      if (!passwordRecord) return;
      const ok = await verifyPasswordRecord(currentPassword, passwordRecord);
      if (!ok) {
        throw new Error('كلمة السر الحالية غير صحيحة.');
      }
      storage.clearPasswordLock();
      storage.setSessionUnlocked(false);
      setPasswordRecord(null);
      setIsLocked(false);
    },
    [passwordRecord]
  );

  const unlockApp = useCallback(
    async (password: string): Promise<boolean> => {
      const ok = await verifyPasswordRecord(password, passwordRecord);
      if (ok) {
        storage.setSessionUnlocked(true);
        setIsLocked(false);
      }
      return ok;
    },
    [passwordRecord]
  );

  const lockApp = useCallback(() => {
    if (!passwordRecord) return;
    storage.setSessionUnlocked(false);
    setIsLocked(true);
  }, [passwordRecord]);

  const prependAudit = (
    prev: CompanyDatabase,
    actor: UserProfile,
    action: AuditLog['action'],
    section: string,
    targetName: string,
    details: string
  ): AuditLog[] => {
    const { dateStr, timeStr } = formatNowDateTime();
    return [
      {
        id: storage.makeId('log'),
        actorUid: actor.uid,
        actorName: actor.displayName,
        action,
        section,
        targetName,
        details,
        dateStr,
        timeStr,
      },
      ...prev.auditLogs.slice(0, 299),
    ];
  };

  const createSale = useCallback(
    async (
      saleId: string,
      payload: Omit<Sale, 'id' | 'createdBy' | 'createdByName' | 'createdAt' | 'updatedAt'>
    ): Promise<Sale> => {
      const existing = dbState.sales.find((s) => s.id === saleId);
      if (existing) return existing;

      for (const item of payload.items) {
        const prod = dbState.products.find((p) => p.id === item.productId);
        if (!prod) {
          throw new Error(`المنتج "${item.name}" غير موجود.`);
        }
      }

      const stockCheck = validateCartStock(payload.items, dbState.products);
      if (!stockCheck.isValid) {
        throw new Error(stockCheck.message || 'الكمية المطلوبة تتجاوز المخزون المتاح.');
      }

      if (payload.remainingAmount > 0) {
        const limitStatus = getCustomerDebtLimitStatus({
          customerDebts: dbState.customerDebts,
          customerName: payload.customerName,
          customerPhone: payload.customerPhone,
          maxDebtLimit: dbState.settings.maxCustomerDebtLimit,
          additionalDebtAmount: payload.remainingAmount,
        });
        if (limitStatus.willExceed) {
          throw new Error(
            limitStatus.isFrozen
              ? `تم رفض البيع بالدين: حساب الزبون "${payload.customerName}" مجمد لبلوغه الحد الأقصى للدين (${limitStatus.maxLimit}).`
              : `تم رفض البيع بالدين: مجموع الدين سيتجاوز الحد الأقصى المسموح به (${limitStatus.maxLimit}).`
          );
        }
      }

      const newSale: Sale = {
        ...payload,
        id: saleId,
        createdBy: currentUser.uid,
        createdByName: currentUser.displayName,
      };

      setDbState((prev) => {
        const nextProducts = prev.products.map((p) => {
          const sold = payload.items.find((i) => i.productId === p.id);
          return sold ? { ...p, stock: Math.max(0, p.stock - sold.quantity) } : p;
        });

        const newMovements: StockMovement[] = payload.items.map((item, idx) => ({
          id: `${saleId}_mov_${idx}`,
          productId: item.productId,
          productName: item.name,
          type: 'out',
          quantity: item.quantity,
          note: `بيع فاتورة ${payload.invoiceNumber}`,
          actorUid: currentUser.uid,
          actorName: currentUser.displayName,
          dateStr: payload.dateStr,
          timeStr: payload.timeStr,
        }));

        const nextDebts =
          payload.remainingAmount > 0
            ? [
                {
                  id: `debt_${saleId}`,
                  saleId,
                  customerName: payload.customerName,
                  customerPhone: payload.customerPhone || '',
                  items: payload.items,
                  totalAmount: payload.total,
                  paidAmount: payload.paidAmount,
                  remainingAmount: payload.remainingAmount,
                  purchaseDate: payload.dateStr,
                  purchaseTime: payload.timeStr,
                  createdBy: currentUser.uid,
                  payments: [],
                },
                ...prev.customerDebts,
              ]
            : prev.customerDebts;

        return {
          ...prev,
          products: nextProducts,
          stockMovements: [...newMovements, ...prev.stockMovements],
          sales: [newSale, ...prev.sales],
          customerDebts: nextDebts,
          auditLogs: prependAudit(
            prev,
            currentUser,
            'create',
            'الكاشير',
            `${payload.invoiceNumber} - ${payload.customerName}`,
            `عملية بيع بقيمة ${payload.total}`
          ),
        };
      });

      return newSale;
    },
    [currentUser, dbState.customerDebts, dbState.products, dbState.sales, dbState.settings.maxCustomerDebtLimit]
  );

  const updateSale = useCallback(
    async (saleId: string, updates: Partial<Sale>) => {
      setDbState((prev) => ({
        ...prev,
        sales: prev.sales.map((s) => (s.id === saleId ? { ...s, ...updates } : s)),
        auditLogs: prependAudit(
          prev,
          currentUser,
          'update',
          'بيانات المبيعات',
          updates.customerName || saleId,
          'تعديل عملية البيع'
        ),
      }));
    },
    [currentUser]
  );

  const saveProduct = useCallback(
    async (
      product: Omit<Product, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
      existingId?: string
    ) => {
      const { dateStr, timeStr } = formatNowDateTime();
      const id = existingId || storage.makeId('prod');
      setDbState((prev) => {
        const exists = prev.products.some((p) => p.id === id);
        const nextProducts = exists
          ? prev.products.map((p) => (p.id === id ? { ...p, ...product } : p))
          : [{ ...product, id, createdBy: currentUser.uid }, ...prev.products];
        const nextMovements =
          !exists && product.stock > 0
            ? [
                {
                  id: storage.makeId('mov'),
                  productId: id,
                  productName: product.name,
                  type: 'in' as const,
                  quantity: product.stock,
                  note: 'إضافة صنف جديد للمخزون',
                  actorUid: currentUser.uid,
                  actorName: currentUser.displayName,
                  dateStr,
                  timeStr,
                },
                ...prev.stockMovements,
              ]
            : prev.stockMovements;
        return {
          ...prev,
          products: nextProducts,
          stockMovements: nextMovements,
          auditLogs: prependAudit(
            prev,
            currentUser,
            exists ? 'update' : 'create',
            'الأصناف والمخزون',
            product.name,
            exists ? 'تعديل المنتج' : 'إضافة منتج جديد'
          ),
        };
      });
    },
    [currentUser]
  );

  const adjustProductStock = useCallback(
    async (product: Product, delta: number, type: 'in' | 'return', note: string) => {
      const { dateStr, timeStr } = formatNowDateTime();
      setDbState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === product.id ? { ...p, stock: Math.max(0, p.stock + delta) } : p
        ),
        stockMovements: [
          {
            id: storage.makeId('mov'),
            productId: product.id,
            productName: product.name,
            type,
            quantity: delta,
            note,
            actorUid: currentUser.uid,
            actorName: currentUser.displayName,
            dateStr,
            timeStr,
          },
          ...prev.stockMovements,
        ],
        auditLogs: prependAudit(
          prev,
          currentUser,
          'update',
          'الأصناف والمخزون',
          product.name,
          `${type === 'return' ? 'مرتجع' : 'توريد'} +${delta}`
        ),
      }));
    },
    [currentUser]
  );

  const deleteProduct = useCallback(
    async (product: Product) => {
      setDbState((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== product.id),
        auditLogs: prependAudit(
          prev,
          currentUser,
          'delete',
          'الأصناف والمخزون',
          product.name,
          'حذف المنتج'
        ),
      }));
    },
    [currentUser]
  );

  const settleCustomerDebt = useCallback(
    async (debt: CustomerDebt, payAmount: number, method: 'cash' | 'transfer') => {
      const calc = calculateDebtSettlement(debt.totalAmount, debt.paidAmount, payAmount);
      if (!calc.isValid) {
        throw new Error('المبلغ المدخل غير صالح أو يتجاوز المتبقي من الدين.');
      }
      const { dateStr, timeStr } = formatNowDateTime();
      const newPay: DebtPayment = {
        id: storage.makeId('dp'),
        amount: round2(payAmount),
        method,
        dateStr,
        timeStr,
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
      };
      setDbState((prev) => ({
        ...prev,
        customerDebts: prev.customerDebts.map((d) =>
          d.id === debt.id
            ? {
                ...d,
                paidAmount: calc.newPaidAmount,
                remainingAmount: calc.newRemainingAmount,
                payments: [newPay, ...(d.payments || [])],
              }
            : d
        ),
        auditLogs: prependAudit(
          prev,
          currentUser,
          'payment',
          'ديون الزبائن',
          debt.customerName,
          `سداد ${payAmount}، المتبقي ${calc.newRemainingAmount}`
        ),
      }));
    },
    [currentUser]
  );

  const fetchDebtPayments = useCallback(
    async (debtId: string): Promise<DebtPayment[]> => {
      return dbState.customerDebts.find((d) => d.id === debtId)?.payments || [];
    },
    [dbState.customerDebts]
  );

  const updateCustomerDebt = useCallback(
    async (
      debtId: string,
      updates: {
        customerName: string;
        customerPhone: string;
        totalAmount: number;
        paidAmount: number;
        remainingAmount: number;
      }
    ) => {
      setDbState((prev) => ({
        ...prev,
        customerDebts: prev.customerDebts.map((d) => (d.id === debtId ? { ...d, ...updates } : d)),
        auditLogs: prependAudit(
          prev,
          currentUser,
          'update',
          'ديون الزبائن',
          updates.customerName,
          'تعديل سجل دين'
        ),
      }));
    },
    [currentUser]
  );

  const deleteCustomerDebt = useCallback(
    async (debt: CustomerDebt) => {
      setDbState((prev) => ({
        ...prev,
        customerDebts: prev.customerDebts.filter((d) => d.id !== debt.id),
        auditLogs: prependAudit(
          prev,
          currentUser,
          'delete',
          'ديون الزبائن',
          debt.customerName,
          'حذف سجل دين'
        ),
      }));
    },
    [currentUser]
  );

  const saveWorker = useCallback(
    async (
      worker: { name: string; phone: string; baseSalary: number; dateStr: string; timeStr: string },
      existing?: Worker
    ) => {
      setDbState((prev) => {
        if (existing) {
          return {
            ...prev,
            workers: prev.workers.map((w) =>
              w.id === existing.id
                ? { ...w, name: worker.name, phone: worker.phone, baseSalary: round2(worker.baseSalary) }
                : w
            ),
            auditLogs: prependAudit(
              prev,
              currentUser,
              'update',
              'رواتب العمال',
              worker.name,
              'تعديل بيانات العامل'
            ),
          };
        }
        const created: Worker = {
          id: storage.makeId('worker'),
          name: worker.name,
          phone: worker.phone,
          baseSalary: round2(worker.baseSalary),
          totalPaid: 0,
          dateStr: worker.dateStr,
          timeStr: worker.timeStr,
          createdBy: currentUser.uid,
          payments: [],
        };
        return {
          ...prev,
          workers: [created, ...prev.workers],
          auditLogs: prependAudit(
            prev,
            currentUser,
            'create',
            'رواتب العمال',
            worker.name,
            `إضافة عامل براتب ${worker.baseSalary}`
          ),
        };
      });
    },
    [currentUser]
  );

  const payWorkerSalary = useCallback(
    async (worker: Worker, amount: number, note: string) => {
      const { dateStr, timeStr } = formatNowDateTime();
      const wp: WorkerSalaryPayment = {
        id: storage.makeId('wp'),
        amount: round2(amount),
        note,
        dateStr,
        timeStr,
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
      };
      setDbState((prev) => ({
        ...prev,
        workers: prev.workers.map((w) =>
          w.id === worker.id
            ? {
                ...w,
                totalPaid: round2(w.totalPaid + amount),
                payments: [wp, ...(w.payments || [])],
              }
            : w
        ),
        auditLogs: prependAudit(
          prev,
          currentUser,
          'payment',
          'رواتب العمال',
          worker.name,
          `صرف دفعة راتب ${amount}`
        ),
      }));
    },
    [currentUser]
  );

  const fetchWorkerPayments = useCallback(
    async (workerId: string): Promise<WorkerSalaryPayment[]> => {
      return dbState.workers.find((w) => w.id === workerId)?.payments || [];
    },
    [dbState.workers]
  );

  const deleteWorker = useCallback(
    async (worker: Worker) => {
      setDbState((prev) => ({
        ...prev,
        workers: prev.workers.filter((w) => w.id !== worker.id),
        auditLogs: prependAudit(
          prev,
          currentUser,
          'delete',
          'رواتب العمال',
          worker.name,
          'حذف سجل العامل'
        ),
      }));
    },
    [currentUser]
  );

  const saveLedgerEntry = useCallback(
    async (
      entry: {
        entityName: string;
        amount: number;
        personName: string;
        phone: string;
        type: 'wholesale' | 'expense';
        dateStr: string;
        timeStr: string;
      },
      existing?: LedgerEntry
    ) => {
      setDbState((prev) => {
        if (existing) {
          const newAmt = round2(entry.amount);
          return {
            ...prev,
            ledgerEntries: prev.ledgerEntries.map((l) =>
              l.id === existing.id
                ? {
                    ...l,
                    entityName: entry.entityName,
                    amount: newAmt,
                    remainingAmount: round2(Math.max(0, newAmt - l.paidAmount)),
                    personName: entry.personName,
                    phone: entry.phone,
                    type: entry.type,
                  }
                : l
            ),
            auditLogs: prependAudit(
              prev,
              currentUser,
              'update',
              'دفتر الجملة والخرج',
              entry.entityName,
              'تعديل سجل الدفتر'
            ),
          };
        }
        const created: LedgerEntry = {
          id: storage.makeId('ledger'),
          entityName: entry.entityName,
          amount: round2(entry.amount),
          paidAmount: 0,
          remainingAmount: round2(entry.amount),
          personName: entry.personName,
          phone: entry.phone,
          type: entry.type,
          dateStr: entry.dateStr,
          timeStr: entry.timeStr,
          createdBy: currentUser.uid,
          payments: [],
        };
        return {
          ...prev,
          ledgerEntries: [created, ...prev.ledgerEntries],
          auditLogs: prependAudit(
            prev,
            currentUser,
            'create',
            'دفتر الجملة والخرج',
            entry.entityName,
            `تسجيل ${entry.type === 'wholesale' ? 'جملة' : 'خرج'}`
          ),
        };
      });
    },
    [currentUser]
  );

  const payLedgerEntry = useCallback(
    async (entry: LedgerEntry, amount: number, note: string) => {
      const { dateStr, timeStr } = formatNowDateTime();
      const lp: LedgerPayment = {
        id: storage.makeId('lp'),
        amount: round2(amount),
        note,
        dateStr,
        timeStr,
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
      };
      setDbState((prev) => ({
        ...prev,
        ledgerEntries: prev.ledgerEntries.map((l) => {
          if (l.id !== entry.id) return l;
          const nextPaid = round2(l.paidAmount + amount);
          return {
            ...l,
            paidAmount: nextPaid,
            remainingAmount: round2(Math.max(0, l.amount - nextPaid)),
            payments: [lp, ...(l.payments || [])],
          };
        }),
        auditLogs: prependAudit(
          prev,
          currentUser,
          'payment',
          'دفتر الجملة والخرج',
          entry.entityName,
          `سداد ${amount}`
        ),
      }));
    },
    [currentUser]
  );

  const fetchLedgerPayments = useCallback(
    async (entryId: string): Promise<LedgerPayment[]> => {
      return dbState.ledgerEntries.find((l) => l.id === entryId)?.payments || [];
    },
    [dbState.ledgerEntries]
  );

  const deleteLedgerEntry = useCallback(
    async (entry: LedgerEntry) => {
      setDbState((prev) => ({
        ...prev,
        ledgerEntries: prev.ledgerEntries.filter((l) => l.id !== entry.id),
        auditLogs: prependAudit(
          prev,
          currentUser,
          'delete',
          'دفتر الجملة والخرج',
          entry.entityName,
          'حذف سجل'
        ),
      }));
    },
    [currentUser]
  );

  const saveCurrencyConversion = useCallback(
    async (conv: Omit<CurrencyConversion, 'id' | 'createdBy'>): Promise<CurrencyConversion> => {
      const created: CurrencyConversion = {
        ...conv,
        id: storage.makeId('conv'),
        createdBy: currentUser.uid,
      };
      setDbState((prev) => ({
        ...prev,
        currencyConversions: [created, ...prev.currencyConversions],
        auditLogs: prependAudit(
          prev,
          currentUser,
          'create',
          'تحويل العملات',
          `${conv.fromAmount} ${conv.fromCurrency}`,
          `تحويل إلى ${conv.toAmount} ${conv.toCurrency}`
        ),
      }));
      return created;
    },
    [currentUser]
  );

  const updateCurrencyConversion = useCallback(
    async (
      id: string,
      updates: {
        fromAmount: number;
        fromCurrency: string;
        toAmount: number;
        toCurrency: string;
        dateStr: string;
        timeStr: string;
      }
    ) => {
      setDbState((prev) => ({
        ...prev,
        currencyConversions: prev.currencyConversions.map((c) =>
          c.id === id ? { ...c, ...updates } : c
        ),
        auditLogs: prependAudit(
          prev,
          currentUser,
          'update',
          'تحويل العملات',
          `${updates.fromAmount} ${updates.fromCurrency}`,
          `تعديل التحويل إلى ${updates.toAmount} ${updates.toCurrency}`
        ),
      }));
    },
    [currentUser]
  );

  const deleteCurrencyConversion = useCallback(
    async (conv: CurrencyConversion) => {
      setDbState((prev) => ({
        ...prev,
        currencyConversions: prev.currencyConversions.filter((c) => c.id !== conv.id),
        auditLogs: prependAudit(
          prev,
          currentUser,
          'delete',
          'تحويل العملات',
          `${conv.fromAmount} ${conv.fromCurrency}`,
          'حذف سجل تحويل عملة'
        ),
      }));
    },
    [currentUser]
  );

  const saveDailyClosing = useCallback(
    async (closing: Omit<DailyClosing, 'id' | 'createdBy'>): Promise<DailyClosing> => {
      const created: DailyClosing = {
        ...closing,
        id: storage.makeId('close'),
        createdBy: currentUser.uid,
      };
      setDbState((prev) => ({
        ...prev,
        dailyClosings: [created, ...prev.dailyClosings],
        auditLogs: prependAudit(
          prev,
          currentUser,
          'create',
          'إغلاق اليومية',
          closing.dateStr,
          `الرصيد الفعلي ${closing.actualBalance} (الفرق ${closing.difference})`
        ),
      }));
      return created;
    },
    [currentUser]
  );

  const deleteDailyClosing = useCallback(
    async (closing: DailyClosing) => {
      setDbState((prev) => ({
        ...prev,
        dailyClosings: prev.dailyClosings.filter((c) => c.id !== closing.id),
        auditLogs: prependAudit(
          prev,
          currentUser,
          'delete',
          'إغلاق اليومية',
          closing.dateStr,
          'حذف تقرير إغلاق يومية'
        ),
      }));
    },
    [currentUser]
  );

  const saveTask = useCallback(
    async (
      task: {
        title: string;
        assignee: string;
        dueDate: string;
        dueTime?: string;
        notes?: string;
        relatedProductId?: string;
      },
      existingId?: string
    ) => {
      const { dateStr, timeStr } = formatNowDateTime();
      setDbState((prev) => {
        if (existingId) {
          return {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === existingId
                ? {
                    ...t,
                    title: task.title,
                    assignee: task.assignee,
                    dueDate: task.dueDate,
                    dueTime: task.dueTime,
                    notes: task.notes,
                    relatedProductId: task.relatedProductId,
                  }
                : t
            ),
            auditLogs: prependAudit(
              prev,
              currentUser,
              'update',
              'المهام والتذكيرات',
              task.title,
              'تعديل مهمة'
            ),
          };
        }
        const created: TaskItem = {
          id: storage.makeId('task'),
          title: task.title,
          assignee: task.assignee,
          dueDate: task.dueDate,
          dueTime: task.dueTime,
          status: 'pending',
          notes: task.notes,
          relatedProductId: task.relatedProductId,
          createdDateStr: dateStr,
          createdTimeStr: timeStr,
          createdBy: currentUser.uid,
        };
        return {
          ...prev,
          tasks: [created, ...prev.tasks],
          auditLogs: prependAudit(
            prev,
            currentUser,
            'create',
            'المهام والتذكيرات',
            task.title,
            `المسؤول: ${task.assignee || '-'} · الموعد: ${task.dueDate}`
          ),
        };
      });
    },
    [currentUser]
  );

  const toggleTaskStatus = useCallback(
    async (task: TaskItem) => {
      const { dateStr, timeStr } = formatNowDateTime();
      const nextStatus: TaskItem['status'] =
        task.status === 'completed' ? 'pending' : 'completed';
      setDbState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === task.id
            ? {
                ...t,
                status: nextStatus,
                completedAtStr: nextStatus === 'completed' ? `${dateStr} ${timeStr}` : undefined,
              }
            : t
        ),
        auditLogs: prependAudit(
          prev,
          currentUser,
          'update',
          'المهام والتذكيرات',
          task.title,
          nextStatus === 'completed' ? 'إنجاز المهمة' : 'إعادة فتح المهمة'
        ),
      }));
    },
    [currentUser]
  );

  const deleteTask = useCallback(
    async (task: TaskItem) => {
      setDbState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== task.id),
        auditLogs: prependAudit(
          prev,
          currentUser,
          'delete',
          'المهام والتذكيرات',
          task.title,
          'حذف مهمة'
        ),
      }));
    },
    [currentUser]
  );

  const updateMaxCustomerDebtLimit = useCallback(
    async (limit: number) => {
      const cleanLimit = round2(Math.max(0, Number(limit) || 0));
      setDbState((prev) => ({
        ...prev,
        settings: { ...prev.settings, maxCustomerDebtLimit: cleanLimit },
        auditLogs: prependAudit(
          prev,
          currentUser,
          'update',
          'ديون الزبائن',
          'الحد الأقصى للدين',
          `تعيين الحد الأقصى لدين الزبون إلى ${cleanLimit}`
        ),
      }));
    },
    [currentUser]
  );

  const updateFooterQuickNumber = useCallback((val: string) => {
    setDbState((prev) => ({
      ...prev,
      settings: { ...prev.settings, footerQuickNumber: val },
    }));
  }, []);

  const exportAndArchiveSales = useCallback(async () => {
    const { dateStr, timeStr } = formatNowDateTime();
    const summary = prepareExcelExportData(dbState.sales, dateStr);

    const exportedOk = exportSalesWorkbook(summary, dbState.settings.companyName);
    if (!exportedOk) {
      throw new Error('لم يتم إنشاء ملف Excel بنجاح.');
    }

    const cashIds = summary.cashSales.map((s) => s.id);
    const transferIds = summary.transferSales.map((s) => s.id);
    const archivedSet = new Set([...cashIds, ...transferIds]);

    setDbState((prev) => ({
      ...prev,
      sales: prev.sales.map((s) => (archivedSet.has(s.id) ? { ...s, status: 'archived' } : s)),
      exportArchives: [
        {
          id: storage.makeId('exp'),
          exportedBy: currentUser.uid,
          exportedByName: currentUser.displayName,
          cashCount: summary.cashSales.length,
          cashTotal: summary.cashTotal,
          transferCount: summary.transferSales.length,
          transferTotal: summary.transferTotal,
          grandTotal: summary.grandTotal,
          fileName: summary.fileName,
          dateStr,
          timeStr,
        },
        ...prev.exportArchives,
      ],
      auditLogs: prependAudit(
        prev,
        currentUser,
        'export',
        'ترحيل Excel',
        summary.fileName,
        `ترحيل ${summary.cashSales.length} كاش و ${summary.transferSales.length} تحويل`
      ),
    }));
  }, [currentUser, dbState.sales, dbState.settings.companyName]);

  const saveCompanySettings = useCallback(
    async (s: Omit<CompanySettings, 'id' | 'updatedAt'>) => {
      setDbState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...s, id: 'main' },
        auditLogs: prependAudit(
          prev,
          currentUser,
          'update',
          'إعدادات الشركة',
          s.companyName,
          'تحديث بيانات الشركة'
        ),
      }));
    },
    [currentUser]
  );

  const restoreBackupJson = useCallback(
    async (jsonText: string) => {
      const parsed = storage.parseBackupJson(jsonText);
      setDbState({
        ...parsed,
        auditLogs: prependAudit(
          parsed,
          currentUser,
          'update',
          'النسخ الاحتياطي',
          parsed.settings.companyName,
          'استعادة بيانات الشركة من نسخة احتياطية'
        ),
      });
    },
    [currentUser]
  );

  const resetAllData = useCallback(async () => {
    const empty = createEmptyCompanyDatabase();
    setDbState((prev) => ({
      ...empty,
      settings: {
        ...prev.settings,
        footerQuickNumber: '',
      },
    }));
  }, []);

  const value: ErpContextValue = {
    authReady: true,
    mode,
    currentUser,
    hasPassword: Boolean(passwordRecord),
    isLocked,
    settings: dbState.settings,
    products: dbState.products,
    stockMovements: dbState.stockMovements,
    sales: dbState.sales,
    customerDebts: dbState.customerDebts,
    workers: dbState.workers,
    ledgerEntries: dbState.ledgerEntries,
    currencyConversions: dbState.currencyConversions,
    dailyClosings: dbState.dailyClosings,
    tasks: dbState.tasks,
    exportArchives: dbState.exportArchives,
    auditLogs: dbState.auditLogs,
    hasPermission,
    setAppPassword,
    removeAppPassword,
    unlockApp,
    lockApp,
    createSale,
    updateSale,
    saveProduct,
    adjustProductStock,
    deleteProduct,
    settleCustomerDebt,
    fetchDebtPayments,
    updateCustomerDebt,
    deleteCustomerDebt,
    saveWorker,
    payWorkerSalary,
    fetchWorkerPayments,
    deleteWorker,
    saveLedgerEntry,
    payLedgerEntry,
    fetchLedgerPayments,
    deleteLedgerEntry,
    saveCurrencyConversion,
    updateCurrencyConversion,
    deleteCurrencyConversion,
    saveDailyClosing,
    deleteDailyClosing,
    saveTask,
    toggleTaskStatus,
    deleteTask,
    updateMaxCustomerDebtLimit,
    updateFooterQuickNumber,
    exportAndArchiveSales,
    saveCompanySettings,
    restoreBackupJson,
    resetAllData,
  };

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
}

export function useErp() {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used inside ErpProvider');
  return ctx;
}
