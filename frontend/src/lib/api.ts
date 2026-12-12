import type {
  Course,
  DashboardSnapshot,
  LessonAttemptResult,
  LessonSession,
  Quest,
  UnitDetail,
  User,
  UserStats,
  UserStreak,
} from '@/types/domain';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const USER_ID_KEY = 'krillingo_active_user_id';

export function getStoredUserId(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(USER_ID_KEY);
}

export function setStoredUserId(userId: string | null): void {
  if (typeof window === 'undefined') return;
  if (userId) {
    localStorage.setItem(USER_ID_KEY, userId);
  } else {
    localStorage.removeItem(USER_ID_KEY);
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const userId = getStoredUserId();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (userId) {
    headers.set('X-User-Id', userId);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { detail?: string };
      if (data.detail) message = data.detail;
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export const api = {
  async getCurrentUser(): Promise<User | null> {
    const uid = getStoredUserId();
    if (!uid) return null;
    try {
      return await apiRequest<User>('/api/users/me');
    } catch {
      setStoredUserId(null);
      return null;
    }
  },

  async ensureGuestSession(preferredCourseId = 'es-en'): Promise<User> {
    const user = await apiRequest<User>('/api/auth/guest', {
      method: 'POST',
      body: JSON.stringify({ preferredCourseId }),
    });
    setStoredUserId(user.id);
    return user;
  },

  async startGuestOnboarding(input: {
    displayName: string;
    courseId: string;
    learningReason: string;
    dailyGoalXp: number;
  }): Promise<User> {
    const user = await apiRequest<User>('/api/auth/onboarding', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setStoredUserId(user.id);
    return user;
  },

  async signUp(input: { displayName: string; email: string; password: string }): Promise<User> {
    const user = await apiRequest<User>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setStoredUserId(user.id);
    return user;
  },

  async signIn(input: { email: string; password: string }): Promise<User> {
    const user = await apiRequest<User>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setStoredUserId(user.id);
    return user;
  },

  async signInDemoQuick(): Promise<User> {
    const user = await apiRequest<User>('/api/auth/demo-login', {
      method: 'POST',
    });
    setStoredUserId(user.id);
    return user;
  },

  signOut(): void {
    setStoredUserId(null);
  },

  async updateSettings(input: {
    displayName: string;
    bio: string;
    dailyGoalXp: number;
    timezone: string;
    soundEffectsEnabled: boolean;
    ttsEnabled: boolean;
  }): Promise<User> {
    return apiRequest<User>('/api/users/me/settings', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  async switchActiveCourse(courseId: string): Promise<User> {
    return apiRequest<User>('/api/users/me/course', {
      method: 'POST',
      body: JSON.stringify({ courseId }),
    });
  },

  async getCourses(): Promise<Course[]> {
    return apiRequest<Course[]>('/api/courses');
  },

  async getDashboardSnapshot(): Promise<DashboardSnapshot> {
    if (!getStoredUserId()) {
      await api.ensureGuestSession();
    }
    return apiRequest<DashboardSnapshot>('/api/dashboard');
  },

  async getUnitDetails(unitId: string): Promise<UnitDetail> {
    if (!getStoredUserId()) {
      await api.ensureGuestSession();
    }
    return apiRequest<UnitDetail>(`/api/units/${unitId}`);
  },

  async getLessonSession(lessonId: string): Promise<LessonSession> {
    if (!getStoredUserId()) {
      await api.ensureGuestSession();
    }
    return apiRequest<LessonSession>(`/api/lessons/${lessonId}`);
  },

  async completeLesson(payload: {
    lessonId: string;
    attemptId: string;
    correctCount: number;
    totalCount: number;
    isTimedChallenge?: boolean;
  }): Promise<LessonAttemptResult> {
    return apiRequest<LessonAttemptResult>(`/api/lessons/${payload.lessonId}/complete`, {
      method: 'POST',
      body: JSON.stringify({
        attemptId: payload.attemptId,
        correctCount: payload.correctCount,
        totalCount: payload.totalCount,
        isTimedChallenge: Boolean(payload.isTimedChallenge),
      }),
    });
  },

  async getLessonAttemptResult(attemptId: string): Promise<LessonAttemptResult | null> {
    try {
      return await apiRequest<LessonAttemptResult>(`/api/attempts/${attemptId}`);
    } catch {
      return null;
    }
  },

  async deductHeart(): Promise<UserStats> {
    return apiRequest<UserStats>('/api/hearts/deduct', { method: 'POST' });
  },

  async recoverHeartPractice(): Promise<UserStats> {
    return apiRequest<UserStats>('/api/hearts/practice-recover', { method: 'POST' });
  },

  async refillHeartsWithGems(): Promise<UserStats> {
    return apiRequest<UserStats>('/api/shop/refill-hearts', { method: 'POST' });
  },

  async buyStreakFreeze(): Promise<{ stats: UserStats; streak: UserStreak }> {
    return apiRequest<{ stats: UserStats; streak: UserStreak }>('/api/shop/streak-freeze', {
      method: 'POST',
    });
  },

  async claimQuestReward(questId: string): Promise<{ quests: Quest[]; stats: UserStats }> {
    return apiRequest<{ quests: Quest[]; stats: UserStats }>(`/api/quests/${questId}/claim`, {
      method: 'POST',
    });
  },

  async simulateNextDayStreak(): Promise<{ streak: UserStreak }> {
    return apiRequest<{ streak: UserStreak }>('/api/streaks/simulate-day', {
      method: 'POST',
    });
  },

  async getLeaderboard(sort: 'weekly' | 'all_time' = 'weekly'): Promise<import('@/types/domain').LeaderboardEntry[]> {
    if (!getStoredUserId()) {
      await api.ensureGuestSession();
    }
    return apiRequest(`/api/leaderboard?sort=${sort}`);
  },

  async pulseLeaderboardRivals(sort: 'weekly' | 'all_time' = 'weekly'): Promise<import('@/types/domain').LeaderboardEntry[]> {
    return apiRequest(`/api/leaderboard/pulse?sort=${sort}`, { method: 'POST' });
  },
};
