'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Flame, LogOut, Settings as SettingsIcon } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  useDashboardSnapshot,
  useSimulateDayMutation,
  useUpdateSettingsMutation,
} from '@/hooks/useLearningData';
import { api } from '@/lib/api';
import { useUiTranslations } from '@/lib/i18n';
import { settingsSchema, type SettingsFormValues } from '@/lib/validationSchemas';
import { useToastStore } from '@/stores/toastStore';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';

const TIMEZONES = [
  'UTC',
  'Asia/Kolkata',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Madrid',
  'Asia/Tokyo',
];

export default function SettingsPage() {
  const { data: snapshot, isLoading } = useDashboardSnapshot(true);
  const user = snapshot?.user;
  const updateMutation = useUpdateSettingsMutation();
  const simulateDayMutation = useSimulateDayMutation();
  const pushToast = useToastStore((s) => s.pushToast);
  const { t } = useUiTranslations();
  const qc = useQueryClient();
  const router = useRouter();
  const [savedBanner, setSavedBanner] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
  });

  useEffect(() => {
    if (user) {
      reset({
        displayName: user.displayName,
        bio: user.bio,
        dailyGoalXp: user.dailyGoalXp,
        timezone: user.timezone,
        soundEffectsEnabled: user.soundEffectsEnabled,
        ttsEnabled: user.ttsEnabled,
      });
    }
  }, [user, reset]);

  const onSubmit = async (values: SettingsFormValues) => {
    setSavedBanner(false);
    await updateMutation.mutateAsync(values);
    setSavedBanner(true);
    pushToast(t.settings.savedSuccess, 'green');
  };

  const handleSignOut = () => {
    api.signOut();
    qc.clear();
    router.push('/login');
  };

  if (isLoading || !user) {
    return (
      <AppShell>
        <div className="h-64 rounded-3xl bg-slate-100 animate-pulse" />
      </AppShell>
    );
  }

  const tzOptions = TIMEZONES.includes(user.timezone)
    ? TIMEZONES
    : [user.timezone, ...TIMEZONES];

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge tone="slate" className="mb-2">
              <SettingsIcon className="h-3.5 w-3.5" />
              {t.settings.preferences}
            </Badge>
            <h1 className="font-display text-3xl font-black text-slate-900">{t.settings.title}</h1>
          </div>
          <LanguageSwitcher />
        </div>

        <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-extrabold text-slate-900">
              {t.settings.uiLanguage}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{t.settings.uiLanguageDesc}</p>
          </div>
          <LanguageSwitcher variant="compact" className="w-full sm:w-44" />
        </Card>

        {savedBanner && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-2xl border-2 border-[#B8EC8E] bg-[#E8F9D9] px-4 py-3 text-sm font-bold text-[#2E7D00]"
          >
            <CheckCircle2 className="h-5 w-5" />
            {t.settings.savedSuccess}
          </div>
        )}

        <Card elevated padding="lg">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label htmlFor="displayName" className="block text-sm font-bold text-slate-700 mb-1.5">
                Display Name
              </label>
              <input
                id="displayName"
                type="text"
                {...register('displayName')}
                className="w-full rounded-2xl border-2 border-[#E5E7EB] bg-slate-50 px-4 py-3 text-sm font-medium focus:border-[#1CB0F6] focus:bg-white focus:outline-none"
              />
              {errors.displayName && (
                <p className="mt-1 text-xs font-bold text-rose-600">
                  {errors.displayName.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="bio" className="block text-sm font-bold text-slate-700 mb-1.5">
                Bio
              </label>
              <textarea
                id="bio"
                rows={2}
                {...register('bio')}
                className="w-full rounded-2xl border-2 border-[#E5E7EB] bg-slate-50 px-4 py-3 text-sm font-medium focus:border-[#1CB0F6] focus:bg-white focus:outline-none resize-none"
              />
              {errors.bio && (
                <p className="mt-1 text-xs font-bold text-rose-600">{errors.bio.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="dailyGoalXp" className="block text-sm font-bold text-slate-700 mb-1.5">
                  Daily XP Goal
                </label>
                <select
                  id="dailyGoalXp"
                  {...register('dailyGoalXp', { valueAsNumber: true })}
                  className="w-full rounded-2xl border-2 border-[#E5E7EB] bg-slate-50 px-4 py-3 text-sm font-bold text-slate-800 focus:border-[#1CB0F6] focus:bg-white focus:outline-none"
                >
                  <option value={15}>15 XP · Casual</option>
                  <option value={30}>30 XP · Regular</option>
                  <option value={50}>50 XP · Serious</option>
                  <option value={75}>75 XP · Intense</option>
                </select>
              </div>

              <div>
                <label htmlFor="timezone" className="block text-sm font-bold text-slate-700 mb-1.5">
                  Streak Timezone
                </label>
                <select
                  id="timezone"
                  {...register('timezone')}
                  className="w-full rounded-2xl border-2 border-[#E5E7EB] bg-slate-50 px-4 py-3 text-sm font-bold text-slate-800 focus:border-[#1CB0F6] focus:bg-white focus:outline-none"
                >
                  {tzOptions.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t-2 border-[#E5E7EB]">
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <p className="font-display text-sm font-extrabold text-slate-900">Sound Effects</p>
                  <p className="text-xs text-slate-500">
                    Play subtle chimes on correct answers and lesson completion.
                  </p>
                </div>
                <input
                  type="checkbox"
                  {...register('soundEffectsEnabled')}
                  className="h-5 w-5 accent-[#58CC02] rounded cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <p className="font-display text-sm font-extrabold text-slate-900">
                    Spoken Audio (Text-to-Speech)
                  </p>
                  <p className="text-xs text-slate-500">
                    Pronounce foreign phrases during exercises and unit guidebooks.
                  </p>
                </div>
                <input
                  type="checkbox"
                  {...register('ttsEnabled')}
                  className="h-5 w-5 accent-[#58CC02] rounded cursor-pointer"
                />
              </label>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Button type="submit" loading={isSubmitting || updateMutation.isPending}>
                {t.settings.saveChanges}
              </Button>
              <Button type="button" variant="outline" onClick={handleSignOut}>
                <LogOut className="h-4 w-4" />
                {t.nav.signOut}
              </Button>
            </div>
          </form>
        </Card>

        {/* Daily Streak Day Simulation */}
        <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-amber-200 bg-amber-50/40">
          <div>
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-[#FF9600] fill-current" />
              <h2 className="font-display text-base font-extrabold text-slate-900">
                {t.settings.streakSimTitle} ({snapshot?.streak.currentStreak ?? 0} days)
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-600">{t.settings.streakSimDesc}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            loading={simulateDayMutation.isPending}
            onClick={async () => {
              const res = await simulateDayMutation.mutateAsync();
              pushToast(`Streak incremented to ${res.streak.currentStreak} days!`, 'gold');
            }}
            className="shrink-0"
          >
            {t.settings.simulatePlusDay}
          </Button>
        </Card>
      </div>
    </AppShell>
  );
}
