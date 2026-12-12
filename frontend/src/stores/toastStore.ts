'use client';

import { create } from 'zustand';

export interface ToastItem {
  id: string;
  title: string;
  tone: 'green' | 'blue' | 'gold' | 'red';
}

interface ToastStore {
  toasts: ToastItem[];
  pushToast: (title: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  pushToast: (title, tone = 'green') => {
    const id = typeof crypto !== 'undefined' ? crypto.randomUUID() : `${Date.now()}`;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, title, tone }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3200);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
