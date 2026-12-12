'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Award,
  BookOpen,
  Flame,
  Gem,
  Heart,
  LogOut,
  Moon,
  Settings,
  ShoppingBag,
  Sun,
  Target,
  Trophy,
  User as UserIcon,
  Zap,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useDashboardSnapshot } from '@/hooks/useLearningData';
import { api } from '@/lib/api';
import { useUiTranslations } from '@/lib/i18n';
import { KrillingoLogo } from '../ui/KrillingoLogo';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';

interface AppShellProps {
  children: React.ReactNode;
  rightRail?: React.ReactNode;
}

const NAV_ITEMS = [
  { to: '/learn', key: 'learn' as const, icon: BookOpen, color: 'text-[#58CC02]' },
  { to: '/quests', key: 'quests' as const, icon: Target, color: 'text-[#FF9600]' },
  { to: '/leaderboard', key: 'leaderboard' as const, icon: Trophy, color: 'text-[#FFC800]' },
  { to: '/achievements', key: 'badges' as const, icon: Award, color: 'text-[#CE82FF]' },
  { to: '/shop', key: 'shop' as const, icon: ShoppingBag, color: 'text-[#1CB0F6]' },
  { to: '/profile', key: 'profile' as const, icon: UserIcon, color: 'text-rose-500' },
  { to: '/settings', key: 'settings' as const, icon: Settings, color: 'text-slate-500' },
];

export const AppShell: React.FC<AppShellProps> = ({ children, rightRail }) => {
  const { data: snapshot } = useDashboardSnapshot(true);
  const { t } = useUiTranslations();
  const qc = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('krillingo_theme') === 'dark';
    setDark(saved);
    document.documentElement.classList.toggle('dark', saved);
  }, []);

  const toggleDark = () => {
    const next = !dark;
    setDark(next);
    localStorage.setItem('krillingo_theme', next ? 'dark' : 'light');
    document.documentElement.classList.toggle('dark', next);
  };

  const handleLogout = () => {
    api.signOut();
    qc.clear();
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-white text-slate-800">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col lg:border-r-2 lg:border-[#E5E7EB] lg:bg-white lg:px-4 lg:py-6">
        <div className="mb-6 px-2 flex items-center justify-between">
          <KrillingoLogo to="/learn" size="sm" />
          <button
            type="button"
            onClick={toggleDark}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={dark ? 'Light Mode' : 'Dark Mode'}
            className="rounded-xl border-2 border-[#E5E7EB] p-2 text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            {dark ? <Sun className="h-4 w-4 text-amber-500" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <nav aria-label="Main application" className="flex-1 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.to || pathname.startsWith(`${item.to}/`);
            return (
              <Link
                key={item.to}
                href={item.to}
                className={[
                  'flex items-center gap-3.5 rounded-2xl px-4 py-3 font-display text-sm font-extrabold uppercase tracking-wide transition-colors',
                  isActive
                    ? 'bg-[#E6F7FF] text-[#1188C4] border-2 border-[#84D8FF]'
                    : 'text-slate-600 border-2 border-transparent hover:bg-slate-100',
                ].join(' ')}
              >
                <Icon className={`h-5 w-5 ${item.color}`} aria-hidden="true" />
                <span>{t.nav[item.key]}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-4 border-t-2 border-[#E5E7EB] pt-4 space-y-2.5">
          <LanguageSwitcher variant="compact" />
          <Link
            href="/courses"
            className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
          >
            <span>{t.nav.switchCourse}</span>
            <span>{snapshot?.activeCourse.flagEmoji ?? '🌍'}</span>
          </Link>
          {snapshot?.user.isGuest ? (
            <Link
              href="/register"
              className="flex w-full items-center justify-center rounded-xl bg-[#58CC02] px-3 py-2 text-xs font-extrabold uppercase text-white hover:brightness-105"
            >
              {t.nav.createProfile}
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-bold text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>{t.nav.signOut}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile & Tablet Top Stats Bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b-2 border-[#E5E7EB] bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <KrillingoLogo to="/learn" size="sm" />
        {snapshot && (
          <div className="flex items-center gap-3 text-sm font-extrabold">
            <Link
              href="/courses"
              aria-label={`Active course: ${snapshot.activeCourse.languageName}`}
              className="rounded-lg border border-slate-200 px-2 py-1 text-base"
            >
              {snapshot.activeCourse.flagEmoji}
            </Link>
            <span className="flex items-center gap-1 text-[#FF9600]" title="Daily Streak">
              <Flame className="h-4 w-4 fill-current" />
              {snapshot.streak.currentStreak}
            </span>
            <span className="flex items-center gap-1 text-[#FFC800]" title="Total XP">
              <Zap className="h-4 w-4 fill-current" />
              {snapshot.stats.totalXp}
            </span>
            <span className="flex items-center gap-1 text-[#1CB0F6]" title="Gems">
              <Gem className="h-4 w-4 fill-current" />
              {snapshot.stats.gems}
            </span>
            <span className="flex items-center gap-1 text-[#FF4B4B]" title="Hearts">
              <Heart className="h-4 w-4 fill-current" />
              {snapshot.stats.hearts}
            </span>
          </div>
        )}
      </header>

      {/* Main Content + Optional Right Rail */}
      <div className="lg:pl-64">
        <div className="mx-auto flex max-w-6xl justify-center gap-8 px-4 pt-6 pb-24 sm:px-6 lg:pb-12">
          <main key={pathname} className="w-full max-w-[680px] min-w-0 animate-krill-page-in">
            {children}
          </main>
          {rightRail && (
            <aside className="hidden xl:block w-[336px] shrink-0 space-y-5">{rightRail}</aside>
          )}
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t-2 border-[#E5E7EB] bg-white py-2 lg:hidden"
      >
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.to;
          return (
            <Link
              key={item.to}
              href={item.to}
              className={[
                'flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-extrabold',
                isActive ? 'text-[#1188C4] bg-[#E6F7FF]' : 'text-slate-500',
              ].join(' ')}
            >
              <Icon className={`h-5 w-5 ${item.color}`} aria-hidden="true" />
              <span>{t.nav[item.key]}</span>
            </Link>
          );
        })}
        <Link
          href="/profile"
          className={[
            'flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-extrabold',
            pathname === '/profile' ? 'text-[#1188C4] bg-[#E6F7FF]' : 'text-slate-500',
          ].join(' ')}
        >
          <UserIcon className="h-5 w-5 text-rose-500" aria-hidden="true" />
          <span>{t.nav.profile}</span>
        </Link>
      </nav>
    </div>
  );
};
