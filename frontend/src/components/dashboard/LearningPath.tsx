'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Check, Crown, Lock, Play, Star, Timer } from 'lucide-react';
import { useUiTranslations } from '@/lib/i18n';
import type { Lesson, Unit, UserProgress } from '@/types/domain';
import { KrikoMascot } from '../mascot/KrikoMascot';
import { Button } from '../ui/Button';

interface LearningPathProps {
  units: Unit[];
  lessons: Lesson[];
  progress: UserProgress[];
  activeLessonId: string | null;
}

const SNAKE_OFFSETS = [0, -44, -64, -36, 18, 56, 36];

export const LearningPath: React.FC<LearningPathProps> = ({
  units,
  lessons,
  progress,
  activeLessonId,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(activeLessonId);
  const { t } = useUiTranslations();
  const [mascotSide, setMascotSide] = useState<'left' | 'right'>('left');
  const [isTrailJumping, setIsTrailJumping] = useState(false);
  const jumpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleMascotHop = () => {
    if (isTrailJumping) return;
    if (jumpTimerRef.current) clearTimeout(jumpTimerRef.current);
    setIsTrailJumping(true);
    setMascotSide((prev) => (prev === 'left' ? 'right' : 'left'));
    jumpTimerRef.current = setTimeout(() => {
      setIsTrailJumping(false);
    }, 620);
  };
  const progressMap = new Map(progress.map((p) => [p.lessonId, p]));
  const completedSet = new Set(progress.filter((p) => p.completed).map((p) => p.lessonId));

  const orderedIds = lessons.map((l) => l.id);
  const isUnlocked = (lessonId: string) => {
    const idx = orderedIds.indexOf(lessonId);
    if (idx <= 0) return true;
    return completedSet.has(orderedIds[idx - 1]);
  };

  return (
    <div className="space-y-10">
      {units.map((unit) => {
        const unitLessons = lessons
          .filter((l) => l.unitId === unit.id)
          .sort((a, b) => a.orderIndex - b.orderIndex);

        return (
          <section key={unit.id} aria-labelledby={`unit-title-${unit.id}`}>
            {/* Unit Header Banner */}
            <div
              className="rounded-3xl p-5 sm:p-6 text-white shadow-[0_4px_0_rgba(0,0,0,0.14)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              style={{ backgroundColor: unit.themeColor }}
            >
              <div>
                <p className="text-xs font-black uppercase tracking-widest opacity-90">
                  Section 1 · Unit {unit.orderIndex}
                </p>
                <h2
                  id={`unit-title-${unit.id}`}
                  className="font-display text-xl sm:text-2xl font-black mt-0.5"
                >
                  {unit.title.replace(/^Unit \d+:\s*/, '')}
                </h2>
                <p className="mt-1 text-sm font-medium opacity-95">{unit.description}</p>
              </div>

              <Link
                href={`/learn/unit/${unit.id}`}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-white/40 bg-black/15 px-4 py-2.5 font-display text-xs font-extrabold uppercase tracking-wider text-white hover:bg-black/25 transition-colors shrink-0"
              >
                <BookOpen className="h-4 w-4" />
                Guidebook
              </Link>
            </div>

            {/* Serpentine Skill/Lesson Nodes with Progress Rings & Crowns */}
            <div className="relative flex flex-col items-center py-10 gap-8">
              {unitLessons.map((lesson, idx) => {
                const prog = progressMap.get(lesson.id);
                const completed = completedSet.has(lesson.id);
                const unlocked = isUnlocked(lesson.id);
                const isActive = lesson.id === activeLessonId;
                const isSelected = selectedNodeId === lesson.id;
                const offsetX = SNAKE_OFFSETS[idx % SNAKE_OFFSETS.length];
                const ringPct = completed ? prog?.bestAccuracy ?? 100 : isActive ? 25 : 0;
                const radius = 44;
                const circumference = 2 * Math.PI * radius;
                const dashOffset = circumference - (ringPct / 100) * circumference;

                return (
                  <div
                    key={lesson.id}
                    className="relative flex flex-col items-center"
                    style={{ transform: `translateX(${offsetX}px)` }}
                  >
                    {isActive && (
                      <div
                        data-testid="trail-mascot-slot"
                        data-side={mascotSide}
                        className="hidden sm:block absolute left-1/2 -top-3 z-20 transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
                        style={{
                          transform:
                            mascotSide === 'left'
                              ? 'translateX(calc(-50% - 124px))'
                              : 'translateX(calc(-50% + 124px))',
                        }}
                      >
                        <button
                          type="button"
                          onMouseEnter={handleMascotHop}
                          onClick={handleMascotHop}
                          aria-label="Hover or click to make Kriko jump across the trail"
                          className="flex flex-col items-center cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58CC02]"
                        >
                          <div
                            className={
                              isTrailJumping ? 'animate-krill-trail-arc' : 'animate-krill-float'
                            }
                          >
                            <div
                              className={`transition-transform duration-300 ${
                                mascotSide === 'right' ? '-scale-x-100' : ''
                              }`}
                            >
                              <KrikoMascot
                                mood={isTrailJumping ? 'morphed' : 'cheering'}
                                size={80}
                                decorative
                              />
                            </div>
                          </div>
                          <span className="mt-1 rounded-full border border-[#E5E7EB] bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-slate-500 shadow-xs whitespace-nowrap">
                            {t.learn.tapMascotHint}
                          </span>
                        </button>
                      </div>
                    )}

                    {isActive && (
                      <div className="mb-2 rounded-xl border-2 border-[#E5E7EB] bg-white px-3 py-1 font-display text-xs font-black uppercase tracking-wider text-[#58CC02] shadow-sm animate-bounce">
                        Start
                      </div>
                    )}

                    {/* Circular Progress Ring Wrapper */}
                    <div className="relative flex items-center justify-center p-2">
                      <svg
                        className="absolute inset-0 h-full w-full -rotate-90 pointer-events-none"
                        viewBox="0 0 100 100"
                        aria-hidden="true"
                      >
                        <circle
                          cx="50"
                          cy="50"
                          r={radius}
                          fill="none"
                          stroke="#E5E7EB"
                          strokeWidth="6"
                        />
                        {ringPct > 0 && (
                          <circle
                            cx="50"
                            cy="50"
                            r={radius}
                            fill="none"
                            stroke={completed ? '#FFC800' : '#58CC02'}
                            strokeWidth="6"
                            strokeLinecap="round"
                            strokeDasharray={circumference}
                            strokeDashoffset={dashOffset}
                          />
                        )}
                      </svg>

                      <button
                        type="button"
                        onClick={() => setSelectedNodeId(isSelected ? null : lesson.id)}
                        aria-expanded={isSelected}
                        aria-label={`${lesson.title} — ${
                          completed ? 'Completed' : unlocked ? 'Ready to start' : 'Locked'
                        }`}
                        className={[
                          'relative flex h-20 w-20 items-center justify-center rounded-full border-4 transition-transform cursor-pointer',
                          'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1CB0F6]/50',
                          completed
                            ? 'bg-[#FFC800] border-[#D99B00] text-amber-950 shadow-[0_6px_0_#D99B00] active:translate-y-1 active:shadow-none'
                            : isActive
                              ? 'bg-[#58CC02] border-[#46A302] text-white shadow-[0_6px_0_#46A302] animate-node-pulse active:translate-y-1 active:shadow-none'
                              : unlocked
                                ? 'bg-[#58CC02] border-[#46A302] text-white shadow-[0_6px_0_#46A302] active:translate-y-1 active:shadow-none'
                                : 'bg-slate-200 border-slate-300 text-slate-400 shadow-[0_6px_0_#CBD5E1]',
                        ].join(' ')}
                      >
                        {completed ? (
                          <Check className="h-9 w-9 stroke-[3]" />
                        ) : unlocked ? (
                          <Star className="h-8 w-8 fill-current" />
                        ) : (
                          <Lock className="h-7 w-7" />
                        )}
                      </button>

                      {/* Crown Level Badge */}
                      {completed && (
                        <span
                          title={`Crown level ${prog?.crownLevel ?? 1}`}
                          className="absolute -bottom-1 -right-1 flex items-center gap-0.5 rounded-full border-2 border-white bg-amber-500 px-2 py-0.5 text-[10px] font-black text-white shadow"
                        >
                          <Crown className="h-3 w-3 fill-current" />
                          {prog?.crownLevel ?? 1}
                        </span>
                      )}
                    </div>

                    <span className="mt-1.5 text-center font-display text-xs font-extrabold text-slate-700 max-w-[140px]">
                      {lesson.title}
                    </span>

                    {/* Node Action Popover */}
                    {isSelected && (
                      <div
                        className="mt-3 w-64 rounded-2xl border-2 border-[#E5E7EB] bg-white p-4 shadow-xl z-10 animate-krill-pop"
                        style={{ borderColor: unlocked ? unit.themeColor : '#E5E7EB' }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                            Lesson {lesson.orderIndex} of {unitLessons.length}
                          </span>
                          <span className="rounded-full bg-[#E8F9D9] px-2.5 py-0.5 text-[11px] font-black text-[#2E7D00]">
                            +{lesson.xpReward} XP
                          </span>
                        </div>
                        <h3 className="mt-1 font-display text-base font-extrabold text-slate-900">
                          {lesson.title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600">{lesson.description}</p>

                        <div className="mt-3.5 space-y-2">
                          {unlocked ? (
                            <>
                              <Link href={`/lesson/${lesson.id}`} className="block">
                                <Button
                                  fullWidth
                                  size="sm"
                                  variant={completed ? 'gold' : 'primary'}
                                >
                                  <Play className="h-3.5 w-3.5 fill-current" />
                                  {completed ? 'Practice Again' : 'Start Lesson'}
                                </Button>
                              </Link>
                              {completed && (
                                <Link href={`/lesson/${lesson.id}?mode=timed`} className="block">
                                  <Button fullWidth size="sm" variant="outline">
                                    <Timer className="h-3.5 w-3.5" />
                                    Timed Legendary (+5 XP)
                                  </Button>
                                </Link>
                              )}
                            </>
                          ) : (
                            <Button fullWidth size="sm" disabled>
                              <Lock className="h-3.5 w-3.5" />
                              Complete previous lesson
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
};
