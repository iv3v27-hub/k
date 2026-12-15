import React, { useRef, useState } from 'react';
import {
  Building2,
  DatabaseBackup,
  Download,
  FileSpreadsheet,
  History,
  Lock,
  LockOpen,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { formatCurrency, formatNowDateTime } from '../utils/calculations';
import { PasswordLockModal } from '../components/PasswordLockModal';

export function AdminView() {
  const {
    settings,
    hasPassword,
    auditLogs,
    exportArchives,
    products,
    stockMovements,
    sales,
    customerDebts,
    workers,
    ledgerEntries,
    currencyConversions,
    dailyClosings,
    tasks,
    saveCompanySettings,
    restoreBackupJson,
    resetAllData,
  } = useErp();

  const [tab, setTab] = useState<'company' | 'archives' | 'audit'>('company');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [companyName, setCompanyName] = useState(settings.companyName);
  const [vatNumber, setVatNumber] = useState(settings.vatNumber);
  const [address, setAddress] = useState(settings.address || '');
  const [phone, setPhone] = useState(settings.phone || '');
  const [vatRate, setVatRate] = useState(String(settings.vatRate));
  const [currency, setCurrency] = useState(settings.currency);

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveCompanySettings({
      companyName: companyName.trim() || settings.companyName,
      vatNumber: vatNumber.trim(),
      address: address.trim(),
      phone: phone.trim(),
      vatRate: Math.max(0, Number(vatRate) || 0),
      currency: currency.trim() || 'ر.س',
    });
    setFeedback({ type: 'success', text: 'تم حفظ إعدادات الشركة والفوترة الإلكترونية بنجاح.' });
  };

  const handleDownloadJsonBackup = () => {
    const { dateStr } = formatNowDateTime();
    const payload = {
      exportedAt: new Date().toISOString(),
      settings,
      products,
      stockMovements,
      sales,
      customerDebts,
      workers,
      ledgerEntries,
      currencyConversions,
      dailyClosings,
      tasks,
      exportArchives,
      auditLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `نسخة_احتياطية_${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ type: 'success', text: 'تم تحميل النسخة الاحتياطية الكاملة بنجاح.' });
  };

  const handleRestoreFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await restoreBackupJson(text);
      setFeedback({ type: 'success', text: 'تمت استعادة البيانات من النسخة الاحتياطية بنجاح.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر قراءة ملف النسخة الاحتياطية.',
      });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[#623E2A]">
          <ShieldCheck className="w-6 h-6" />
          <div>
            <h2 className="text-lg font-bold">الإعدادات وسجل العمليات</h2>
            <p className="text-xs text-[#6E594D]">
              إعدادات الفوترة الإلكترونية، حماية البرنامج بكلمة سر، سجل العمليات، والنسخ الاحتياطي للبيانات
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownloadJsonBackup}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#623E2A] text-white text-xs font-bold rounded-lg hover:bg-[#4E3020] cursor-pointer"
          >
            <DatabaseBackup className="w-4 h-4" />
            تحميل نسخة احتياطية
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#D5C9BC] text-[#623E2A] text-xs font-bold rounded-lg hover:bg-[#EFEBE5] cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            استعادة نسخة احتياطية
          </button>
          <button
            type="button"
            onClick={() => setResetModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-bold rounded-lg cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            تصفير ومسح جميع البيانات
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleRestoreFileChange(e)}
            className="hidden"
          />
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('company')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
            tab === 'company'
              ? 'bg-[#623E2A] text-white border-[#623E2A]'
              : 'bg-[#FAF7F2] text-[#623E2A] border-[#D5C9BC]'
          }`}
        >
          إعدادات الشركة والفوترة
        </button>
        <button
          type="button"
          onClick={() => setTab('archives')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
            tab === 'archives'
              ? 'bg-[#623E2A] text-white border-[#623E2A]'
              : 'bg-[#FAF7F2] text-[#623E2A] border-[#D5C9BC]'
          }`}
        >
          أرشيف ترحيل Excel ({exportArchives.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
            tab === 'audit'
              ? 'bg-[#623E2A] text-white border-[#623E2A]'
              : 'bg-[#FAF7F2] text-[#623E2A] border-[#D5C9BC]'
          }`}
        >
          سجل العمليات ({auditLogs.length})
        </button>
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

      {tab === 'company' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
          <form
            onSubmit={(e) => void handleSaveCompany(e)}
            className="md:col-span-2 bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5 space-y-4"
          >
            <h3 className="font-bold text-base text-[#623E2A] flex items-center gap-2 border-b border-[#D5C9BC] pb-3">
              <Building2 className="w-5 h-5" />
              بيانات الشركة والفوترة الإلكترونية (الزكاة والضريبة والجمارك)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">اسم الشركة</label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">الرقم الضريبي (VAT)</label>
                <input
                  type="text"
                  value={vatNumber}
                  onChange={(e) => setVatNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">نسبة الضريبة (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={vatRate}
                  onChange={(e) => setVatRate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">العملة</label>
                <input
                  type="text"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">العنوان</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">رقم التواصل</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm tabular-nums"
                />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#623E2A] text-white text-sm font-bold rounded-xl hover:bg-[#4E3020] cursor-pointer"
            >
              <Save className="w-4 h-4" />
              حفظ إعدادات الشركة
            </button>
          </form>

          <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-5 space-y-3">
            <h3 className="font-bold text-base text-[#623E2A] flex items-center gap-2 border-b border-[#D5C9BC] pb-3">
              {hasPassword ? <Lock className="w-5 h-5" /> : <LockOpen className="w-5 h-5" />}
              قفل البرنامج بكلمة سر
            </h3>
            <p className="text-xs text-[#6E594D] leading-relaxed">
              {hasPassword
                ? 'البرنامج محمي حالياً بكلمة سر. يمكنك تغيير كلمة السر أو إزالتها أو قفل الشاشة مباشرة من أيقونة القفل أعلى الصفحة.'
                : 'يمكنك حماية البرنامج بكلمة سر عبر زر القفل أعلى الصفحة أو من هنا مباشرة.'}
            </p>
            <button
              type="button"
              onClick={() => setLockModalOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#623E2A] text-white text-xs font-bold rounded-xl hover:bg-[#4E3020] cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {hasPassword ? 'إدارة كلمة السر' : 'تعيين كلمة سر للبرنامج'}
            </button>
          </section>
        </div>
      )}

      {tab === 'archives' && (
        <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-5 space-y-3">
          <h3 className="font-bold text-base text-[#623E2A] flex items-center gap-2 border-b border-[#D5C9BC] pb-3">
            <FileSpreadsheet className="w-5 h-5" />
            أرشيف عمليات الترحيل إلى Excel
          </h3>
          {exportArchives.length === 0 ? (
            <p className="text-sm text-[#6E594D] py-8 text-center">لا توجد عمليات ترحيل سابقة بعد.</p>
          ) : (
            <div className="space-y-2.5">
              {exportArchives.map((a) => (
                <div
                  key={a.id}
                  className="bg-white border border-[#D5C9BC] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-bold text-sm text-[#623E2A] flex items-center gap-1.5">
                      <Download className="w-4 h-4" />
                      {a.fileName}
                    </p>
                    <p className="text-[#6E594D]">
                      بواسطة: {a.exportedByName} · عمليات الكاش: {a.cashCount} ({formatCurrency(a.cashTotal, settings.currency)}) · التحويل: {a.transferCount} ({formatCurrency(a.transferTotal, settings.currency)})
                    </p>
                  </div>
                  <div className="text-left tabular-nums">
                    <p className="font-bold text-[#623E2A] text-sm">
                      الإجمالي: {formatCurrency(a.grandTotal, settings.currency)}
                    </p>
                    <p className="text-[#6E594D]">{a.dateStr} · {a.timeStr}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'audit' && (
        <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-5 space-y-3">
          <h3 className="font-bold text-base text-[#623E2A] flex items-center gap-2 border-b border-[#D5C9BC] pb-3">
            <History className="w-5 h-5" />
            سجل العمليات التاريخي (الإضافة والتعديل والحذف)
          </h3>
          {auditLogs.length === 0 ? (
            <p className="text-sm text-[#6E594D] py-8 text-center">لا توجد أحداث مسجلة بعد.</p>
          ) : (
            <div className="space-y-2 max-h-[560px] overflow-y-auto">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="bg-white border border-[#D5C9BC] rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-bold text-[#623E2A]">
                      {log.actorName} · {log.section} · ({log.targetName})
                    </p>
                    <p className="text-[#4A3528]">{log.details}</p>
                  </div>
                  <div className="text-left text-[#6E594D] tabular-nums">
                    <p>{log.dateStr}</p>
                    <p>{log.timeStr}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {lockModalOpen && (
        <PasswordLockModal onClose={() => setLockModalOpen(false)} />
      )}

      {resetModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد تصفير ومسح جميع البيانات"
        >
          <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-red-700 flex items-center gap-2 border-b border-[#D5C9BC] pb-3">
              <Trash2 className="w-5 h-5" />
              تأكيد تصفير ومسح جميع البيانات
            </h3>
            <p className="text-sm text-[#4A3528] leading-relaxed">
              سيتم حذف جميع الفواتير والمبيعات، الأصناف والمخزون، ديون الزبائن، العمال والرواتب، دفتر الجملة والخرج، تحويلات العملات، الأرشيف، وسجل العمليات ليصبح البرنامج فارغاً تماماً مع الاحتفاظ بإعدادات الشركة.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="px-4 py-2 bg-white border border-[#D5C9BC] text-[#623E2A] text-sm font-semibold rounded-lg cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={async () => {
                  await resetAllData();
                  setResetModalOpen(false);
                  setFeedback({
                    type: 'success',
                    text: 'تم مسح جميع الفواتير والسجلات وأصبح البرنامج خالياً تماماً.',
                  });
                }}
                className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-sm font-bold rounded-lg cursor-pointer"
              >
                تأكيد المسح الشامل
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
