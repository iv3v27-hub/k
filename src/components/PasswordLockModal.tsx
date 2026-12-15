import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldOff, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';

interface PasswordLockModalProps {
  onClose: () => void;
}

export function PasswordLockModal({ onClose }: PasswordLockModalProps) {
  const { hasPassword, setAppPassword, removeAppPassword, lockApp } = useErp();

  const [mode, setMode] = useState<'set' | 'remove'>('set');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (newPassword.trim().length < 4) {
      setFeedback({ type: 'error', text: 'يجب أن تتكون كلمة السر من 4 أحرف أو أرقام على الأقل.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'error', text: 'كلمتا السر غير متطابقتين.' });
      return;
    }

    setBusy(true);
    try {
      await setAppPassword(newPassword, hasPassword ? currentPassword : undefined);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFeedback({
        type: 'success',
        text: hasPassword
          ? 'تم تحديث كلمة سر البرنامج بنجاح.'
          : 'تم تعيين كلمة سر للبرنامج بنجاح. يمكنك قفل البرنامج الآن أو عند فتحه لاحقاً.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر حفظ كلمة السر.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      await removeAppPassword(currentPassword);
      setCurrentPassword('');
      setFeedback({ type: 'success', text: 'تم إلغاء قفل كلمة السر عن البرنامج.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر إلغاء كلمة السر.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="قفل البرنامج بكلمة سر"
    >
      <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
          <h3 className="text-lg font-bold text-[#623E2A] flex items-center gap-2">
            <Lock className="w-5 h-5" />
            {hasPassword ? 'إدارة قفل البرنامج' : 'تعيين كلمة سر للبرنامج'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1 rounded-lg text-[#623E2A] hover:bg-[#EFEBE5] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {hasPassword && (
          <div className="bg-white border border-[#D5C9BC] rounded-xl p-3.5 flex items-center justify-between gap-3">
            <div className="text-xs space-y-0.5">
              <p className="font-bold text-[#623E2A]">البرنامج محمي بكلمة سر</p>
              <p className="text-[#6E594D]">يمكنك قفل الشاشة فوراً أو تعديل كلمة السر.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                lockApp();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#623E2A] text-white text-xs font-bold rounded-lg hover:bg-[#4E3020] shrink-0 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              قفل الآن
            </button>
          </div>
        )}

        {hasPassword && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('set');
                setFeedback(null);
              }}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                mode === 'set'
                  ? 'bg-[#623E2A] text-white border-[#623E2A]'
                  : 'bg-white text-[#623E2A] border-[#D5C9BC]'
              }`}
            >
              تغيير كلمة السر
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('remove');
                setFeedback(null);
              }}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                mode === 'remove'
                  ? 'bg-red-700 text-white border-red-700'
                  : 'bg-white text-[#623E2A] border-[#D5C9BC]'
              }`}
            >
              إزالة كلمة السر
            </button>
          </div>
        )}

        {feedback && (
          <div
            role="alert"
            className={`rounded-lg px-3.5 py-2.5 text-xs font-medium border ${
              feedback.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {mode === 'set' ? (
          <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
            {hasPassword && (
              <div>
                <label
                  htmlFor="current-app-password"
                  className="block text-xs font-semibold text-[#623E2A] mb-1"
                >
                  كلمة السر الحالية
                </label>
                <input
                  id="current-app-password"
                  type={showPasswords ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm"
                  required
                />
              </div>
            )}

            <div>
              <label
                htmlFor="new-app-password"
                className="block text-xs font-semibold text-[#623E2A] mb-1"
              >
                كلمة السر الجديدة
              </label>
              <input
                id="new-app-password"
                type={showPasswords ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="4 أحرف أو أرقام على الأقل"
                className="w-full px-3 py-2 rounded-lg text-sm"
                required
              />
            </div>

            <div>
              <label
                htmlFor="confirm-app-password"
                className="block text-xs font-semibold text-[#623E2A] mb-1"
              >
                تأكيد كلمة السر الجديدة
              </label>
              <input
                id="confirm-app-password"
                type={showPasswords ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="أعد كتابة كلمة السر"
                className="w-full px-3 py-2 rounded-lg text-sm"
                required
              />
            </div>

            <button
              type="button"
              onClick={() => setShowPasswords((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs text-[#6E594D] hover:text-[#623E2A] cursor-pointer"
            >
              {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showPasswords ? 'إخفاء كلمات السر' : 'إظهار كلمات السر'}
            </button>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-white border border-[#D5C9BC] text-[#623E2A] text-sm font-semibold rounded-lg cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#623E2A] text-white text-sm font-bold rounded-lg hover:bg-[#4E3020] disabled:opacity-60 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                {busy ? 'جاري الحفظ...' : 'حفظ كلمة السر'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={(e) => void handleRemove(e)} className="space-y-3">
            <p className="text-xs text-[#4A3528] leading-relaxed">
              لإزالة كلمة السر وفتح البرنامج مباشرة دون قفل، أدخل كلمة السر الحالية للتأكيد.
            </p>
            <div>
              <label
                htmlFor="remove-app-password"
                className="block text-xs font-semibold text-[#623E2A] mb-1"
              >
                كلمة السر الحالية
              </label>
              <input
                id="remove-app-password"
                type={showPasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm"
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-white border border-[#D5C9BC] text-[#623E2A] text-sm font-semibold rounded-lg cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-red-700 text-white text-sm font-bold rounded-lg hover:bg-red-800 disabled:opacity-60 cursor-pointer"
              >
                <ShieldOff className="w-4 h-4" />
                {busy ? 'جاري الإلغاء...' : 'تأكيد إزالة القفل'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
