'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Briefcase,
  Check,
  Compass,
  Flame,
  GraduationCap,
  HeartHandshake,
  Sparkles,
} from 'lucide-react';
import { KrikoMascot } from '@/components/mascot/KrikoMascot';
import { Button } from '@/components/ui/Button';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { QUERY_KEYS, useCourses } from '@/hooks/useLearningData';
import { api } from '@/lib/api';
import { useUiTranslations } from '@/lib/i18n';

const LEARNER_COUNTS: Record<string, string> = {
  'es-en': '41.8M learners',
  'fr-en': '22.5M learners',
  'ja-en': '17.6M learners',
  'de-en': '15.8M learners',
};

const FALLBACK_COURSES = [
  { id: 'es-en', languageName: 'Spanish', flagEmoji: '🇪🇸', totalLessons: 12 },
  { id: 'fr-en', languageName: 'French', flagEmoji: '🇫🇷', totalLessons: 6 },
  { id: 'ja-en', languageName: 'Japanese', flagEmoji: '🇯🇵', totalLessons: 3 },
  { id: 'de-en', languageName: 'German', flagEmoji: '🇩🇪', totalLessons: 3 },
];

const REASONS = [
  { id: 'Travel & culture', label: 'Travel & culture', icon: Compass },
  { id: 'Career & growth', label: 'Career & professional growth', icon: Briefcase },
  { id: 'School & study', label: 'Academic study', icon: GraduationCap },
  { id: 'Family & friends', label: 'Connect with people', icon: HeartHandshake },
];

const DAILY_GOALS = [
  { xp: 15, title: 'Casual', subtitle: '5 min / day · 15 XP' },
  { xp: 30, title: 'Regular', subtitle: '10 min / day · 30 XP' },
  { xp: 50, title: 'Serious', subtitle: '15 min / day · 50 XP' },
  { xp: 75, title: 'Intense', subtitle: '20 min / day · 75 XP' },
];

