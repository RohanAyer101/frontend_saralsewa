import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const ModalContext = createContext(null);

export function ModalProvider({ children }) {
  const [authModal, setAuthModal] = useState({ open: false, mode: 'LOGIN', email: '' });
  const [helpOpen, setHelpOpen] = useState(false);

  const openAuth = useCallback((mode = 'LOGIN', email = '') => {
    setHelpOpen(false);
    setAuthModal({ open: true, mode, email });
  }, []);

  const closeAuth = useCallback(() => {
    setAuthModal((prev) => ({ ...prev, open: false }));
  }, []);

  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  const value = useMemo(
    () => ({ authModal, openAuth, closeAuth, helpOpen, openHelp, closeHelp }),
    [authModal, openAuth, closeAuth, helpOpen, openHelp, closeHelp]
  );

  return <ModalContext.Provider value={value}>{children}</ModalContext.Provider>;
}

export function useModal() {
  const ctx = useContext(ModalContext);
  if (!ctx) throw new Error('useModal must be used inside ModalProvider');
  return ctx;
}
