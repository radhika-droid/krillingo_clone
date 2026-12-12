'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const QUERY_KEYS = {
  currentUser: ['currentUser'] as const,
  courses: ['courses'] as const,
  dashboard: ['dashboard'] as const,
  unit: (unitId: string) => ['unit', unitId] as const,
  lesson: (lessonId: string) => ['lesson', lessonId] as const,
  attempt: (attemptId: string) => ['attempt', attemptId] as const,
};

export function useCurrentUser() {
  return useQuery({
    queryKey: QUERY_KEYS.currentUser,
    queryFn: () => api.getCurrentUser(),
    staleTime: 60_000,
  });
}

export function useCourses() {
  return useQuery({
    queryKey: QUERY_KEYS.courses,
    queryFn: () => api.getCourses(),
    staleTime: 300_000,
  });
}

export function useDashboardSnapshot(enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.dashboard,
    queryFn: () => api.getDashboardSnapshot(),
    enabled,
  });
}

export function useUnitDetails(unitId: string) {
  return useQuery({
    queryKey: QUERY_KEYS.unit(unitId),
    queryFn: () => api.getUnitDetails(unitId),
    enabled: Boolean(unitId),
  });
}

export function useLessonSession(lessonId: string) {
  return useQuery({
    queryKey: QUERY_KEYS.lesson(lessonId),
    queryFn: () => api.getLessonSession(lessonId),
    enabled: Boolean(lessonId),
  });
}

export function useAttemptResult(attemptId: string | null) {
  return useQuery({
    queryKey: QUERY_KEYS.attempt(attemptId ?? 'none'),
    queryFn: () => api.getLessonAttemptResult(attemptId!),
    enabled: Boolean(attemptId),
  });
}

export function useInvalidateLearning() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: QUERY_KEYS.currentUser });
    qc.invalidateQueries({ queryKey: QUERY_KEYS.dashboard });
  };
}

export function useSwitchCourseMutation() {
  const invalidate = useInvalidateLearning();
  return useMutation({
    mutationFn: (courseId: string) => api.switchActiveCourse(courseId),
    onSuccess: () => invalidate(),
  });
}

export function useCompleteLessonMutation() {
  const qc = useQueryClient();
  const invalidate = useInvalidateLearning();
  return useMutation({
    mutationFn: (payload: Parameters<typeof api.completeLesson>[0]) =>
      api.completeLesson(payload),
    onSuccess: (result) => {
      qc.setQueryData(QUERY_KEYS.attempt(result.attemptId), result);
      invalidate();
    },
  });
}

export function useClaimQuestMutation() {
  const invalidate = useInvalidateLearning();
  return useMutation({
    mutationFn: (questId: string) => api.claimQuestReward(questId),
    onSuccess: () => invalidate(),
  });
}

export function useRefillHeartsMutation() {
  const invalidate = useInvalidateLearning();
  return useMutation({
    mutationFn: () => api.refillHeartsWithGems(),
    onSuccess: () => invalidate(),
  });
}

export function useRecoverHeartPracticeMutation() {
  const invalidate = useInvalidateLearning();
  return useMutation({
    mutationFn: () => api.recoverHeartPractice(),
    onSuccess: () => invalidate(),
  });
}

export function useBuyStreakFreezeMutation() {
  const invalidate = useInvalidateLearning();
  return useMutation({
    mutationFn: () => api.buyStreakFreeze(),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateSettingsMutation() {
  const invalidate = useInvalidateLearning();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.updateSettings>[0]) => api.updateSettings(input),
    onSuccess: () => invalidate(),
  });
}

export function useSimulateDayMutation() {
  const invalidate = useInvalidateLearning();
  return useMutation({
    mutationFn: () => api.simulateNextDayStreak(),
    onSuccess: () => invalidate(),
  });
}

export function useLeaderboard(sort: 'weekly' | 'all_time' = 'weekly', enabled = true) {
  return useQuery({
    queryKey: ['leaderboard', sort] as const,
    queryFn: () => api.getLeaderboard(sort),
    enabled,
    refetchInterval: 15_000,
  });
}

export function usePulseLeaderboardMutation(sort: 'weekly' | 'all_time' = 'weekly') {
  const qc = useQueryClient();
  const invalidate = useInvalidateLearning();
  return useMutation({
    mutationFn: () => api.pulseLeaderboardRivals(sort),
    onSuccess: (rows) => {
      qc.setQueryData(['leaderboard', sort], rows);
      invalidate();
    },
  });
}