function OnboardingInner() {
  const router = useRouter();
  const { t } = useUiTranslations();
  const searchParams = useSearchParams();
  const preselectedCourse = searchParams.get('course');
  const qc = useQueryClient();
  const { data: coursesData } = useCourses();
  const courses = coursesData && coursesData.length > 0 ? coursesData : FALLBACK_COURSES;

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [displayName, setDisplayName] = useState('');
  const [courseId, setCourseId] = useState(
    courses.some((c) => c.id === preselectedCourse) ? preselectedCourse! : 'es-en'
  );
  const [learningReason, setLearningReason] = useState('Travel & culture');
  const [dailyGoalXp, setDailyGoalXp] = useState(30);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const selectedCourse = courses.find((c) => c.id === courseId) ?? courses[0];
  const friendlyName = displayName.trim() || 'Explorer';

  const handleFinish = async (launchFirstLesson: boolean) => {
    setSubmitting(true);
    setError('');
    try {
      await api.startGuestOnboarding({
        displayName: friendlyName,
        courseId,
        learningReason,
        dailyGoalXp,
      });
      await qc.invalidateQueries({ queryKey: QUERY_KEYS.currentUser });
      await qc.invalidateQueries({ queryKey: QUERY_KEYS.dashboard });

      if (launchFirstLesson) {
        const firstLessonId = `${courseId.split('-')[0]}-u1-l1`;
        router.replace(`/lesson/${firstLessonId}`);
      } else {
        router.replace('/learn');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start your learning path.');
    } finally {
      setSubmitting(false);
    }
  };

  const mascotPrompt =
    step === 1
      ? "Hi there! I'm Kriko. What should I call you?"
      : step === 2
        ? `Nice to meet you, ${friendlyName}! What would you like to learn?`
        : step === 3
          ? `Great choice! Why are you learning ${selectedCourse.languageName}?`
          : 'Pick a daily goal to build a steady habit!';

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <header className="mx-auto flex w-full max-w-3xl items-center gap-4 px-4 py-6">
        {step > 1 ? (
          <button
            type="button"
            aria-label="Previous step"
            onClick={() => setStep((s) => (s === 4 ? 3 : s === 3 ? 2 : 1))}
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        ) : (
          <Link href="/" aria-label="Back to home" className="rounded-xl p-2 text-slate-500 hover:bg-slate-100">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        )}
        <ProgressBar value={step} max={4} label="Onboarding progress" />
        <span className="text-xs font-extrabold text-slate-400 shrink-0">{step} / 4</span>
        <LanguageSwitcher variant="compact" className="hidden sm:flex shrink-0" />
      </header>

      <main key={step} className="mx-auto flex-1 w-full max-w-2xl px-4 pb-32 pt-2 animate-krill-page-in">
        <div className="flex items-center gap-4 mb-8">
          <KrikoMascot mood={step === 4 ? 'cheering' : 'happy'} size={76} className="shrink-0" />
          <div className="rounded-2xl border-2 border-[#E5E7EB] bg-slate-50 px-4 py-3 font-display text-lg font-extrabold text-slate-900">
            {mascotPrompt}
          </div>
        </div>

        {error && (
          <div role="alert" className="mb-4 rounded-2xl bg-rose-50 border-2 border-rose-200 p-3 text-sm font-bold text-rose-700">
            {error}
          </div>
        )}

        {step === 1 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setStep(2);
            }}
            className="space-y-5"
          >
            <div>
              <label
                htmlFor="learner-name"
                className="block font-display text-sm font-extrabold uppercase tracking-wider text-slate-500 mb-2"
              >
                Your First Name or Nickname
              </label>
              <input
                id="learner-name"
                type="text"
                autoFocus
                maxLength={40}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Maya, Arjun, Explorer..."
                className="w-full rounded-2xl border-2 border-[#E5E7EB] bg-[#F7F9FB] px-5 py-4 font-display text-xl font-extrabold text-slate-900 placeholder:text-slate-400 focus:border-[#1CB0F6] focus:bg-white focus:outline-none"
              />
              <p className="mt-2 text-xs font-medium text-slate-500">
                No account or password needed yet — dive straight into learning and save your
                profile whenever you’re ready.
              </p>
            </div>

            <div className="pt-2 text-sm font-semibold text-slate-500">
              Already have a Krillingo account?{' '}
              <Link href="/login" className="font-extrabold text-[#1CB0F6] hover:underline">
                Sign in here
              </Link>
            </div>
          </form>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <h1 className="font-display text-xl font-black text-slate-900 mb-4">
              I want to learn...
            </h1>
            <div className="grid gap-3.5 sm:grid-cols-2">
              {courses.map((course) => {
                const selected = course.id === courseId;
                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => setCourseId(course.id)}
                    className={[
                      'flex items-center justify-between gap-3 rounded-2xl border-2 p-4 text-left transition-all cursor-pointer',
                      selected
                        ? 'border-[#1CB0F6] bg-[#E6F7FF] shadow-[0_3px_0_#1CB0F6]'
                        : 'border-[#E5E7EB] bg-white shadow-[0_3px_0_#E5E7EB] hover:bg-slate-50',
                    ].join(' ')}
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="text-4xl">{course.flagEmoji}</span>
                      <div>
                        <p className="font-display text-lg font-extrabold text-slate-900">
                          {course.languageName}
                        </p>
                        <p className="text-xs font-semibold text-slate-500">
                          {LEARNER_COUNTS[course.id] ?? `${course.totalLessons} lessons`}
                        </p>
                      </div>
                    </div>
                    {selected && (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1CB0F6] text-white">
                        <Check className="h-4 w-4 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            {REASONS.map((reason) => {
              const Icon = reason.icon;
              const selected = learningReason === reason.id;
              return (
                <button
                  key={reason.id}
                  type="button"
                  onClick={() => setLearningReason(reason.id)}
                  className={[
                    'flex w-full items-center gap-4 rounded-2xl border-2 p-4 text-left transition-all cursor-pointer',
                    selected
                      ? 'border-[#1CB0F6] bg-[#E6F7FF] shadow-[0_3px_0_#1CB0F6]'
                      : 'border-[#E5E7EB] bg-white shadow-[0_3px_0_#E5E7EB] hover:bg-slate-50',
                  ].join(' ')}
                >
                  <div className="rounded-xl bg-white p-2.5 border border-slate-200 text-[#1CB0F6]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-display text-base font-extrabold text-slate-900">
                    {reason.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            {DAILY_GOALS.map((goal) => {
              const selected = dailyGoalXp === goal.xp;
              return (
                <button
                  key={goal.xp}
                  type="button"
                  onClick={() => setDailyGoalXp(goal.xp)}
                  className={[
                    'flex w-full items-center justify-between rounded-2xl border-2 p-4 text-left transition-all cursor-pointer',
                    selected
                      ? 'border-[#58CC02] bg-[#E8F9D9] shadow-[0_3px_0_#58CC02]'
                      : 'border-[#E5E7EB] bg-white shadow-[0_3px_0_#E5E7EB] hover:bg-slate-50',
                  ].join(' ')}
                >
                  <div className="flex items-center gap-3">
                    <Flame className="h-5 w-5 text-[#FF9600]" />
                    <span className="font-display text-base font-extrabold text-slate-900">
                      {goal.title}
                    </span>
                  </div>
                  <span className="text-sm font-bold text-slate-600">{goal.subtitle}</span>
                </button>
              );
            })}
          </div>
        )}
      </main>

      <footer className="fixed inset-x-0 bottom-0 border-t-2 border-[#E5E7EB] bg-white py-4">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4">
          {step < 4 ? (
            <div className="ml-auto">
              <Button size="lg" onClick={() => setStep((s) => (s === 1 ? 2 : s === 2 ? 3 : 4))}>
                {t.onboarding.continue}
              </Button>
            </div>
          ) : (
            <>
              <Button variant="outline" size="lg" disabled={submitting} onClick={() => handleFinish(false)}>
                Explore Path
              </Button>
              <Button size="lg" loading={submitting} onClick={() => handleFinish(true)}>
                <Sparkles className="h-4 w-4" />
                Start First Lesson
              </Button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <OnboardingInner />
    </Suspense>
  );
}
