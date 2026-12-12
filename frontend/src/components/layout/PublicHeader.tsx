'use client';

import React from 'react';
import Link from 'next/link';
import { useCurrentUser } from '@/hooks/useLearningData';
import { useUiTranslations } from '@/lib/i18n';
import { Button } from '../ui/Button';
import { KrillingoLogo } from '../ui/KrillingoLogo';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';

export const PublicHeader: React.FC = () => {
  const { data: user } = useCurrentUser();
  const { t } = useUiTranslations();

  return (
    <header className="sticky top-0 z-30 border-b-2 border-[#E5E7EB] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <KrillingoLogo to="/" />
          <LanguageSwitcher className="hidden md:inline-flex" />
        </div>

        <nav aria-label="Primary" className="flex items-center gap-2 sm:gap-3">
          <LanguageSwitcher variant="compact" className="md:hidden" />
          <Link
            href="/courses"
            className="hidden sm:inline-flex rounded-xl px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            {t.nav.courses}
          </Link>
          {user && !user.isGuest ? (
            <Link href="/learn">
              <Button size="sm">{t.nav.continueLearning}</Button>
            </Link>
          ) : (
            <>
              <Link href="/login">
                <Button variant="outline" size="sm">
                  {t.nav.logIn}
                </Button>
              </Link>
              <Link href="/onboarding">
                <Button size="sm">{t.nav.getStarted}</Button>
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
};
