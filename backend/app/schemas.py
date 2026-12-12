from pydantic import BaseModel, Field


class KeyPhraseSchema(BaseModel):
    phrase: str
    translation: str
    note: str | None = None


class UserSchema(BaseModel):
    id: str
    email: str
    displayName: str
    username: str
    avatarColor: str
    bio: str
    timezone: str
    activeCourseId: str | None
    onboardingCompleted: bool
    learningReason: str | None = None
    dailyGoalXp: int
    soundEffectsEnabled: bool
    ttsEnabled: bool
    isGuest: bool
    createdAt: str


class CourseSchema(BaseModel):
    id: str
    slug: str
    title: str
    languageName: str
    nativeLanguage: str
    flagEmoji: str
    accentColor: str
    description: str
    difficultyLabel: str
    totalUnits: int
    totalLessons: int
    isAvailable: bool


class UnitSchema(BaseModel):
    id: str
    courseId: str
    orderIndex: int
    title: str
    description: str
    themeColor: str
    guidebookSummary: str
    keyPhrases: list[KeyPhraseSchema]


class LessonSchema(BaseModel):
    id: str
    unitId: str
    courseId: str
    orderIndex: int
    title: str
    description: str
    xpReward: int
    estimatedMinutes: int
    exerciseCount: int


class ExerciseOptionSchema(BaseModel):
    id: str
    exerciseId: str
    text: str
    translation: str | None = None
    matchPairKey: str | None = None
    isCorrect: bool
    orderIndex: int
    audioText: str | None = None


class ExerciseSchema(BaseModel):
    id: str
    lessonId: str
    orderIndex: int
    type: str
    prompt: str
    sourceText: str | None = None
    targetLang: str | None = None
    correctAnswer: str
    acceptedAnswers: list[str]
    explanation: str
    hint: str | None = None
    options: list[ExerciseOptionSchema]


class UserProgressSchema(BaseModel):
    id: str
    userId: str
    lessonId: str
    courseId: str
    completed: bool
    bestAccuracy: int
    attemptsCount: int
    crownLevel: int
    lastCompletedAt: str | None = None


class UserStreakSchema(BaseModel):
    userId: str
    currentStreak: int
    longestStreak: int
    lastActivityDate: str | None = None
    streakFreezes: int
    activeDates: list[str]


class UserStatsSchema(BaseModel):
    userId: str
    totalXp: int
    weeklyXp: int
    todayXp: int
    hearts: int
    maxHearts: int
    gems: int
    lessonsCompleted: int
    perfectLessons: int
    leagueTier: str


class AchievementSchema(BaseModel):
    id: str
    code: str
    title: str
    description: str
    iconName: str
    category: str
    targetValue: int
    rewardGems: int
    unlocked: bool
    unlockedAt: str | None = None
    currentProgress: int


class LeaderboardEntrySchema(BaseModel):
    userId: str
    displayName: str
    username: str
    avatarColor: str
    weeklyXp: int
    totalXp: int
    currentStreak: int
    leagueTier: str
    rank: int
    isCurrentUser: bool


class QuestSchema(BaseModel):
    id: str
    code: str
    title: str
    description: str
    cadence: str
    metric: str
    targetValue: int
    currentValue: int
    rewardGems: int
    completed: bool
    claimed: bool


class CourseEnrollmentSchema(BaseModel):
    courseId: str
    enrolledAt: str
    lastAccessedAt: str


class DashboardSnapshotSchema(BaseModel):
    user: UserSchema
    courses: list[CourseSchema]
    enrollments: list[CourseEnrollmentSchema]
    activeCourse: CourseSchema
    units: list[UnitSchema]
    lessons: list[LessonSchema]
    progress: list[UserProgressSchema]
    stats: UserStatsSchema
    streak: UserStreakSchema
    quests: list[QuestSchema]
    achievements: list[AchievementSchema]
    leaderboard: list[LeaderboardEntrySchema]


class LessonSessionSchema(BaseModel):
    lesson: LessonSchema
    unit: UnitSchema
    course: CourseSchema
    exercises: list[ExerciseSchema]
    stats: UserStatsSchema
    isLocked: bool
    alreadyCompleted: bool


class UnitDetailSchema(BaseModel):
    unit: UnitSchema
    course: CourseSchema
    lessons: list[LessonSchema]
    progress: list[UserProgressSchema]


class LessonAttemptResultSchema(BaseModel):
    attemptId: str
    lessonId: str
    xpEarned: int
    accuracyBonusXp: int
    gemsEarned: int
    accuracyPercent: int
    correctCount: int
    totalCount: int
    streakAfter: int
    streakIncremented: bool
    alreadyClaimed: bool
    unlockedAchievements: list[AchievementSchema]
    completedAt: str


# Request Payloads
class GuestCreateRequest(BaseModel):
    preferredCourseId: str = "es-en"


class OnboardingRequest(BaseModel):
    displayName: str = Field(default="Explorer", min_length=1, max_length=60)
    courseId: str = "es-en"
    learningReason: str = "Travel & culture"
    dailyGoalXp: int = Field(default=30, ge=10, le=200)


class RegisterRequest(BaseModel):
    displayName: str = Field(min_length=2, max_length=60)
    email: str = Field(min_length=3, max_length=160)
    password: str = Field(min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: str
    password: str


class SettingsUpdateRequest(BaseModel):
    displayName: str = Field(min_length=2, max_length=60)
    bio: str = Field(default="", max_length=160)
    dailyGoalXp: int = Field(ge=10, le=200)
    timezone: str = "UTC"
    soundEffectsEnabled: bool = True
    ttsEnabled: bool = True


class SwitchCourseRequest(BaseModel):
    courseId: str


class CompleteLessonRequest(BaseModel):
    attemptId: str
    correctCount: int = Field(ge=0)
    totalCount: int = Field(gt=0)
    isTimedChallenge: bool = False
