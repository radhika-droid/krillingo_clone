'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, Heart, Lock, Timer, X, XCircle } from 'lucide-react';
import { ExerciseRenderer } from '@/components/lesson/ExerciseRenderer';
import { KrikoMascot } from '@/components/mascot/KrikoMascot';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { ProgressBar } from '@/components/ui/ProgressBar';
import {
  useCompleteLessonMutation,
  useCurrentUser,
  useLessonSession,
  useRecoverHeartPracticeMutation,
  useRefillHeartsMutation,
} from '@/hooks/useLearningData';
import { useSpeech } from '@/hooks/useSpeech';
import { api } from '@/lib/api';
import { validateExerciseAnswer } from '@/lib/answerValidation';
import { useLessonStore } from '@/stores/lessonStore';
import { useToastStore } from '@/stores/toastStore';

function LessonPageInner() {
  const params = useParams<{ lessonId: string }>();
  const lessonId = params?.lessonId ?? '';
  const searchParams = useSearchParams();
  const isTimed = searchParams.get('mode') === 'timed';
  const router = useRouter();

  const { data: user } = useCurrentUser();
  const { data: session, isLoading, error } = useLessonSession(lessonId);
  const completeMutation = useCompleteLessonMutation();
  const refillMutation = useRefillHeartsMutation();
  const recoverMutation = useRecoverHeartPracticeMutation();
  const pushToast = useToastStore((s) => s.pushToast);
  const [refillError, setRefillError] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(90);

  const {
    currentIndex,
    selectedOption,
    typedText,
    wordBankTokens,
    matchedPairsCount,
    checkStatus,
    correctCount,
    heartsLocal,
    exitModalOpen,
    outOfHeartsModalOpen,
    attemptId,
    initSession,
    setSelectedOption,
    setTypedText,
    setWordBankTokens,
    setMatchedPairsCount,
    setCheckResult,
    nextQuestion,
    setExitModalOpen,
    setOutOfHeartsModalOpen,
    restoreHeartsLocal,
  } = useLessonStore();

  const { speak, playChime } = useSpeech(
    user?.ttsEnabled ?? true,
    user?.soundEffectsEnabled ?? true
  );

  const initializedRef = useRef<string | null>(null);

  useEffect(() => {
    if (session && initializedRef.current !== session.lesson.id) {
      initializedRef.current = session.lesson.id;
      initSession(session.stats.hearts);
      setSecondsLeft(90);
    }
  }, [session, initSession]);

  useEffect(() => {
    if (!isTimed || !session || session.isLocked) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [isTimed, session]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center space-y-3">
          <KrikoMascot mood="thinking" size={88} className="mx-auto animate-krill-float" />
          <p className="font-display text-lg font-extrabold text-slate-600">
            Loading your lesson...
          </p>
        </div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F9FB] px-4">
        <Card className="max-w-md w-full text-center space-y-4">
          <h1 className="font-display text-xl font-extrabold">Lesson not found</h1>
          <Link href="/learn" className="block">
            <Button fullWidth>Back to Learning Path</Button>
          </Link>
        </Card>
      </div>
    );
  }

  if (session.isLocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F9FB] px-4">
        <Card elevated className="max-w-md w-full text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="font-display text-2xl font-black text-slate-900">Lesson Locked</h1>
          <p className="text-sm text-slate-600">
            Complete the previous lesson in {session.course.languageName} to unlock{' '}
            <strong>{session.lesson.title}</strong>.
          </p>
          <Link href="/learn" className="block">
            <Button fullWidth>Return to Learning Path</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const exercises = session.exercises;
  const currentExercise = exercises[currentIndex];
  const isPracticeMode = session.alreadyCompleted;

  const requiredPairs =
    currentExercise?.type === 'matching_pairs'
      ? new Set(currentExercise.options.map((o) => o.matchPairKey).filter(Boolean)).size
      : 0;

  const canCheck = Boolean(
    currentExercise &&
      (currentExercise.type === 'matching_pairs'
        ? matchedPairsCount >= requiredPairs
        : currentExercise.type === 'word_bank'
          ? wordBankTokens.length > 0
          : currentExercise.type === 'translation'
            ? typedText.trim().length > 0
            : selectedOption.length > 0)
  );

  const handleCheck = async () => {
    if (!currentExercise || checkStatus !== 'idle') return;
    if (!isPracticeMode && heartsLocal <= 0) {
      setOutOfHeartsModalOpen(true);
      return;
    }

    const isCorrect = validateExerciseAnswer(currentExercise, {
      selectedOption,
      typedText,
      wordBankTokens,
      matchedPairsCount,
    });

    setCheckResult(isCorrect, isPracticeMode);
    playChime(isCorrect ? 'correct' : 'wrong');

    if (!isCorrect && !isPracticeMode) {
      await api.deductHeart().catch(() => undefined);
    }
  };

  const handleContinue = async () => {
    if (currentIndex + 1 < exercises.length) {
      nextQuestion();
      return;
    }

    playChime('complete');
    const result = await completeMutation.mutateAsync({
      lessonId: session.lesson.id,
      attemptId,
      correctCount,
      totalCount: exercises.length,
      isTimedChallenge: isTimed && secondsLeft > 0,
    });
    router.replace(`/lesson/${session.lesson.id}/result?attemptId=${result.attemptId}`);
  };

  const handleSkip = async () => {
    if (!currentExercise || checkStatus !== 'idle') return;
    setCheckResult(false, isPracticeMode);
    playChime('wrong');
    if (!isPracticeMode) {
      await api.deductHeart().catch(() => undefined);
    }
  };

  const handleRefillHearts = async () => {
    setRefillError('');
    try {
      const updated = await refillMutation.mutateAsync();
      restoreHeartsLocal(updated.hearts);
      pushToast('Hearts refilled to 5/5!', 'green');
    } catch (err) {
      setRefillError(err instanceof Error ? err.message : 'Unable to refill hearts.');
    }
  };

  const handlePracticeRecover = async () => {
    setRefillError('');
    try {
      const updated = await recoverMutation.mutateAsync();
      restoreHeartsLocal(updated.hearts);
      pushToast('+1 Heart restored via practice!', 'blue');
    } catch (err) {
      setRefillError(err instanceof Error ? err.message : 'Unable to recover heart.');
    }
  };

  const mascotMood =
    checkStatus === 'correct' ? 'cheering' : checkStatus === 'incorrect' ? 'sad' : 'thinking';

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <header className="mx-auto flex w-full max-w-4xl items-center gap-4 px-4 py-6">
        <button
          type="button"
          onClick={() => setExitModalOpen(true)}
          aria-label="Exit lesson"
          className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <X className="h-6 w-6" />
        </button>

        <ProgressBar
          value={currentIndex + (checkStatus !== 'idle' ? 1 : 0)}
          max={exercises.length}
          label={`Question ${currentIndex + 1} of ${exercises.length}`}
        />

        {isTimed && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-black text-amber-800">
            <Timer className="h-3.5 w-3.5" />
            {secondsLeft}s
          </span>
        )}

        {isPracticeMode ? (
          <span className="shrink-0 rounded-full bg-[#E6F7FF] px-3 py-1 text-xs font-black uppercase text-[#1188C4]">
            Practice
          </span>
        ) : (
          <div
            className="flex shrink-0 items-center gap-1.5 font-display text-base font-black text-[#FF4B4B]"
            aria-label={`${heartsLocal} hearts remaining`}
          >
            <Heart className="h-5 w-5 fill-current" />
            <span>{heartsLocal}</span>
          </div>
        )}
      </header>

      <main className="mx-auto flex-1 w-full max-w-2xl px-4 pt-2 pb-40">
        {currentExercise && (
          <div className="space-y-6 animate-krill-pop" key={currentExercise.id}>
            <div className="flex items-center gap-4">
              <KrikoMascot mood={mascotMood} size={68} className="shrink-0" />
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-slate-400">
                  {session.lesson.title} · Question {currentIndex + 1} of {exercises.length}
                </p>
                <h1 className="font-display text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                  {currentExercise.prompt}
                </h1>
              </div>
            </div>

            <ExerciseRenderer
              exercise={currentExercise}
              checkStatus={checkStatus}
              selectedOption={selectedOption}
              typedText={typedText}
              wordBankTokens={wordBankTokens}
              onSelectOption={setSelectedOption}
              onTypeText={setTypedText}
              onWordBankChange={setWordBankTokens}
              onMatchedPairsChange={setMatchedPairsCount}
              onSpeak={speak}
            />
          </div>
        )}
      </main>

      <footer
        aria-live="polite"
        className={[
          'fixed inset-x-0 bottom-0 z-20 border-t-2',
          checkStatus === 'correct'
            ? 'border-[#B8EC8E] bg-[#D7FFB8]'
            : checkStatus === 'incorrect'
              ? 'border-[#FFB8B8] bg-[#FFDFE0]'
              : 'border-[#E5E7EB] bg-white',
        ].join(' ')}
      >
        <div className="mx-auto flex max-w-4xl flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 px-4 py-4 sm:py-5">
          {checkStatus === 'idle' ? (
            <>
              <Button key="skip-btn" variant="outline" size="md" onClick={handleSkip}>
                Skip
              </Button>
              <Button
                key="check-btn"
                size="lg"
                disabled={!canCheck}
                onClick={handleCheck}
                className="sm:min-w-[180px]"
              >
                Check
              </Button>
            </>
          ) : checkStatus === 'correct' ? (
            <>
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-8 w-8 shrink-0 text-[#46A302] mt-0.5" />
                <div>
                  <p className="font-display text-lg font-black text-[#2E7D00]">Nice job!</p>
                  <p className="text-sm font-semibold text-[#2E7D00]/90">
                    {currentExercise?.explanation}
                  </p>
                </div>
              </div>
              <Button
                key="continue-correct-btn"
                size="lg"
                loading={completeMutation.isPending}
                onClick={handleContinue}
                className="sm:min-w-[180px]"
              >
                {currentIndex + 1 < exercises.length ? 'Continue' : 'Finish Lesson'}
              </Button>
            </>
          ) : (
            <>
              <div className="flex items-start gap-3">
                <XCircle className="h-8 w-8 shrink-0 text-[#D32F2F] mt-0.5" />
                <div>
                  <p className="font-display text-lg font-black text-[#B91C1C]">
                    Correct solution:{' '}
                    <span className="underline decoration-2">
                      {currentExercise?.correctAnswer}
                    </span>
                  </p>
                  <p className="text-sm font-semibold text-[#B91C1C]/90">
                    {currentExercise?.explanation}
                  </p>
                </div>
              </div>
              <Button
                key="continue-wrong-btn"
                variant="danger"
                size="lg"
                loading={completeMutation.isPending}
                onClick={handleContinue}
                className="sm:min-w-[180px]"
              >
                {currentIndex + 1 < exercises.length ? 'Got it' : 'See Results'}
              </Button>
            </>
          )}
        </div>
      </footer>

      <Modal open={exitModalOpen} onClose={() => setExitModalOpen(false)} title="Wait, don’t go!">
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <KrikoMascot mood="sad" size={68} className="shrink-0" />
            <p className="text-sm font-medium text-slate-600">
              You’re making great progress. If you quit now, you’ll lose your progress for this
              lesson.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button fullWidth autoFocus onClick={() => setExitModalOpen(false)}>
              Keep Learning
            </Button>
            <Button
              fullWidth
              variant="danger"
              onClick={() => {
                setExitModalOpen(false);
                router.push('/learn');
              }}
            >
              End Session
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={outOfHeartsModalOpen}
        onClose={() => router.push('/learn')}
        title="You’re out of hearts!"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <KrikoMascot mood="sad" size={72} className="shrink-0" />
            <p className="text-sm font-medium text-slate-600">
              Refill 5 hearts for <strong>25 Gems</strong> to keep going, or visit the Shop to
              recover a heart with quick practice!
            </p>
          </div>
          {refillError && (
            <p className="text-xs font-bold text-rose-600 bg-rose-50 rounded-xl p-2.5">
              {refillError}
            </p>
          )}
          <div className="flex flex-col gap-2.5 pt-2">
            <Button
              fullWidth
              variant="secondary"
              loading={refillMutation.isPending}
              onClick={handleRefillHearts}
            >
              Refill Hearts (25 Gems)
            </Button>
            <Button
              fullWidth
              variant="primary"
              loading={recoverMutation.isPending}
              onClick={handlePracticeRecover}
            >
              Quick Practice (+1 Free Heart)
            </Button>
            <Button fullWidth variant="outline" onClick={() => router.push('/learn')}>
              Back to Learning Path
            </Button>
          </div>
        </div>
      </Modal>

      {/* Timed Challenge Time's Up Modal */}
      <Modal
        open={isTimed && secondsLeft === 0}
        onClose={() => router.push('/learn')}
        title="Time’s up!"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <KrikoMascot mood="sad" size={72} className="shrink-0" />
            <p className="text-sm font-medium text-slate-600">
              The 90-second Legendary sprint clock ran out! Retry for the +15 XP speed bonus or
              return to your path.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <Button
              fullWidth
              onClick={() => {
                initSession(session.stats.hearts);
                setSecondsLeft(90);
              }}
            >
              Retry Timed Sprint
            </Button>
            <Button fullWidth variant="outline" onClick={() => router.push('/learn')}>
              Back to Path
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function LessonPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <LessonPageInner />
    </Suspense>
  );
}
