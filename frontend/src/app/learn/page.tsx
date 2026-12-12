'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Sparkles, Timer } from 'lucide-react';
import { LearningPath } from '@/components/dashboard/LearningPath';
import { RightStatsRail } from '@/components/dashboard/RightStatsRail';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useDashboardSnapshot } from '@/hooks/useLearningData';
import { useUiTranslations } from '@/lib/i18n';

export default function LearnDashboardPage() {
  const { data: snapshot, isLoading, error } = useDashboardSnapshot(true);
  const { t } = useUiTranslations();

  if (isLoading) {
    return (
      <AppShell>
        <div className="space-y-6 animate-pulse">
          <div className="h-28 rounded-3xl bg-slate-100" />
          <div className="h-36 rounded-3xl bg-slate-100" />
          <div className="mx-auto h-20 w-20 rounded-full bg-slate-100" />
        </div>
      </AppShell>
    );
  }

  if (error || !snapshot) {
    return (
      <AppShell>
        <Card className="text-center py-10">
          <h1 className="font-display text-xl font-extrabold text-slate-900">
            Could not load your learning path
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {error instanceof Error
              ? error.message
              : 'Unable to load your learning path right now. Please try again shortly.'}
          </p>
        </Card>
      </AppShell>
    );
  }

  const completedSet = new Set(
    snapshot.progress.filter((p) => p.completed).map((p) => p.lessonId)
  );
  const nextLesson =
    snapshot.lessons.find((l) => !completedSet.has(l.id)) ?? snapshot.lessons[0] ?? null;
  const completedCount = snapshot.lessons.filter((l) => completedSet.has(l.id)).length;

  const completedLesson = snapshot.lessons.find((l) => completedSet.has(l.id)) ?? null;

  return (
    <AppShell rightRail={<RightStatsRail snapshot={snapshot} />}>
      <div className="space-y-8">
        <Card elevated className="rounded-3xl bg-gradient-to-r from-[#F7F9FB] to-white">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="text-4xl">{snapshot.activeCourse.flagEmoji}</span>
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-black text-slate-900">
                  {snapshot.activeCourse.title}
                </h1>
                <p className="text-xs font-bold text-slate-500 mt-0.5">
                  {completedCount} / {snapshot.lessons.length} {t.learn.lessonsCompleted} ·{' '}
                  {snapshot.stats.totalXp} {t.learn.totalXp}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {completedLesson && (
                <Link href={`/lesson/${completedLesson.id}?mode=timed`}>
                  <Button variant="outline" size="sm">
                    <Timer className="h-4 w-4 text-[#CE82FF]" />
                    {t.learn.legendarySprint}
                  </Button>
                </Link>
              )}
              {nextLesson && (
                <Link href={`/lesson/${nextLesson.id}`}>
                  <Button size="sm">
                    <Sparkles className="h-4 w-4" />
                    {t.learn.continueLesson}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              )}
            </div>
          </div>

          <div className="mt-4">
            <ProgressBar
              value={completedCount}
              max={snapshot.lessons.length}
              heightClass="h-3"
              label="Course completion"
            />
          </div>
        </Card>

        <LearningPath
          units={snapshot.units}
          lessons={snapshot.lessons}
          progress={snapshot.progress}
          activeLessonId={nextLesson?.id ?? null}
        />
      </div>
    </AppShell>
  );
}
