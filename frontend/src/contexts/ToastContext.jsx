import React, { createContext, useContext, useState, useCallback } from 'react';
import {
  CheckCircle,
  AlertTriangle,
  XCircle,
  Info,
  X,
  Sparkles,
} from 'lucide-react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ type = 'success', message, title, duration = 4000 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const newToast = { id, type, message, title, duration };

      setToasts((prev) => [...prev, newToast]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }
      return id;
    },
    [removeToast]
  );

  const toast = {
    success: (message, title) => addToast({ type: 'success', message, title }),
    error: (message, title) => addToast({ type: 'error', message, title }),
    warning: (message, title) => addToast({ type: 'warning', message, title }),
    info: (message, title) => addToast({ type: 'info', message, title }),
    dismiss: removeToast,
  };

  return (
    <ToastContext.Provider value={{ toast, addToast, removeToast }}>
      {children}

      {/* Floating Toasts Container: Top-Center on Mobile, Top-Right on Desktop */}
      <div
        className="fixed top-4 left-4 right-4 sm:top-6 sm:right-6 sm:left-auto sm:max-w-md z-[9999] pointer-events-none flex flex-col gap-3"
        dir="rtl"
      >
        {toasts.map((t) => {
          const isSuccess = t.type === 'success';
          const isError = t.type === 'error';
          const isWarning = t.type === 'warning';
          const isInfo = t.type === 'info';

          return (
            <div
              key={t.id}
              className={`pointer-events-auto transform transition-all duration-300 ease-out translate-y-0 opacity-100 flex items-start gap-3.5 p-4 rounded-2xl bg-white/95 backdrop-blur-md border shadow-xl ${
                isSuccess
                  ? 'border-[#34A853]/30 shadow-[#34A853]/10'
                  : isError
                  ? 'border-rose-300 shadow-rose-500/10'
                  : isWarning
                  ? 'border-[#C8802E]/30 shadow-[#C8802E]/10'
                  : 'border-[#C8802E]/30 shadow-[#C8802E]/10'
              }`}
            >
              {/* Icon Badge */}
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isSuccess
                    ? 'bg-[#EAF7ED] text-[#34A853]'
                    : isError
                    ? 'bg-rose-50 text-rose-600'
                    : isWarning
                    ? 'bg-[#FAF3EA] text-[#C8802E]'
                    : 'bg-[#FAF3EA] text-[#C8802E]'
                }`}
              >
                {isSuccess && <CheckCircle className="w-5 h-5" />}
                {isError && <XCircle className="w-5 h-5" />}
                {isWarning && <AlertTriangle className="w-5 h-5" />}
                {isInfo && <Sparkles className="w-5 h-5" />}
              </div>

              {/* Text content */}
              <div className="flex-1 min-w-0 pt-0.5">
                {t.title && (
                  <h4 className="text-xs font-black text-[#111111] mb-0.5">
                    {t.title}
                  </h4>
                )}
                <p className="text-xs font-semibold text-[#111111] leading-relaxed break-words">
                  {t.message}
                </p>
              </div>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                className="p-1 rounded-lg text-[#999999] hover:text-[#111111] hover:bg-[#F7F7F7] transition shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
