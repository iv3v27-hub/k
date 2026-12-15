import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, X } from 'lucide-react';
import type { CompanySettings, Sale } from '../types/erp';
import { buildZatcaTlvBase64, formatCurrency } from '../utils/calculations';

interface InvoicePrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  sale: Sale | null;
  settings: CompanySettings;
}

function paymentLabel(method: Sale['paymentMethod']): string {
  switch (method) {
    case 'cash':
      return 'نقداً (كاش)';
    case 'transfer':
      return 'تحويل بنكي';
    case 'debt':
      return 'دين';
    case 'partial_cash':
      return 'دفع جزئي (نقداً + دين)';
    case 'partial_transfer':
      return 'دفع جزئي (تحويل + دين)';
  }
}

export function InvoicePrintModal({
  isOpen,
  onClose,
  sale,
  settings,
}: InvoicePrintModalProps) {
  const [qrUrl, setQrUrl] = useState<string>('');

  useEffect(() => {
    if (!isOpen || !sale) return;
    const tlv = buildZatcaTlvBase64({
      sellerName: settings.companyName,
      vatNumber: settings.vatNumber || '300000000000003',
      timestamp: `${sale.dateStr}T${sale.timeStr}Z`,
      totalWithVat: sale.total,
      vatAmount: sale.taxAmount || 0,
    });
    QRCode.toDataURL(tlv, { width: 130, margin: 1 })
      .then((url) => setQrUrl(url))
      .catch(() => setQrUrl(''));
  }, [isOpen, sale, settings]);

  if (!isOpen || !sale) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="طباعة الفاتورة PDF"
    >
      <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-2xl w-full p-6 space-y-5 shadow-2xl my-8">
        <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3 no-print">
          <h3 className="text-lg font-bold text-[#623E2A]">معاينة الفاتورة الضريبية (PDF)</h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#623E2A] text-white text-sm font-semibold rounded-lg hover:bg-[#4E3020] transition-colors"
            >
              <Printer className="w-4 h-4" />
              طباعة / حفظ PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الفاتورة"
              className="p-2 rounded-lg text-[#623E2A] hover:bg-[#EFEBE5] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="print-area bg-white border border-[#D5C9BC] rounded-lg p-6 space-y-5 text-[#2C1C14]">
          <div className="flex items-start justify-between gap-4 border-b border-[#D5C9BC] pb-4">
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-[#623E2A]">{settings.companyName}</h2>
              {settings.address && <p className="text-xs text-[#6E594D]">{settings.address}</p>}
              {settings.phone && (
                <p className="text-xs text-[#6E594D] tabular-nums">هاتف: {settings.phone}</p>
              )}
              {settings.vatNumber && (
                <p className="text-xs text-[#6E594D] tabular-nums">
                  الرقم الضريبي: {settings.vatNumber}
                </p>
              )}
            </div>
            <div className="text-left space-y-1">
              <p className="text-sm font-bold text-[#623E2A]">فاتورة ضريبية مبسطة</p>
              <p className="text-xs tabular-nums">رقم الفاتورة: {sale.invoiceNumber}</p>
              <p className="text-xs tabular-nums">التاريخ: {sale.dateStr}</p>
              <p className="text-xs tabular-nums">الوقت: {sale.timeStr}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FAF7F2] border border-[#E6DDD3] rounded-lg p-3 text-sm">
            <div>
              <span className="text-[#6E594D]">اسم الزبون: </span>
              <span className="font-semibold">{sale.customerName}</span>
            </div>
            <div>
              <span className="text-[#6E594D]">رقم الزبون: </span>
              <span className="font-semibold tabular-nums">{sale.customerPhone || '-'}</span>
            </div>
            <div>
              <span className="text-[#6E594D]">طريقة الدفع: </span>
              <span className="font-semibold">{paymentLabel(sale.paymentMethod)}</span>
            </div>
            <div>
              <span className="text-[#6E594D]">البائع: </span>
              <span className="font-semibold">{sale.createdByName}</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[#EFEBE5] text-[#623E2A] border-y border-[#D5C9BC]">
                  <th className="py-2 px-3 text-right font-bold">المنتج</th>
                  <th className="py-2 px-3 text-center font-bold">الكمية</th>
                  <th className="py-2 px-3 text-left font-bold">سعر الوحدة</th>
                  <th className="py-2 px-3 text-left font-bold">الإجمالي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE2D8]">
                {sale.items.map((item, idx) => (
                  <tr key={`${item.productId}_${idx}`}>
                    <td className="py-2 px-3">{item.name}</td>
                    <td className="py-2 px-3 text-center tabular-nums">{item.quantity}</td>
                    <td className="py-2 px-3 text-left tabular-nums">
                      {formatCurrency(item.sellPrice, settings.currency)}
                    </td>
                    <td className="py-2 px-3 text-left font-semibold tabular-nums">
                      {formatCurrency(item.lineTotal, settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 border-t border-[#D5C9BC] pt-4">
            <div className="space-y-1.5 text-sm w-full sm:w-72">
              <div className="flex justify-between">
                <span className="text-[#6E594D]">المجموع الفرعي:</span>
                <span className="tabular-nums font-medium">
                  {formatCurrency(sale.subtotal, settings.currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E594D]">الخصم:</span>
                <span className="tabular-nums font-medium">
                  {formatCurrency(sale.discount, settings.currency)}
                </span>
              </div>
              {(sale.taxAmount || 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#6E594D]">ضريبة القيمة المضافة ({settings.vatRate}%):</span>
                  <span className="tabular-nums font-medium">
                    {formatCurrency(sale.taxAmount || 0, settings.currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-[#623E2A] border-t border-[#E6DDD3] pt-1.5">
                <span>الإجمالي النهائي:</span>
                <span className="tabular-nums">{formatCurrency(sale.total, settings.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E594D]">المبلغ المدفوع:</span>
                <span className="tabular-nums font-semibold">
                  {formatCurrency(sale.paidAmount, settings.currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E594D]">المبلغ المتبقي:</span>
                <span className="tabular-nums font-semibold">
                  {formatCurrency(sale.remainingAmount, settings.currency)}
                </span>
              </div>
              {typeof sale.changeAmount === 'number' && sale.changeAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#6E594D]">الباقي للزبون:</span>
                  <span className="tabular-nums font-semibold">
                    {formatCurrency(sale.changeAmount, settings.currency)}
                  </span>
                </div>
              )}
            </div>

            {qrUrl && (
              <div className="flex flex-col items-center gap-1 border border-[#D5C9BC] rounded-lg p-2 bg-[#FAF7F2]">
                <img src={qrUrl} alt="رمز الفوترة الإلكترونية" className="w-28 h-28" />
                <span className="text-[11px] text-[#6E594D]">رمز الفوترة الإلكترونية</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
