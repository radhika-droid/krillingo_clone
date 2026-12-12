'use client';

import React from 'react';
import { Globe } from 'lucide-react';
import { UI_LOCALE_OPTIONS, useUiTranslations } from '@/lib/i18n';
import type { UiLocale } from '@/stores/localeStore';

interface LanguageSwitcherProps {
  variant?: 'pill' | 'compact';
  className?: string;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'pill',
  className = '',
}) => {
  const { locale, setLocale, t } = useUiTranslations();

  if (variant === 'compact') {
    return (
      <div
        role="group"
        aria-label={t.siteLanguage}
        className={`flex items-center gap-1 rounded-xl border-2 border-[#E5E7EB] bg-slate-50 p-1 ${className}`}
      >
        {UI_LOCALE_OPTIONS.map((opt) => {
          const active = opt.code === locale;
          return (
            <button
              key={opt.code}
              type="button"
              onClick={() => setLocale(opt.code)}
              aria-pressed={active}
              className={`flex-1 rounded-lg px-2 py-1 text-xs font-extrabold transition-colors cursor-pointer ${
                active
                  ? 'bg-white text-[#1188C4] shadow-xs border border-[#84D8FF]'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {opt.short}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <label
      className={`inline-flex items-center gap-2 rounded-2xl border-2 border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-extrabold text-slate-600 shadow-[0_2px_0_#E5E7EB] hover:border-[#1CB0F6] transition-colors cursor-pointer ${className}`}
    >
      <Globe className="h-3.5 w-3.5 text-[#1CB0F6] shrink-0" aria-hidden="true" />
      <span className="sr-only">{t.siteLanguage}</span>
      <select
        aria-label={t.siteLanguage}
        value={locale}
        onChange={(e) => setLocale(e.target.value as UiLocale)}
        className="bg-transparent font-extrabold text-slate-700 outline-none cursor-pointer pr-1"
      >
        {UI_LOCALE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code}>
            {opt.flag} {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
};
