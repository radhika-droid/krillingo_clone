'use client';

import React from 'react';
import Link from 'next/link';
import { Flame, Gem, Heart, Target, Trophy, Zap } from 'lucide-react';
import { useUiTranslations } from '@/lib/i18n';
import type { DashboardSnapshot } from '@/types/domain';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { ProgressBar } from '../ui/ProgressBar';

interface RightStatsRailProps {
  snapshot: DashboardSnapshot;
}

export const RightStatsRail: React.FC<RightStatsRailProps> = ({ snapshot }) => {
  const { t } = useUiTranslations();
  const { stats, streak, activeCourse, user, quests, leaderboard } = snapshot;
  const dailyQuests = quests.filter((q) => q.cadence === 'daily').slice(0, 3);
  const topPeers = leaderboard.slice(0, 4);

  return (
    <div className="sticky top-6 space-y-5">
      {/* Persistent Top Stats Strip */}
      <div className="flex items-center justify-between rounded-2xl border-2 border-[#E5E7EB] bg-white px-4 py-3">
        <Link
          href="/courses"
          title={`Active course: ${activeCourse.title}`}
          className="rounded-xl px-2 py-1 text-xl hover:bg-slate-100 transition-colors"
        >
          {activeCourse.flagEmoji}
        </Link>

        <div className="flex items-center gap-1 font-display text-sm font-black text-[#FF9600]" title="Daily Streak">
          <Flame className="h-5 w-5 fill-current" />
          <span>{streak.currentStreak}</span>
        </div>

        <div className="flex items-center gap-1 font-display text-sm font-black text-[#FFC800]" title="Total XP">
          <Zap className="h-5 w-5 fill-current" />
          <span>{stats.totalXp}</span>
        </div>

        <Link
          href="/shop"
          className="flex items-center gap-1 font-display text-sm font-black text-[#1CB0F6] hover:opacity-80"
          title="Gems"
        >
          <Gem className="h-5 w-5 fill-current" />
          <span>{stats.gems}</span>
        </Link>

        <Link
          href="/shop"
          className="flex items-center gap-1 font-display text-sm font-black text-[#FF4B4B] hover:opacity-80"
          title="Hearts"
        >
          <Heart className="h-5 w-5 fill-current" />
          <span>{stats.hearts}</span>
        </Link>
      </div>

      {/* Daily XP Goal Card */}
      <Card>
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-display text-base font-extrabold text-slate-900">{t.learn.dailyGoal}</h2>
          <span className="text-xs font-extrabold text-[#58CC02]">
            {stats.todayXp} / {user.dailyGoalXp} XP
          </span>
        </div>
        <ProgressBar
          value={stats.todayXp}
          max={user.dailyGoalXp}
          heightClass="h-3"
          label="Daily XP goal progress"
        />
        <p className="mt-2.5 text-xs font-medium text-slate-500">
          {stats.todayXp >= user.dailyGoalXp
            ? t.learn.goalSmashed
            : `${Math.max(0, user.dailyGoalXp - stats.todayXp)} ${t.learn.xpLeft}`}
        </p>
      </Card>

      {/* Daily Quests Widget */}
      <Card>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-[#FF9600]" />
            <h2 className="font-display text-base font-extrabold text-slate-900">{t.learn.dailyQuests}</h2>
          </div>
          <Link href="/quests" className="text-xs font-extrabold uppercase text-[#1CB0F6] hover:underline">
            {t.learn.viewAll}
          </Link>
        </div>

        <div className="space-y-3.5">
          {dailyQuests.map((quest) => (
            <div key={quest.id} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-700">{quest.title}</span>
                <span className="text-slate-500">
                  {quest.currentValue}/{quest.targetValue}
                </span>
              </div>
              <ProgressBar
                value={quest.currentValue}
                max={quest.targetValue}
                color={quest.completed ? '#58CC02' : '#FF9600'}
                heightClass="h-2.5"
                label={quest.title}
              />
            </div>
          ))}
        </div>
      </Card>

      {/* Leaderboard Preview Widget */}
      <Card>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#FFC800]" />
            <h2 className="font-display text-base font-extrabold text-slate-900">
              {stats.leagueTier} League
            </h2>
          </div>
          <Link
            href="/leaderboard"
            className="text-xs font-extrabold uppercase text-[#1CB0F6] hover:underline"
          >
            {t.learn.standings}
          </Link>
        </div>

        <div className="space-y-2">
          {topPeers.map((entry) => (
            <div
              key={entry.userId}
              className={`flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-bold ${
                entry.isCurrentUser ? 'bg-[#E6F7FF] text-[#0B69A3]' : 'text-slate-700'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-4 text-center font-black text-slate-400">{entry.rank}</span>
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black text-white"
                  style={{ backgroundColor: entry.avatarColor }}
                >
                  {entry.displayName.charAt(0)}
                </span>
                <span className="truncate">{entry.displayName}</span>
              </div>
              <span className="font-extrabold">{entry.weeklyXp} XP</span>
            </div>
          ))}
        </div>

        {stats.hearts < stats.maxHearts && (
          <div className="mt-4 pt-3 border-t-2 border-[#E5E7EB]">
            <Link href="/shop">
              <Button variant="outline" size="sm" fullWidth>
                {t.learn.refillHearts} ({stats.hearts}/{stats.maxHearts})
              </Button>
            </Link>
          </div>
        )}
      </Card>

      {/* Guest Save Progress CTA */}
      {user.isGuest && (
        <Card className="border-[#1CB0F6]/50 bg-[#E6F7FF]/35 space-y-3">
          <h2 className="font-display text-base font-extrabold text-slate-900">
            {t.learn.saveBannerTitle}
          </h2>
          <p className="text-xs font-medium text-slate-600">{t.learn.saveBannerDesc}</p>
          <div className="space-y-2">
            <Link href="/register" className="block">
              <Button size="sm" fullWidth>
                {t.nav.createProfile}
              </Button>
            </Link>
            <Link href="/login" className="block">
              <Button variant="outline" size="sm" fullWidth>
                {t.nav.logIn}
              </Button>
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
};
