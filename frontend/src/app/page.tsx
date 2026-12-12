'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Flame, Headphones, Sparkles, Trophy, Volume2 } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { KrikoMascot, type KrikoMood } from '@/components/mascot/KrikoMascot';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useCourses } from '@/hooks/useLearningData';
import { useUiTranslations } from '@/lib/i18n';

const FALLBACK_COURSES = [
  { id: 'es-en', languageName: 'Spanish', flagEmoji: '🇪🇸' },
  { id: 'fr-en', languageName: 'French', flagEmoji: '🇫🇷' },
  { id: 'ja-en', languageName: 'Japanese', flagEmoji: '🇯🇵' },
  { id: 'de-en', languageName: 'German', flagEmoji: '🇩🇪' },
];

const HERO_MASCOT_SEQUENCE: KrikoMood[] = ['cheering', 'morphed', 'crowned', 'happy'];

export default function LandingPage() {
  const { data: courses } = useCourses();
  const { t } = useUiTranslations();
  const ribbonCourses = courses && courses.length > 0 ? courses : FALLBACK_COURSES;
  const [moodIdx, setMoodIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setMoodIdx((prev) => (prev + 1) % HERO_MASCOT_SEQUENCE.length);
    }, 2600);
    return () => clearInterval(timer);
  }, []);

  const currentMood = HERO_MASCOT_SEQUENCE[moodIdx];
  const quote = t.landing.mascotQuotes[moodIdx % t.landing.mascotQuotes.length];

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <PublicHeader />

      <main className="flex-1 animate-krill-page-in">
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div className="flex flex-col items-center lg:items-start text-center lg:text-left">
              <Badge tone="green" className="mb-4">
                <Sparkles className="h-3.5 w-3.5" />
                {t.landing.badge}
              </Badge>
              <h1 className="font-display text-4xl font-black tracking-tight text-slate-900 sm:text-5xl leading-[1.12]">
                {t.landing.heroPrefix}{' '}
                <span className="text-[#58CC02]">{t.landing.heroHighlight}</span>{' '}
                {t.landing.heroSuffix}
              </h1>
              <p className="mt-5 max-w-xl text-base sm:text-lg text-slate-600 leading-relaxed">
                {t.landing.heroDesc}
              </p>

              <div className="mt-8 flex w-full max-w-lg flex-col gap-3 sm:flex-row">
                <Link href="/onboarding" className="sm:flex-1">
                  <Button size="lg" fullWidth>
                    {t.landing.ctaPrimary}
                  </Button>
                </Link>
                <Link href="/login" className="sm:flex-1">
                  <Button variant="outline" size="lg" fullWidth>
                    {t.landing.ctaSecondary}
                  </Button>
                </Link>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center lg:justify-start gap-4 text-xs font-bold text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#58CC02]" />
                  {t.landing.highlightCourses}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Flame className="h-4 w-4 text-[#FF9600]" />
                  {t.landing.highlightStreaks}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Trophy className="h-4 w-4 text-[#FFC800]" />
                  {t.landing.highlightLeagues}
                </span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-md">
              <div className="absolute -inset-4 rounded-[36px] bg-gradient-to-br from-[#E8F9D9] via-[#E6F7FF] to-amber-50 blur-xl opacity-80" />
              <Card elevated padding="lg" className="relative rounded-3xl">
                <div className="flex items-center gap-4 mb-5">
                  <button
                    type="button"
                    onClick={() => setMoodIdx((prev) => (prev + 1) % HERO_MASCOT_SEQUENCE.length)}
                    aria-label="Play with Kriko mascot"
                    className="animate-krill-morph-jump shrink-0 cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58CC02]"
                  >
                    <KrikoMascot mood={currentMood} size={88} />
                  </button>
                  <div className="rounded-2xl border-2 border-[#E5E7EB] bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 transition-all duration-300">
                    {quote}
                  </div>
                </div>

                <div className="rounded-2xl border-2 border-[#84D8FF] bg-[#E6F7FF]/50 p-4 transition-transform duration-300 hover:-translate-y-0.5">
                  <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[#1188C4] mb-2">
                    <span>{t.landing.sampleChallenge}</span>
                    <span className="inline-flex items-center gap-1">
                      <Volume2 className="h-3.5 w-3.5" /> {t.landing.audioReady}
                    </span>
                  </div>
                  <p className="font-display text-lg font-extrabold text-slate-900">
                    {t.landing.sampleQuestion}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border-2 border-[#58CC02] bg-[#E8F9D9] px-3 py-2 text-sm font-bold text-[#2E7D00]">
                      ✓ Buenos días
                    </div>
                    <div className="rounded-xl border-2 border-[#E5E7EB] bg-white px-3 py-2 text-sm font-semibold text-slate-600">
                      Buenas noches
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>Unit 1 · Greetings & First Words</span>
                  <span className="text-[#58CC02] font-extrabold">+15 XP</span>
                </div>
              </Card>
            </div>
          </div>
        </section>

        <section className="border-y-2 border-[#E5E7EB] bg-[#F7F9FB] py-8">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="font-display text-sm font-extrabold uppercase tracking-wider text-slate-500">
                {t.landing.availableCourses}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {ribbonCourses.map((course) => (
                  <Link
                    key={course.id}
                    href={`/onboarding?course=${course.id}`}
                    className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#E5E7EB] bg-white px-4 py-2 text-sm font-bold text-slate-800 shadow-[0_2px_0_#E5E7EB] hover:border-[#1CB0F6] hover:-translate-y-0.5 transition-all"
                  >
                    <span className="text-lg">{course.flagEmoji}</span>
                    <span>{course.languageName}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="font-display text-3xl font-black text-slate-900">
              {t.landing.whyTitle}
            </h2>
            <p className="mt-3 text-slate-600">{t.landing.whyDesc}</p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <Card elevated className="transition-transform duration-300 hover:-translate-y-1">
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F9D9] text-[#58CC02]">
                <Headphones className="h-6 w-6" />
              </div>
              <h3 className="font-display text-xl font-extrabold text-slate-900">
                {t.landing.card1Title}
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {t.landing.card1Desc}
              </p>
            </Card>

            <Card elevated className="transition-transform duration-300 hover:-translate-y-1">
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-[#FF9600]">
                <Flame className="h-6 w-6" />
              </div>
              <h3 className="font-display text-xl font-extrabold text-slate-900">
                {t.landing.card2Title}
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {t.landing.card2Desc}
              </p>
            </Card>

            <Card elevated className="transition-transform duration-300 hover:-translate-y-1">
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6F7FF] text-[#1CB0F6]">
                <Trophy className="h-6 w-6" />
              </div>
              <h3 className="font-display text-xl font-extrabold text-slate-900">
                {t.landing.card3Title}
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {t.landing.card3Desc}
              </p>
            </Card>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-[#E5E7EB] bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 text-sm text-slate-500">
          <p className="font-semibold">{t.landing.footerTag}</p>
          <div className="flex items-center gap-6 font-bold">
            <Link href="/courses" className="hover:text-slate-800">
              {t.nav.courses}
            </Link>
            <Link href="/login" className="hover:text-slate-800">
              {t.nav.logIn}
            </Link>
            <Link href="/onboarding" className="hover:text-slate-800">
              {t.nav.getStarted}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
