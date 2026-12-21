import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { RiAlertLine, RiQuestionLine } from 'react-icons/ri';

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const resolverRef = useRef(null);

  const confirm = useCallback((options) => {
    setDialog({
      title: 'Please confirm',
      message: 'Are you sure you want to continue?',
      confirmLabel: 'Confirm',
      cancelLabel: 'Cancel',
      danger: false,
      ...options
    });
    return new Promise((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const close = (result) => {
    setDialog(null);
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
  };

  const value = useMemo(() => ({ confirm }), [confirm]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      {dialog && (
        <div
          className="modal-overlay open fixed inset-0 z-[1200] flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
        >
          <div className="modal-container fade-in max-w-md">
            <div className="modal-header">
              <h3 id="confirm-dialog-title" className="font-heading font-extrabold text-lg">
                <span className="inline-flex items-center gap-2">
                  {dialog.danger ? (
                    <RiAlertLine className="h-5 w-5 text-red-500" aria-hidden="true" />
                  ) : (
                    <RiQuestionLine className="h-5 w-5 text-blue-500" aria-hidden="true" />
                  )}
                  {dialog.title}
                </span>
              </h3>
              <button type="button" className="modal-close" onClick={() => close(false)} aria-label="Close">
                ×
              </button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">{dialog.message}</p>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-outline" onClick={() => close(false)}>
                {dialog.cancelLabel}
              </button>
              <button
                type="button"
                className={`btn ${dialog.danger ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => close(true)}
                autoFocus
              >
                {dialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used inside ConfirmProvider');
  return ctx.confirm;
}
