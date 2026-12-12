'use client';

import { create } from 'zustand';

export type UiLocale = 'en' | 'hi' | 'es';

interface LocaleState {
  locale: UiLocale;
  setLocale: (locale: UiLocale) => void;
  hydrateLocale: () => void;
}

export const useLocaleStore = create<LocaleState>((set) => ({
  locale: 'en',
  setLocale: (locale) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('krillingo_locale', locale);
      document.documentElement.lang = locale;
    }
    set({ locale });
  },
  hydrateLocale: () => {
    if (typeof window === 'undefined') return;
    const saved = window.localStorage.getItem('krillingo_locale');
    if (saved === 'en' || saved === 'hi' || saved === 'es') {
      document.documentElement.lang = saved;
      set({ locale: saved });
    }
  },
}));
