import {
  createEmptyCompanyDatabase,
  DEFAULT_COMPANY_SETTINGS,
  type CompanyDatabase,
} from '../data/seedData';
import type { StoredPasswordLock } from '../utils/passwordLock';

const STORAGE_KEY = 'company_erp_single_owner_db_v2';
const LEGACY_STORAGE_KEY = 'company_erp_single_owner_db_v1';
const LOCK_STORAGE_KEY = 'company_erp_password_lock_v1';
const SESSION_UNLOCK_KEY = 'company_erp_unlocked_session_v1';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 480;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = () => reject(new Error('تعذر قراءة الصورة'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('تعذر تحميل الصورة'));
    reader.readAsDataURL(file);
  });
}

export function loadCompanyDatabase(): CompanyDatabase {
  const empty = createEmptyCompanyDatabase();
  if (typeof window === 'undefined') return empty;
  try {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<CompanyDatabase>;
    return {
      settings: parsed.settings
        ? { ...DEFAULT_COMPANY_SETTINGS, ...parsed.settings }
        : { ...DEFAULT_COMPANY_SETTINGS },
      products: Array.isArray(parsed.products) ? parsed.products : [],
      stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : [],
      sales: Array.isArray(parsed.sales) ? parsed.sales : [],
      customerDebts: Array.isArray(parsed.customerDebts) ? parsed.customerDebts : [],
      workers: Array.isArray(parsed.workers) ? parsed.workers : [],
      ledgerEntries: Array.isArray(parsed.ledgerEntries) ? parsed.ledgerEntries : [],
      currencyConversions: Array.isArray(parsed.currencyConversions)
        ? parsed.currencyConversions
        : [],
      dailyClosings: Array.isArray(parsed.dailyClosings) ? parsed.dailyClosings : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      exportArchives: Array.isArray(parsed.exportArchives) ? parsed.exportArchives : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    };
  } catch {
    return empty;
  }
}

export function saveCompanyDatabase(db: CompanyDatabase): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.error('Failed to save company database locally:', err);
  }
}

export function parseBackupJson(jsonText: string): CompanyDatabase {
  const parsed = JSON.parse(jsonText) as Partial<CompanyDatabase>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('ملف النسخة الاحتياطية غير صالح.');
  }
  return {
    settings: parsed.settings
      ? { ...DEFAULT_COMPANY_SETTINGS, ...parsed.settings }
      : { ...DEFAULT_COMPANY_SETTINGS },
    products: Array.isArray(parsed.products) ? parsed.products : [],
    stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : [],
    sales: Array.isArray(parsed.sales) ? parsed.sales : [],
    customerDebts: Array.isArray(parsed.customerDebts) ? parsed.customerDebts : [],
    workers: Array.isArray(parsed.workers) ? parsed.workers : [],
    ledgerEntries: Array.isArray(parsed.ledgerEntries) ? parsed.ledgerEntries : [],
    currencyConversions: Array.isArray(parsed.currencyConversions)
      ? parsed.currencyConversions
      : [],
    dailyClosings: Array.isArray(parsed.dailyClosings) ? parsed.dailyClosings : [],
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    exportArchives: Array.isArray(parsed.exportArchives) ? parsed.exportArchives : [],
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
  };
}

export function loadPasswordLock(): StoredPasswordLock | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPasswordLock>;
    if (!parsed.salt || !parsed.hash) return null;
    return {
      salt: parsed.salt,
      hash: parsed.hash,
      updatedAt: parsed.updatedAt || '',
    };
  } catch {
    return null;
  }
}

export function savePasswordLock(record: StoredPasswordLock): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(LOCK_STORAGE_KEY, JSON.stringify(record));
}

export function clearPasswordLock(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(LOCK_STORAGE_KEY);
}

export function isSessionUnlocked(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.sessionStorage.getItem(SESSION_UNLOCK_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSessionUnlocked(unlocked: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (unlocked) {
      window.sessionStorage.setItem(SESSION_UNLOCK_KEY, '1');
    } else {
      window.sessionStorage.removeItem(SESSION_UNLOCK_KEY);
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
}
