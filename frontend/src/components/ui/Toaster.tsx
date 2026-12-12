'use client';

import React from 'react';
import { CheckCircle2, Sparkles, X, XCircle } from 'lucide-react';
import { useToastStore, type ToastItem } from '@/stores/toastStore';

const TONE_STYLES: Record<ToastItem['tone'], string> = {
  green: 'border-[#46A302] bg-[#E8F9D9] text-[#2E7D00]',
  blue: 'border-[#1188C4] bg-[#E6F7FF] text-[#0B69A3]',
  gold: 'border-[#D99B00] bg-yellow-50 text-amber-950',
  red: 'border-[#D32F2F] bg-rose-50 text-rose-800',
};

export const Toaster: React.FC = () => {
  const { toasts, dismissToast } = useToastStore();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100%-2rem)] sm:w-auto pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 shadow-lg animate-krill-pop font-display text-sm font-extrabold ${TONE_STYLES[toast.tone]}`}
        >
          <div className="flex items-center gap-2">
            {toast.tone === 'red' ? (
              <XCircle className="h-4 w-4 shrink-0" />
            ) : toast.tone === 'gold' ? (
              <Sparkles className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{toast.title}</span>
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
