import React from 'react';
import { AlertTriangle, Trash2, X, Loader2 } from 'lucide-react';

export const ConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'تأكيد الحذف',
  message = 'هل أنت متأكد من رغبتك في حذف هذا العنصر نهائياً؟ هذا الإجراء لا يمكن التراجع عنه.',
  itemTitle = '',
  confirmText = 'نعم، حذف نهائي',
  cancelText = 'إلغاء الأمر',
  loading = false,
  danger = true,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fadeIn"
      dir="rtl"
    >
      <div
        className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-[#E8E8E8] space-y-5 animate-scaleUp text-right"
        role="dialog"
        aria-modal="true"
      >
        {/* Header Icon & Close */}
        <div className="flex items-start justify-between gap-4">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              danger ? 'bg-rose-50 text-rose-600 border border-rose-100' : 'bg-[#FAF3EA] text-[#C8802E]'
            }`}
          >
            {danger ? <Trash2 className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-1.5 rounded-xl text-[#999999] hover:text-[#111111] hover:bg-[#F7F7F7] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Text */}
        <div className="space-y-2">
          <h3 className="text-lg font-black text-[#111111]">{title}</h3>
          <p className="text-xs text-[#999999] leading-relaxed">{message}</p>
          {itemTitle && (
            <div className="p-3 bg-[#F7F7F7] rounded-xl border border-[#E8E8E8] text-xs font-mono font-bold text-[#111111] mt-2 break-all">
              {itemTitle}
            </div>
          )}
        </div>

        {/* Buttons */}
        <div className="flex flex-col-reverse sm:flex-row items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="w-full sm:w-1/2 py-2.5 px-4 rounded-xl bg-[#F7F7F7] hover:bg-[#E8E8E8] text-[#111111] text-xs font-bold transition disabled:opacity-50 text-center"
          >
            {cancelText}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`w-full sm:w-1/2 py-2.5 px-4 rounded-xl text-white text-xs font-bold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50 ${
              danger
                ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20'
                : 'bg-[#C8802E] hover:bg-[#B36E22] shadow-[#C8802E]/20'
            }`}
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{loading ? 'جاري التنفيذ...' : confirmText}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
