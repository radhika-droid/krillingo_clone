'use client';

import React, { useState } from 'react';
import { ArrowUpRight, Crown, Flame, Medal, RefreshCw, Trophy, Users } from 'lucide-react';
import { RightStatsRail } from '@/components/dashboard/RightStatsRail';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  useDashboardSnapshot,
  useLeaderboard,
  usePulseLeaderboardMutation,
} from '@/hooks/useLearningData';
import { useUiTranslations } from '@/lib/i18n';
import { useToastStore } from '@/stores/toastStore';

export default function LeaderboardPage() {
  const [sort, setSort] = useState<'weekly' | 'all_time'>('weekly');
  const { data: snapshot, isLoading } = useDashboardSnapshot(true);
  const { data: entries } = useLeaderboard(sort, Boolean(snapshot));
  const pulseMutation = usePulseLeaderboardMutation(sort);
  const pushToast = useToastStore((s) => s.pushToast);
  const { t } = useUiTranslations();

  if (isLoading || !snapshot) {
    return (
      <AppShell>
        <div className="h-64 rounded-3xl bg-slate-100 animate-pulse" />
      </AppShell>
    );
  }

  const rows =
    entries && entries.length > 0
      ? entries
      : sort === 'all_time'
        ? [...snapshot.leaderboard]
            .sort((a, b) => b.totalXp - a.totalXp)
            .map((entry, idx) => ({ ...entry, rank: idx + 1 }))
        : snapshot.leaderboard;
  const currentIdx = rows.findIndex((r) => r.isCurrentUser);
  const currentEntry = currentIdx >= 0 ? rows[currentIdx] : null;
  const personAhead = currentIdx > 0 ? rows[currentIdx - 1] : null;
  const scoreFor = (r: (typeof rows)[number]) => (sort === 'all_time' ? r.totalXp : r.weeklyXp);
  const xpGap =
    currentEntry && personAhead ? Math.max(1, scoreFor(personAhead) - scoreFor(currentEntry) + 1) : 0;

  return (
    <AppShell rightRail={<RightStatsRail snapshot={snapshot} />}>
      <div className="space-y-6">
        <Card className="rounded-3xl bg-gradient-to-r from-amber-50 via-yellow-50 to-white border-[#FFC800]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#FFC800] text-amber-950 shadow-[0_3px_0_#D99B00]">
                <Trophy className="h-7 w-7" />
              </div>
              <div>
                <Badge tone="gold" className="mb-1">
                  {t.leaderboard.badge}
                </Badge>
                <h1 className="font-display text-2xl font-black text-slate-900">
                  {snapshot.stats.leagueTier} {t.leaderboard.titleSuffix}
                </h1>
                <p className="text-sm font-medium text-slate-600">{t.leaderboard.subtitle}</p>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              loading={pulseMutation.isPending}
              onClick={async () => {
                await pulseMutation.mutateAsync();
                pushToast('League standings updated with live learner activity!', 'gold');
              }}
            >
              <RefreshCw className="h-4 w-4 text-[#FF9600]" />
              {t.leaderboard.simulateRivals}
            </Button>
          </div>
        </Card>

        {/* Live Rank Summary + Period Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-2xl border-2 border-[#E5E7EB] bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setSort('weekly')}
              className={`rounded-xl px-4 py-1.5 text-xs font-extrabold uppercase tracking-wide transition-colors cursor-pointer ${
                sort === 'weekly'
                  ? 'bg-white text-[#1188C4] shadow-xs border border-[#84D8FF]'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.leaderboard.weeklyTab}
            </button>
            <button
              type="button"
              onClick={() => setSort('all_time')}
              className={`rounded-xl px-4 py-1.5 text-xs font-extrabold uppercase tracking-wide transition-colors cursor-pointer ${
                sort === 'all_time'
                  ? 'bg-white text-[#1188C4] shadow-xs border border-[#84D8FF]'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.leaderboard.allTimeTab}
            </button>
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#58CC02]">
            <span className="h-2 w-2 rounded-full bg-[#58CC02] animate-pulse" />
            {t.leaderboard.autoUpdating}
          </span>
        </div>

        {currentEntry && (
          <Card className="flex flex-wrap items-center justify-between gap-3 border-[#84D8FF] bg-[#E6F7FF]/45">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1CB0F6] font-display text-base font-black text-white">
                #{currentEntry.rank}
              </div>
              <div>
                <p className="font-display text-sm font-black text-slate-900">
                  {t.leaderboard.youAreRank}: #{currentEntry.rank} · {scoreFor(currentEntry)} XP
                </p>
                <p className="text-xs font-semibold text-slate-600">
                  {currentEntry.rank <= 3
                    ? t.leaderboard.inPromoZone
                    : personAhead
                      ? `${xpGap} ${t.leaderboard.xpToNext} ${personAhead.displayName}`
                      : ''}
                </p>
              </div>
            </div>
            {personAhead && (
              <span className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-[#1188C4] border border-[#84D8FF]">
                <ArrowUpRight className="h-3.5 w-3.5" />+{xpGap} XP
              </span>
            )}
          </Card>
        )}

        <Card padding="none" className="overflow-hidden rounded-3xl">
          <div className="divide-y-2 divide-[#E5E7EB]">
            {rows.map((entry, idx) => {
              const isPromo = entry.rank <= 3;
              const showCutline = idx === 3;
              const mainXp = scoreFor(entry);
              return (
                <React.Fragment key={entry.userId}>
                  {showCutline && (
                    <div className="flex items-center justify-center gap-2 bg-[#E8F9D9]/70 px-4 py-1.5 text-[11px] font-black uppercase tracking-wider text-[#2E7D00]">
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      {t.leaderboard.promotionZoneLabel}
                    </div>
                  )}
                  <div
                    className={`flex items-center justify-between gap-4 px-5 py-4 transition-colors ${
                      entry.isCurrentUser ? 'bg-[#E6F7FF]' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-7 text-center font-display text-base font-black">
                        {entry.rank === 1 ? (
                          <Crown className="h-5 w-5 text-[#FFC800] mx-auto fill-current" />
                        ) : entry.rank <= 3 ? (
                          <Medal className="h-5 w-5 text-[#58CC02] mx-auto" />
                        ) : (
                          <span className="text-slate-400">{entry.rank}</span>
                        )}
                      </div>

                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-base font-black text-white"
                        style={{ backgroundColor: entry.avatarColor }}
                      >
                        {entry.displayName.charAt(0).toUpperCase()}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-display text-base font-extrabold text-slate-900">
                            {entry.displayName}
                          </p>
                          {entry.isCurrentUser && (
                            <Badge tone="blue">{t.leaderboard.youBadge}</Badge>
                          )}
                          {isPromo && (
                            <span className="hidden sm:inline text-[11px] font-black uppercase text-[#46A302]">
                              {entry.leagueTier}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-slate-500">
                          @{entry.username} ·{' '}
                          <span className="inline-flex items-center gap-0.5 text-[#FF9600]">
                            <Flame className="h-3 w-3 fill-current" /> {entry.currentStreak}d
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-display text-base font-black text-slate-900">
                        {mainXp} XP
                      </p>
                      <p className="text-[11px] font-bold text-slate-400">
                        {entry.totalXp} {t.leaderboard.lifetime}
                      </p>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </Card>

        <Card className="flex items-center justify-between gap-4 border-dashed bg-slate-50">
          <div className="flex items-center gap-3">
            <Users className="h-6 w-6 text-slate-400" />
            <div>
              <p className="font-display text-base font-extrabold text-slate-800">
                Friends & Study Clubs
              </p>
              <p className="text-xs text-slate-500">
                Follow friends and join weekly group quests.
              </p>
            </div>
          </div>
          <Badge tone="slate">Coming Soon</Badge>
        </Card>
      </div>
    </AppShell>
  );
}
