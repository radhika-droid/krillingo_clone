import type { Exercise } from '@/types/domain';

export function normalizeAnswerText(input: string): string {
  return input
    .trim()
    .replace(/[’‘]/g, "'")
    .replace(/[¿¡?!.,;:]/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function validateExerciseAnswer(
  exercise: Exercise,
  submission: {
    selectedOption?: string;
    typedText?: string;
    wordBankTokens?: string[];
    matchedPairsCount?: number;
  }
): boolean {
  if (exercise.type === 'matching_pairs') {
    const requiredPairs = new Set(exercise.options.map((o) => o.matchPairKey).filter(Boolean)).size;
    return (submission.matchedPairsCount ?? 0) >= requiredPairs && requiredPairs > 0;
  }

  if (exercise.type === 'word_bank') {
    const built = normalizeAnswerText((submission.wordBankTokens ?? []).join(' '));
    const expected = normalizeAnswerText(exercise.correctAnswer);
    if (built === expected) return true;
    return (exercise.acceptedAnswers ?? []).some((ans) => normalizeAnswerText(ans) === built);
  }

  if (exercise.type === 'translation') {
    const typed = normalizeAnswerText(submission.typedText ?? '');
    if (!typed) return false;
    const candidates = [exercise.correctAnswer, ...(exercise.acceptedAnswers ?? [])];
    return candidates.some((c) => normalizeAnswerText(c) === typed);
  }

  const chosen = normalizeAnswerText(submission.selectedOption ?? '');
  if (!chosen) return false;
  const candidates = [exercise.correctAnswer, ...(exercise.acceptedAnswers ?? [])];
  return candidates.some((c) => normalizeAnswerText(c) === chosen);
}
