import React, { useState } from 'react';
import { Building2, Eye, EyeOff, Lock, Unlock } from 'lucide-react';
import { useErp } from '../context/ErpContext';

export function LockScreen() {
  const { settings, unlockApp } = useErp();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('يرجى إدخال كلمة السر لفتح البرنامج.');
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const ok = await unlockApp(password);
      if (!ok) {
        setError('كلمة السر غير صحيحة، يرجى المحاولة مرة أخرى.');
      } else {
        setPassword('');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EFEBE5] flex items-center justify-center p-4" dir="rtl">
      <div className="max-w-md w-full bg-[#FAF7F2] border border-[#D5C9BC] rounded-2xl p-8 space-y-6 shadow-sm">
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-14 h-14 rounded-xl bg-[#623E2A] text-white flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <div className="flex items-center gap-2 text-[#623E2A]">
            <Building2 className="w-5 h-5" />
            <h1 className="text-2xl font-bold">{settings.companyName}</h1>
          </div>
          <p className="text-sm text-[#6E594D] leading-relaxed">
            البرنامج مقفل بكلمة سر. أدخل كلمة السر للمتابعة.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-3 text-xs leading-relaxed font-medium"
          >
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 border-t border-[#D5C9BC] pt-5">
          <div>
            <label htmlFor="unlock-password" className="block text-xs font-semibold text-[#623E2A] mb-1.5">
              كلمة السر
            </label>
            <div className="relative">
              <input
                id="unlock-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="أدخل كلمة سر البرنامج"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm"
                autoFocus
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6E594D] hover:text-[#623E2A] p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={checking}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#623E2A] text-white text-sm font-semibold rounded-xl hover:bg-[#4E3020] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Unlock className="w-4 h-4" />
            <span>{checking ? 'جاري التحقق...' : 'فتح البرنامج'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
