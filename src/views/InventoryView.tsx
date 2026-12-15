import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArchiveRestore,
  Camera,
  Edit3,
  History,
  ImagePlus,
  Package,
  PackagePlus,
  Printer,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { useErp } from '../context/ErpContext';
import { compressImageToDataUrl } from '../services/erpService';
import type { Product } from '../types/erp';
import { formatCurrency } from '../utils/calculations';

export function InventoryView() {
  const {
    products,
    stockMovements,
    settings,
    saveProduct,
    adjustProductStock,
    deleteProduct,
  } = useErp();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [stock, setStock] = useState('');
  const [minStock, setMinStock] = useState('5');
  const [notes, setNotes] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string>('');

  const [searchQuery, setSearchQuery] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const [stockModalProduct, setStockModalProduct] = useState<{
    product: Product;
    type: 'in' | 'return';
  } | null>(null);
  const [stockDelta, setStockDelta] = useState('1');
  const [stockNote, setStockNote] = useState('');

  const [movementModalProduct, setMovementModalProduct] = useState<Product | null>(null);
  const [printProduct, setPrintProduct] = useState<Product | null>(null);

  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setBarcode('');
    setCostPrice('');
    setSellPrice('');
    setStock('');
    setMinStock('5');
    setNotes('');
    setImageDataUrl('');
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setImageDataUrl(compressed);
      setFeedback(null);
    } catch {
      setFeedback({ type: 'error', text: 'تعذر تحميل الصورة المختارة.' });
    }
    e.target.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFeedback({ type: 'error', text: 'يرجى إدخال اسم السلعة.' });
      return;
    }
    const cost = Number(costPrice) || 0;
    const sell = Number(sellPrice) || 0;
    const qty = Math.max(0, Number(stock) || 0);
    const min = Math.max(0, Number(minStock) || 0);

    try {
      setSaving(true);
      await saveProduct(
        {
          name: name.trim(),
          barcode: barcode.trim(),
          costPrice: cost,
          sellPrice: sell,
          stock: qty,
          minStock: min,
          notes: notes.trim(),
          imageDataUrl: imageDataUrl || undefined,
        },
        editingId || undefined
      );
      setFeedback({
        type: 'success',
        text: editingId ? 'تم تحديث بيانات المنتج بنجاح.' : 'تم حفظ المنتج الجديد وتفريغ النموذج.',
      });
      resetForm();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر حفظ المنتج.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (prod: Product) => {
    setEditingId(prod.id);
    setName(prod.name);
    setBarcode(prod.barcode);
    setCostPrice(String(prod.costPrice));
    setSellPrice(String(prod.sellPrice));
    setStock(String(prod.stock));
    setMinStock(String(prod.minStock));
    setNotes(prod.notes || '');
    setImageDataUrl(prod.imageDataUrl || '');
    setFeedback(null);
  };

  const handleConfirmStockAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockModalProduct) return;
    const qty = Math.max(1, Number(stockDelta) || 0);
    await adjustProductStock(
      stockModalProduct.product,
      qty,
      stockModalProduct.type,
      stockNote.trim() || (stockModalProduct.type === 'return' ? 'مرتجع زبون' : 'توريد بضاعة جديدة')
    );
    setStockModalProduct(null);
    setStockDelta('1');
    setStockNote('');
    setFeedback({ type: 'success', text: 'تم تحديث كمية المخزون وتسجيل الحركة بنجاح.' });
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.barcode.toLowerCase().includes(q)
    );
  }, [products, searchQuery]);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock > 0 && p.stock <= p.minStock).length,
    [products]
  );
  const outOfStockCount = useMemo(
    () => products.filter((p) => p.stock <= 0).length,
    [products]
  );

  const selectedProductMovements = useMemo(() => {
    if (!movementModalProduct) return [];
    return stockMovements.filter((m) => m.productId === movementModalProduct.id);
  }, [movementModalProduct, stockMovements]);

  return (
    <div className="space-y-4">
      {(lowStockCount > 0 || outOfStockCount > 0) && (
        <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#623E2A]">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
            <span>
              تنبيهات المخزون: {outOfStockCount} صنف نافد الكمية · {lowStockCount} صنف منخفض المخزون
            </span>
          </div>
        </div>
      )}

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

      {/* 50/50 Split Screen: Right = Add Product, Left = Saved Products */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {/* النصف الأيمن: إضافة منتج جديد */}
        <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
              <h2 className="text-lg font-bold text-[#623E2A]">
                {editingId ? 'تعديل بيانات المنتج' : 'إضافة منتج جديد'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-[#623E2A] underline"
                >
                  إلغاء التعديل
                </button>
              )}
            </div>

            {/* 1. مربع اسم السلعة */}
            <div className="space-y-1">
              <label htmlFor="prod-name" className="block text-sm font-semibold text-[#623E2A]">
                1. اسم السلعة
              </label>
              <input
                id="prod-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="أدخل اسم السلعة"
                className="w-full px-3 py-2.5 rounded-lg text-sm"
                required
              />
            </div>

            {/* 2. مربع الرمز الشريطي (الباركود) + 3. زر تصوير الباركود بجانبه */}
            <div className="space-y-1">
              <label htmlFor="prod-barcode" className="block text-sm font-semibold text-[#623E2A]">
                2. الرمز الشريطي (الباركود)
              </label>
              <div className="flex gap-2">
                <input
                  id="prod-barcode"
                  type="text"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="أدخل أو امسح الباركود"
                  className="flex-1 min-w-0 px-3 py-2.5 rounded-lg text-sm tabular-nums"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#623E2A] text-white text-sm font-semibold rounded-lg hover:bg-[#4E3020] transition-colors whitespace-nowrap shrink-0"
                >
                  <Camera className="w-4 h-4" />
                  تصوير الباركود
                </button>
              </div>
            </div>

            {/* 4. السعر بدون الفائدة (سعر الشراء) & 5. السعر مع الفائدة (سعر البيع) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="prod-cost" className="block text-sm font-semibold text-[#623E2A]">
                  4. السعر بدون الفائدة (الشراء)
                </label>
                <input
                  id="prod-cost"
                  type="number"
                  min="0"
                  step="0.01"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums"
                  required
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="prod-sell" className="block text-sm font-semibold text-[#623E2A]">
                  5. السعر مع الفائدة (البيع)
                </label>
                <input
                  id="prod-sell"
                  type="number"
                  min="0"
                  step="0.01"
                  value={sellPrice}
                  onChange={(e) => setSellPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums"
                  required
                />
              </div>
            </div>

            {/* 6. مربع المخزون لتحديد عدد القطع الموجودة */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="prod-stock" className="block text-sm font-semibold text-[#623E2A]">
                  6. المخزون (عدد القطع)
                </label>
                <input
                  id="prod-stock"
                  type="number"
                  min="0"
                  step="1"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums"
                  required
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="prod-min-stock" className="block text-sm font-semibold text-[#623E2A]">
                  حد تنبيه انخفاض المخزون
                </label>
                <input
                  id="prod-min-stock"
                  type="number"
                  min="0"
                  step="1"
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg text-sm tabular-nums"
                />
              </div>
            </div>

            {/* 7. مربع المذكرة */}
            <div className="space-y-1">
              <label htmlFor="prod-notes" className="block text-sm font-semibold text-[#623E2A]">
                7. المذكرة (ملاحظات المنتج)
              </label>
              <textarea
                id="prod-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="ملاحظات إضافية عن الصنف أو المورد..."
                className="w-full px-3 py-2 rounded-lg text-sm"
              />
            </div>

            {/* 8. مكان لإضافة صورة المنتج من الاستوديو أو تصويرها بالكاميرا + 9. زر حذف الصورة */}
            <div className="space-y-2">
              <span className="block text-sm font-semibold text-[#623E2A]">
                8. صورة المنتج (من الاستوديو أو الكاميرا)
              </span>
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleImagePick(e)}
                className="hidden"
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void handleImagePick(e)}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#623E2A] text-white text-xs font-semibold rounded-lg hover:bg-[#4E3020] transition-colors"
                >
                  <ImagePlus className="w-4 h-4" />
                  اختيار من الاستوديو
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#623E2A] text-white text-xs font-semibold rounded-lg hover:bg-[#4E3020] transition-colors"
                >
                  <Camera className="w-4 h-4" />
                  تصوير بالكاميرا
                </button>
                {imageDataUrl && (
                  <button
                    type="button"
                    onClick={() => setImageDataUrl('')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-700 text-white text-xs font-semibold rounded-lg hover:bg-red-800 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    حذف الصورة
                  </button>
                )}
              </div>
              {imageDataUrl && (
                <div className="w-28 h-28 rounded-lg overflow-hidden border border-[#D5C9BC] bg-white">
                  <img
                    src={imageDataUrl}
                    alt="معاينة صورة المنتج"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>

            {/* 10. زر حفظ المنتج */}
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#623E2A] text-white text-sm font-bold rounded-xl hover:bg-[#4E3020] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Save className="w-5 h-5" />
              {saving ? 'جاري الحفظ...' : editingId ? 'حفظ التعديلات' : 'حفظ المنتج'}
            </button>
          </form>
        </section>

        {/* النصف الأيسر: المنتجات المحفوظة */}
        <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
            <h2 className="text-lg font-bold text-[#623E2A]">المنتجات المحفوظة</h2>
            <span className="text-xs font-semibold text-[#6E594D] tabular-nums">
              الإجمالي: {products.length} منتج
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#6E594D] absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="بحث في المنتجات المحفوظة"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالاسم أو الباركود..."
              className="w-full pr-9 pl-3 py-2.5 rounded-lg text-sm"
            />
          </div>

          {filteredProducts.length === 0 ? (
            <div className="bg-white border border-[#D5C9BC] rounded-xl p-10 text-center space-y-2">
              <Package className="w-10 h-10 text-[#CBBFB3] mx-auto" />
              <p className="text-sm font-semibold text-[#623E2A]">لا توجد منتجات مطابقة</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[680px] overflow-y-auto">
              {filteredProducts.map((prod) => {
                const isOut = prod.stock <= 0;
                const isLow = prod.stock > 0 && prod.stock <= prod.minStock;
                return (
                  <article
                    key={prod.id}
                    className="bg-white border border-[#D5C9BC] rounded-xl p-4 space-y-3"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="w-20 h-20 rounded-lg border border-[#D5C9BC] bg-[#FAF7F2] shrink-0 overflow-hidden flex items-center justify-center">
                        {prod.imageDataUrl ? (
                          <img
                            src={prod.imageDataUrl}
                            alt={prod.name}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <Package className="w-8 h-8 text-[#623E2A]/60" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-bold text-base text-[#2C1C14]">{prod.name}</h3>
                          {isOut ? (
                            <span className="text-xs font-bold text-red-700">نفاد المخزون (0)</span>
                          ) : isLow ? (
                            <span className="text-xs font-bold text-amber-700">
                              مخزون منخفض ({prod.stock})
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                              المتوفر: {prod.stock} قطعة
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-[#6E594D] flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
                          <span>الباركود: {prod.barcode || '-'}</span>
                          <span>·</span>
                          <span>سعر الشراء: {formatCurrency(prod.costPrice, settings.currency)}</span>
                          <span>·</span>
                          <span className="font-bold text-[#623E2A]">
                            سعر البيع: {formatCurrency(prod.sellPrice, settings.currency)}
                          </span>
                        </div>

                        {prod.notes && (
                          <p className="text-xs text-[#4A3528] bg-[#FAF7F2] px-2.5 py-1.5 rounded-md border border-[#EAE2D8]">
                            {prod.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EAE2D8]">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(prod)}
                          aria-label={`تعديل ${prod.name}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg hover:bg-[#4E3020]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          تعديل
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrintProduct(prod)}
                          aria-label={`طباعة ${prod.name}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg hover:bg-[#4E3020]"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          طباعة
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void deleteProduct(prod);
                          }}
                          aria-label={`حذف ${prod.name}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-700 text-white text-xs font-semibold rounded-lg hover:bg-red-800"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          حذف
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setStockDelta('1');
                            setStockNote('');
                            setStockModalProduct({ product: prod, type: 'in' });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#EFEBE5] text-[#623E2A] border border-[#D5C9BC] text-xs font-semibold rounded-lg hover:bg-[#E5DDD2]"
                        >
                          <PackagePlus className="w-3.5 h-3.5" />
                          توريد كمية
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStockDelta('1');
                            setStockNote('');
                            setStockModalProduct({ product: prod, type: 'return' });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#EFEBE5] text-[#623E2A] border border-[#D5C9BC] text-xs font-semibold rounded-lg hover:bg-[#E5DDD2]"
                        >
                          <ArchiveRestore className="w-3.5 h-3.5" />
                          مرتجع
                        </button>
                        <button
                          type="button"
                          onClick={() => setMovementModalProduct(prod)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#EFEBE5] text-[#623E2A] border border-[#D5C9BC] text-xs font-semibold rounded-lg hover:bg-[#E5DDD2]"
                        >
                          <History className="w-3.5 h-3.5" />
                          سجل الحركة
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Modal: توريد أو مرتجع مخزون */}
      {stockModalProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={(e) => void handleConfirmStockAdjust(e)}
            className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
              <h3 className="font-bold text-[#623E2A]">
                {stockModalProduct.type === 'return'
                  ? `إرجاع كمية إلى المخزون: ${stockModalProduct.product.name}`
                  : `إضافة كمية جديدة: ${stockModalProduct.product.name}`}
              </h3>
              <button type="button" onClick={() => setStockModalProduct(null)} aria-label="إغلاق">
                <X className="w-5 h-5 text-[#623E2A]" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">الكمية المضافة</label>
                <input
                  type="number"
                  min="1"
                  value={stockDelta}
                  onChange={(e) => setStockDelta(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#623E2A] mb-1">ملاحظة</label>
                <input
                  type="text"
                  value={stockNote}
                  onChange={(e) => setStockNote(e.target.value)}
                  placeholder="مثال: فاتورة شراء من المورد"
                  className="w-full px-3 py-2 rounded-lg text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStockModalProduct(null)}
                className="px-4 py-2 bg-white border border-[#D5C9BC] text-[#623E2A] text-sm rounded-lg"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#623E2A] text-white text-sm font-semibold rounded-lg"
              >
                تأكيد الإضافة
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: سجل حركة المنتج */}
      {movementModalProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3">
              <h3 className="font-bold text-[#623E2A]">سجل حركة: {movementModalProduct.name}</h3>
              <button type="button" onClick={() => setMovementModalProduct(null)} aria-label="إغلاق">
                <X className="w-5 h-5 text-[#623E2A]" />
              </button>
            </div>
            {selectedProductMovements.length === 0 ? (
              <p className="text-sm text-[#6E594D] py-6 text-center">لا توجد حركات مسجلة لهذا الصنف بعد.</p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {selectedProductMovements.map((m) => (
                  <div
                    key={m.id}
                    className="bg-white border border-[#D5C9BC] rounded-lg p-3 flex items-center justify-between text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-[#623E2A]">
                        {m.type === 'in'
                          ? 'دخول للمخزون'
                          : m.type === 'out'
                            ? 'خروج (بيع)'
                            : m.type === 'return'
                              ? 'مرتجع للمخزون'
                              : 'تعديل'}
                        : {m.type === 'out' ? `-${m.quantity}` : `+${m.quantity}`}
                      </p>
                      <p className="text-[#6E594D]">{m.note || '-'}</p>
                    </div>
                    <div className="text-left text-[#6E594D] tabular-nums">
                      <p>{m.dateStr}</p>
                      <p>{m.timeStr}</p>
                      <p>{m.actorName}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: طباعة بطاقة المنتج */}
      {printProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3 no-print">
              <h3 className="font-bold text-[#623E2A]">طباعة بطاقة الصنف</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-[#623E2A] text-white text-xs font-semibold rounded-lg"
                >
                  طباعة
                </button>
                <button type="button" onClick={() => setPrintProduct(null)} aria-label="إغلاق">
                  <X className="w-5 h-5 text-[#623E2A]" />
                </button>
              </div>
            </div>
            <div className="print-area bg-white border border-[#D5C9BC] rounded-lg p-5 space-y-3 text-center">
              <p className="text-xs text-[#6E594D]">{settings.companyName}</p>
              <h4 className="text-lg font-bold text-[#623E2A]">{printProduct.name}</h4>
              <p className="text-2xl font-bold tabular-nums text-[#2C1C14]">
                {formatCurrency(printProduct.sellPrice, settings.currency)}
              </p>
              <p className="text-sm font-mono tabular-nums border-t border-b border-[#EAE2D8] py-2">
                {printProduct.barcode || 'بدون باركود'}
              </p>
              <p className="text-xs text-[#6E594D] tabular-nums">
                الكمية المتوفرة: {printProduct.stock}
              </p>
            </div>
          </div>
        </div>
      )}

      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => setBarcode(code)}
        title="تصوير باركود المنتج"
      />
    </div>
  );
}
