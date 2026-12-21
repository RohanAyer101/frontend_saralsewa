import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { RiAlertLine, RiCheckboxCircleLine, RiInformationLine } from 'react-icons/ri';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const counter = useRef(0);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'info') => {
      const id = ++counter.current;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => removeToast(id), 4500);
    },
    [removeToast]
  );

  const value = useMemo(() => ({ toasts, showToast, removeToast }), [toasts, showToast, removeToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-container" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast ${toast.type === 'danger' || toast.type === 'error' ? 'danger' : toast.type === 'success' ? 'success' : 'info'}`}
            role="status"
          >
            {toast.type === 'danger' || toast.type === 'error' ? (
              <RiAlertLine className="h-4 w-4 shrink-0 text-red-500" aria-hidden="true" />
            ) : toast.type === 'success' ? (
              <RiCheckboxCircleLine className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
            ) : (
              <RiInformationLine className="h-4 w-4 shrink-0 text-blue-500" aria-hidden="true" />
            )}
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="text-slate-400 hover:text-slate-600 text-sm"
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
