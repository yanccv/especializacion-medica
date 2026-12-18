import * as React from 'react';
import { createContext, useContext, useState, useCallback } from 'react';

interface Toast {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'destructive' | 'success';
}

interface ToastContextType {
  toasts: Toast[];
  toast: (title: string, description?: string, variant?: 'default' | 'destructive' | 'success') => void;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((title: string, description?: string, variant: 'default' | 'destructive' | 'success' = 'default') => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id, title, description, variant }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 5000);
  }, []);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, toast, dismiss }}>
      {children}
      <div role="status" aria-live="polite" className="fixed top-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto flex w-full max-w-xs items-center gap-4 rounded-lg border p-4 shadow-lg" style={{ backgroundColor: t.variant === 'destructive' ? '#fef2f2' : t.variant === 'success' ? '#f0fdf4' : '#ffffff', borderColor: t.variant === 'destructive' ? '#fecaca' : t.variant === 'success' ? '#bbf7d0' : '#e5e7eb' }}>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${t.variant === 'destructive' ? 'bg-red-500' : t.variant === 'success' ? 'bg-green-500' : 'bg-blue-500'}`}>
              {t.variant === 'destructive' && '⚠️'}
              {t.variant === 'success' && '✅'}
              {t.variant === 'default' && 'ℹ️'}
            </div>
            <div className="text-sm">
              <div className="font-semibold">{t.title}</div>
              {t.description && <div className="text-xs text-muted-foreground">{t.description}</div>}
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within a ToastProvider');
  return context;
}