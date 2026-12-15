import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, Keyboard, X } from 'lucide-react';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDetected: (barcode: string) => void;
  title?: string;
}

export function BarcodeScannerModal({
  isOpen,
  onClose,
  onDetected,
  title = 'تصوير وقراءة الباركود',
}: BarcodeScannerModalProps) {
  const [manualCode, setManualCode] = useState('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const startedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const onDetectedRef = useRef(onDetected);
  const readerId = 'erp-barcode-reader';

  onCloseRef.current = onClose;
  onDetectedRef.current = onDetected;

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    startedRef.current = false;

    const safeStopAndClear = (scanner: Html5Qrcode | null) => {
      if (!scanner) return;
      const shouldStop = startedRef.current || Boolean(scanner.isScanning);
      startedRef.current = false;
      if (shouldStop) {
        try {
          Promise.resolve(scanner.stop())
            .then(() => {
              try {
                scanner.clear();
              } catch {
                // Ignore clear failures
              }
            })
            .catch(() => {
              try {
                scanner.clear();
              } catch {
                // Ignore clear failures
              }
            });
        } catch {
          try {
            scanner.clear();
          } catch {
            // Ignore synchronous stop/clear errors when scanner isn't running
          }
        }
      } else {
        try {
          scanner.clear();
        } catch {
          // Ignore clear failures
        }
      }
    };

    const startCamera = async () => {
      setCameraError(null);
      try {
        const scanner = new Html5Qrcode(readerId);
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 250, height: 140 } },
          (decodedText) => {
            if (!isMounted) return;
            onDetectedRef.current(decodedText.trim());
            onCloseRef.current();
          },
          () => {
            // Ignore frame decode misses
          }
        );
        startedRef.current = true;
        if (!isMounted) {
          scannerRef.current = null;
          safeStopAndClear(scanner);
        }
      } catch {
        startedRef.current = false;
        if (isMounted) {
          setCameraError('الكاميرا غير متوفرة حالياً أو لم يُمنح الإذن. يمكنك إدخال رقم الباركود يدوياً أدناه.');
        }
      }
    };

    const timer = setTimeout(() => {
      void startCamera();
    }, 100);

    return () => {
      isMounted = false;
      clearTimeout(timer);
      const active = scannerRef.current;
      scannerRef.current = null;
      safeStopAndClear(active);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    onDetected(manualCode.trim());
    setManualCode('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
          <div className="flex items-center gap-2 text-[#623E2A] font-bold">
            <Camera className="w-5 h-5" />
            <h3>{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الماسح الضوئي"
            className="p-2 rounded-lg text-[#623E2A] hover:bg-[#EFEBE5] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-white border border-[#D5C9BC] rounded-lg overflow-hidden">
          <div id={readerId} className="w-full min-h-[200px] flex items-center justify-center bg-[#F4EFE9]" />
          {cameraError && (
            <p className="p-3 text-xs text-[#6E594D] text-center bg-[#FAF7F2] border-t border-[#D5C9BC]">
              {cameraError}
            </p>
          )}
        </div>

        <form onSubmit={handleManualSubmit} className="space-y-3">
          <label className="block text-sm font-semibold text-[#623E2A]" htmlFor="manual-barcode-input">
            <span className="inline-flex items-center gap-1.5">
              <Keyboard className="w-4 h-4" />
              إدخال أو لصق رمز الباركود مباشرة
            </span>
          </label>
          <div className="flex gap-2">
            <input
              id="manual-barcode-input"
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="مثال: 628100100101"
              className="flex-1 px-3 py-2.5 rounded-lg text-sm tabular-nums"
              dir="ltr"
            />
            <button
              type="submit"
              className="px-4 py-2.5 bg-[#623E2A] text-white text-sm font-semibold rounded-lg hover:bg-[#4E3020] transition-colors whitespace-nowrap shrink-0"
            >
              تأكيد
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
