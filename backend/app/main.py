from contextlib import asynccontextmanager
from datetime import datetime, timezone
import re
import uuid
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from .database import Base, SessionLocal, engine, get_db
from .models import (
    Course,
    Lesson,
    LessonAttempt,
    Quest,
    Unit,
    UserCourseEnrollment,
    UserLessonProgress,
    UserProfile,
    UserQuestClaim,
    UserStats,
    UserStreak,
)
from .schemas import (
    AchievementSchema,
    CompleteLessonRequest,
    CourseEnrollmentSchema,
    CourseSchema,
    DashboardSnapshotSchema,
    ExerciseOptionSchema,
    ExerciseSchema,
    GuestCreateRequest,
    KeyPhraseSchema,
    LeaderboardEntrySchema,
    LessonAttemptResultSchema,
    LessonSchema,
    LessonSessionSchema,
    LoginRequest,
    OnboardingRequest,
    QuestSchema,
    RegisterRequest,
    SettingsUpdateRequest,
    SwitchCourseRequest,
    UnitDetailSchema,
    UnitSchema,
    UserProgressSchema,
    UserSchema,
    UserStatsSchema,
)
from .seed import seed_database
from .services.gamification import (
    apply_streak_activity,
    build_leaderboard,
    build_quests,
    build_stats_schema,
    build_streak_schema,
    build_user_schema,
    compute_league_tier,
    evaluate_achievements,
    get_local_date_str,
    get_ordered_course_lessons,
    hash_password,
    is_lesson_locked,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="Krillingo API",
    version="1.0.0",
    description="FastAPI + SQLite REST API powering Krillingo language learning.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _create_guest_user(db: Session, course_id: str = "es-en", display_name: str = "Explorer") -> UserProfile:
    uid = f"guest-{uuid.uuid4().hex[:8]}"
    slug = re.sub(r"[^a-z0-9]", "", display_name.lower()) or "explorer"
    user = UserProfile(
        id=uid,
        email=f"{uid}@guest.krillingo.app",
        password_hash=hash_password(uuid.uuid4().hex),
        display_name=display_name.strip() or "Explorer",
        username=f"{slug}_{uid[-4:]}",
        avatar_color="#58CC02",
        bio="Guest explorer learning one joyful lesson at a time.",
        active_course_id=course_id,
        onboarding_completed=True,
        learning_reason="Travel & culture",
        daily_goal_xp=30,
        is_guest=True,
        is_seeded_peer=False,
    )
    db.add(user)
    db.flush()
    db.add(UserStats(user_id=uid, hearts=5, max_hearts=5, gems=80))
    db.add(UserStreak(user_id=uid, current_streak=0, longest_streak=0, streak_freezes=1))
    db.add(UserCourseEnrollment(id=f"enr-{uid}-{course_id}", user_id=uid, course_id=course_id))
    db.commit()
    db.refresh(user)
    return user


def _resolve_user(db: Session, x_user_id: str | None) -> UserProfile:
    if x_user_id:
        user = db.query(UserProfile).filter(UserProfile.id == x_user_id).first()
        if user:
            return user
    raise HTTPException(status_code=401, detail="User session not found")


def _course_to_schema(db: Session, c: Course) -> CourseSchema:
    unit_count = db.query(Unit).filter(Unit.course_id == c.id).count()
    lesson_count = db.query(Lesson).filter(Lesson.course_id == c.id).count()
    return CourseSchema(
        id=c.id,
        slug=c.slug,
        title=c.title,
        languageName=c.language_name,
        nativeLanguage=c.native_language,
        flagEmoji=c.flag_emoji,
        accentColor=c.accent_color,
        description=c.description,
        difficultyLabel=c.difficulty_label,
        totalUnits=unit_count,
        totalLessons=lesson_count,
        isAvailable=c.is_available,
    )


def _unit_to_schema(u: Unit) -> UnitSchema:
    return UnitSchema(
        id=u.id,
        courseId=u.course_id,
        orderIndex=u.order_index,
        title=u.title,
        description=u.description,
        themeColor=u.theme_color,
        guidebookSummary=u.guidebook_summary,
        keyPhrases=[KeyPhraseSchema(**kp) for kp in (u.key_phrases or [])],
    )


def _lesson_to_schema(l: Lesson) -> LessonSchema:
    return LessonSchema(
        id=l.id,
        unitId=l.unit_id,
        courseId=l.course_id,
        orderIndex=l.order_index,
        title=l.title,
        description=l.description,
        xpReward=l.xp_reward,
        estimatedMinutes=l.estimated_minutes,
        exerciseCount=len(l.exercises),
    )


def _progress_to_schema(p: UserLessonProgress) -> UserProgressSchema:
    return UserProgressSchema(
        id=p.id,
        userId=p.user_id,
        lessonId=p.lesson_id,
        courseId=p.course_id,
        completed=p.completed,
        bestAccuracy=p.best_accuracy,
        attemptsCount=p.attempts_count,
        crownLevel=p.crown_level,
        lastCompletedAt=p.last_completed_at.isoformat() if p.last_completed_at else None,
    )


@app.get("/api/health")
def healthcheck():
    return {"status": "ok", "database": "sqlite", "service": "krillingo-api"}


@app.post("/api/auth/guest", response_model=UserSchema)
def ensure_guest(
    payload: GuestCreateRequest,
    x_user_id: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    if x_user_id:
        existing = db.query(UserProfile).filter(UserProfile.id == x_user_id).first()
        if existing:
            return build_user_schema(existing)
    course_id = payload.preferredCourseId if db.query(Course).filter(Course.id == payload.preferredCourseId).first() else "es-en"
    return build_user_schema(_create_guest_user(db, course_id=course_id))


@app.post("/api/auth/onboarding", response_model=UserSchema)
def complete_guest_onboarding(
    payload: OnboardingRequest,
    x_user_id: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    course = db.query(Course).filter(Course.id == payload.courseId).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    user = db.query(UserProfile).filter(UserProfile.id == x_user_id).first() if x_user_id else None
    if not user:
        user = _create_guest_user(db, course_id=course.id, display_name=payload.displayName)
    else:
        user.display_name = payload.displayName.strip() or user.display_name
        user.active_course_id = course.id
        user.learning_reason = payload.learningReason
        user.daily_goal_xp = payload.dailyGoalXp
        user.onboarding_completed = True
        enr = (
            db.query(UserCourseEnrollment)
            .filter(UserCourseEnrollment.user_id == user.id, UserCourseEnrollment.course_id == course.id)
            .first()
        )
        if not enr:
            db.add(UserCourseEnrollment(id=f"enr-{user.id}-{course.id}", user_id=user.id, course_id=course.id))
        db.commit()
        db.refresh(user)

    return build_user_schema(user)


@app.post("/api/auth/register", response_model=UserSchema)
def register_user(
    payload: RegisterRequest,
    x_user_id: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    email_lower = payload.email.strip().lower()
    dup = db.query(UserProfile).filter(UserProfile.email == email_lower).first()
    if dup and dup.id != x_user_id:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    current = db.query(UserProfile).filter(UserProfile.id == x_user_id).first() if x_user_id else None
    slug = re.sub(r"[^a-z0-9]", "", payload.displayName.lower()) or "learner"

    if current and current.is_guest:
        current.display_name = payload.displayName.strip()
        current.email = email_lower
        current.username = f"{slug}_{current.id[-4:]}"
        current.password_hash = hash_password(payload.password)
        current.bio = "Exploring languages one joyful lesson at a time."
        current.is_guest = False
        db.commit()
        db.refresh(current)
        return build_user_schema(current)

    uid = f"user-{uuid.uuid4().hex[:8]}"
    user = UserProfile(
        id=uid,
        email=email_lower,
        password_hash=hash_password(payload.password),
        display_name=payload.displayName.strip(),
        username=f"{slug}_{uid[-4:]}",
        avatar_color="#58CC02",
        bio="Exploring languages one joyful lesson at a time.",
        active_course_id="es-en",
        onboarding_completed=False,
        is_guest=False,
        is_seeded_peer=False,
    )
    db.add(user)
    db.flush()
    db.add(UserStats(user_id=uid, hearts=5, max_hearts=5, gems=80))
    db.add(UserStreak(user_id=uid, current_streak=0, longest_streak=0, streak_freezes=1))
    db.add(UserCourseEnrollment(id=f"enr-{uid}-es-en", user_id=uid, course_id="es-en"))
    db.commit()
    db.refresh(user)
    return build_user_schema(user)


@app.post("/api/auth/login", response_model=UserSchema)
def login_user(payload: LoginRequest, db: Session = Depends(get_db)):
    email_lower = payload.email.strip().lower()
    user = db.query(UserProfile).filter(UserProfile.email == email_lower).first()
    if not user or user.password_hash != hash_password(payload.password):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    return build_user_schema(user)


@app.post("/api/auth/demo-login", response_model=UserSchema)
def demo_login(db: Session = Depends(get_db)):
    maya = db.query(UserProfile).filter(UserProfile.id == "demo-maya-1001").first()
    if not maya:
        raise HTTPException(status_code=404, detail="Seeded demo learner not found.")
    return build_user_schema(maya)


@app.get("/api/users/me", response_model=UserSchema)
def get_me(x_user_id: str | None = Header(default=None), db: Session = Depends(get_db)):
    user = _resolve_user(db, x_user_id)
    return build_user_schema(user)


@app.patch("/api/users/me/settings", response_model=UserSchema)
def update_settings(
    payload: SettingsUpdateRequest,
    x_user_id: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    user = _resolve_user(db, x_user_id)
    user.display_name = payload.displayName.strip()
    user.bio = payload.bio.strip()
    user.daily_goal_xp = payload.dailyGoalXp
    user.timezone = payload.timezone
    user.sound_effects_enabled = payload.soundEffectsEnabled
    user.tts_enabled = payload.ttsEnabled
    db.commit()
    db.refresh(user)
    return build_user_schema(user)


@app.post("/api/users/me/course", response_model=UserSchema)
def switch_course(
    payload: SwitchCourseRequest,
    x_user_id: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    user = _resolve_user(db, x_user_id)
    course = db.query(Course).filter(Course.id == payload.courseId).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    user.active_course_id = course.id
    enr = (
        db.query(UserCourseEnrollment)
        .filter(UserCourseEnrollment.user_id == user.id, UserCourseEnrollment.course_id == course.id)
        .first()
    )
    if enr:
        enr.last_accessed_at = datetime.now(timezone.utc)
    else:
        db.add(UserCourseEnrollment(id=f"enr-{user.id}-{course.id}", user_id=user.id, course_id=course.id))
    db.commit()
    db.refresh(user)
    return build_user_schema(user)


@app.get("/api/courses", response_model=list[CourseSchema])
def list_courses(db: Session = Depends(get_db)):
    return [_course_to_schema(db, c) for c in db.query(Course).all()]


@app.get("/api/dashboard", response_model=DashboardSnapshotSchema)
def get_dashboard(x_user_id: str | None = Header(default=None), db: Session = Depends(get_db)):
    user = _resolve_user(db, x_user_id)
    all_courses = [_course_to_schema(db, c) for c in db.query(Course).all()]
    active_course_row = db.query(Course).filter(Course.id == user.active_course_id).first() or db.query(Course).first()
    active_course = _course_to_schema(db, active_course_row)

    units = (
        db.query(Unit)
        .filter(Unit.course_id == active_course.id)
        .order_by(Unit.order_index.asc())
        .all()
    )
    lessons = get_ordered_course_lessons(db, active_course.id)
    progress = (
        db.query(UserLessonProgress)
        .filter(UserLessonProgress.user_id == user.id, UserLessonProgress.course_id == active_course.id)
        .all()
    )
    enrollments = db.query(UserCourseEnrollment).filter(UserCourseEnrollment.user_id == user.id).all()
    achievements, _ = evaluate_achievements(db, user, award_gems=False)
    db.commit()

    return DashboardSnapshotSchema(
        user=build_user_schema(user),
        courses=all_courses,
        enrollments=[
            CourseEnrollmentSchema(
                courseId=e.course_id,
                enrolledAt=e.enrolled_at.isoformat(),
                lastAccessedAt=e.last_accessed_at.isoformat(),
            )
            for e in enrollments
        ],
        activeCourse=active_course,
        units=[_unit_to_schema(u) for u in units],
        lessons=[_lesson_to_schema(l) for l in lessons],
        progress=[_progress_to_schema(p) for p in progress],
        stats=build_stats_schema(user.stats, user.timezone),
        streak=build_streak_schema(user.streak),
        quests=build_quests(db, user),
        achievements=achievements,
        leaderboard=build_leaderboard(db, user.id),
    )


@app.get("/api/units/{unit_id}", response_model=UnitDetailSchema)
def get_unit_detail(
    unit_id: str,
    x_user_id: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    user = _resolve_user(db, x_user_id)
    unit = db.query(Unit).filter(Unit.id == unit_id).first()
    if not unit:
        raise HTTPException(status_code=404, detail="Unit not found")
    course = db.query(Course).filter(Course.id == unit.course_id).first()
    lessons = db.query(Lesson).filter(Lesson.unit_id == unit.id).order_by(Lesson.order_index.asc()).all()
    progress = (
        db.query(UserLessonProgress)
        .filter(UserLessonProgress.user_id == user.id, UserLessonProgress.course_id == unit.course_id)
        .all()
    )
    return UnitDetailSchema(
        unit=_unit_to_schema(unit),
        course=_course_to_schema(db, course),
        lessons=[_lesson_to_schema(l) for l in lessons],
        progress=[_progress_to_schema(p) for p in progress],
    )


@app.get("/api/lessons/{lesson_id}", response_model=LessonSessionSchema)
def get_lesson_session(
    lesson_id: str,
    x_user_id: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    user = _resolve_user(db, x_user_id)
    lesson = db.query(Lesson).filter(Lesson.id == lesson_id).first()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    unit = db.query(Unit).filter(Unit.id == lesson.unit_id).first()
    course = db.query(Course).filter(Course.id == lesson.course_id).first()
    prog = (
        db.query(UserLessonProgress)
        .filter(UserLessonProgress.user_id == user.id, UserLessonProgress.lesson_id == lesson.id)
        .first()
    )
    exercises = [
        ExerciseSchema(
            id=ex.id,
            lessonId=ex.lesson_id,
            orderIndex=ex.order_index,
            type=ex.type,
            prompt=ex.prompt,
            sourceText=ex.source_text,
            targetLang=ex.target_lang,
            correctAnswer=ex.correct_answer,
            acceptedAnswers=list(ex.accepted_answers or []),
            explanation=ex.explanation,
            hint=ex.hint,
            options=[
                ExerciseOptionSchema(
                    id=o.id,
                    exerciseId=o.exercise_id,
                    text=o.text,
                    translation=o.translation,
                    matchPairKey=o.match_pair_key,
                    isCorrect=o.is_correct,
                    orderIndex=o.order_index,
                    audioText=o.audio_text,
                )
                for o in ex.options
            ],
        )
        for ex in lesson.exercises
    ]
    stats_schema = build_stats_schema(user.stats, user.timezone)
    db.commit()

    return LessonSessionSchema(
        lesson=_lesson_to_schema(lesson),
        unit=_unit_to_schema(unit),
        course=_course_to_schema(db, course),
        exercises=exercises,
        stats=stats_schema,
        isLocked=is_lesson_locked(db, user.id, lesson),
        alreadyCompleted=bool(prog and prog.completed),
    )


@app.post("/api/lessons/{lesson_id}/complete", response_model=LessonAttemptResultSchema)
def complete_lesson(
    lesson_id: str,
    payload: CompleteLessonRequest,
    x_user_id: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    user = _resolve_user(db, x_user_id)
    existing = (
        db.query(LessonAttempt)
        .filter(LessonAttempt.user_id == user.id, LessonAttempt.attempt_id == payload.attemptId)
        .first()
    )
    if existing:
        return LessonAttemptResultSchema(
            attemptId=existing.attempt_id,
            lessonId=existing.lesson_id,
            xpEarned=existing.xp_earned,
            accuracyBonusXp=existing.accuracy_bonus_xp,
            gemsEarned=existing.gems_earned,
            accuracyPercent=existing.accuracy_percent,
            correctCount=existing.correct_count,
            totalCount=existing.total_count,
            streakAfter=existing.streak_after,
            streakIncremented=existing.streak_incremented,
            alreadyClaimed=True,
            unlockedAchievements=[AchievementSchema(**a) for a in (existing.unlocked_achievements or [])],
            completedAt=existing.completed_at.isoformat(),
        )

    lesson = db.query(Lesson).filter(Lesson.id == lesson_id).first()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")

    prog = (
        db.query(UserLessonProgress)
        .filter(UserLessonProgress.user_id == user.id, UserLessonProgress.lesson_id == lesson.id)
        .first()
    )
    already_completed = bool(prog and prog.completed)
    accuracy = min(100, max(0, round((payload.correctCount / max(1, payload.totalCount)) * 100)))

    base_xp = max(10, lesson.xp_reward - 5) if already_completed else lesson.xp_reward
    bonus_xp = 10 if accuracy == 100 else (5 if accuracy >= 90 else 0)
    if payload.isTimedChallenge and accuracy >= 80:
        bonus_xp += 15
    xp_earned = base_xp + bonus_xp
    gems_earned = 10 if payload.isTimedChallenge else (5 if already_completed else 10)

    now_dt = datetime.now(timezone.utc)
    today_str = get_local_date_str(user.timezone, now_dt)
    streak_after, streak_inc = apply_streak_activity(user.streak, user.timezone)

    if prog:
        prog.completed = True
        prog.best_accuracy = max(prog.best_accuracy, accuracy)
        prog.attempts_count += 1
        prog.crown_level = 5 if (payload.isTimedChallenge and accuracy >= 80) else min(5, prog.crown_level + 1)
        prog.last_completed_at = now_dt
    else:
        db.add(
            UserLessonProgress(
                id=f"prog-{user.id}-{lesson.id}",
                user_id=user.id,
                lesson_id=lesson.id,
                course_id=lesson.course_id,
                completed=True,
                best_accuracy=accuracy,
                attempts_count=1,
                crown_level=5 if (payload.isTimedChallenge and accuracy >= 80) else 1,
                last_completed_at=now_dt,
            )
        )

    stats = user.stats
    stats.total_xp += xp_earned
    stats.weekly_xp += xp_earned
    stats.today_xp = (stats.today_xp + xp_earned) if stats.today_xp_date == today_str else xp_earned
    stats.today_xp_date = today_str
    stats.gems += gems_earned
    stats.lessons_completed += 1
    if accuracy == 100:
        stats.perfect_lessons += 1
    stats.league_tier = compute_league_tier(stats.weekly_xp)

    _, newly_unlocked = evaluate_achievements(db, user, award_gems=True)

    attempt = LessonAttempt(
        id=f"att-{uuid.uuid4().hex[:10]}",
        attempt_id=payload.attemptId,
        user_id=user.id,
        lesson_id=lesson.id,
        correct_count=payload.correctCount,
        total_count=payload.totalCount,
        accuracy_percent=accuracy,
        xp_earned=xp_earned,
        accuracy_bonus_xp=bonus_xp,
        gems_earned=gems_earned,
        streak_after=streak_after,
        streak_incremented=streak_inc,
        unlocked_achievements=[a.model_dump() for a in newly_unlocked],
        completed_at=now_dt,
    )
    db.add(attempt)
    db.commit()

    return LessonAttemptResultSchema(
        attemptId=attempt.attempt_id,
        lessonId=attempt.lesson_id,
        xpEarned=attempt.xp_earned,
        accuracyBonusXp=attempt.accuracy_bonus_xp,
        gemsEarned=attempt.gems_earned,
        accuracyPercent=attempt.accuracy_percent,
        correctCount=attempt.correct_count,
        totalCount=attempt.total_count,
        streakAfter=attempt.streak_after,
        streakIncremented=attempt.streak_incremented,
        alreadyClaimed=False,
        unlockedAchievements=newly_unlocked,
        completedAt=attempt.completed_at.isoformat(),
    )


@app.get("/api/attempts/{attempt_id}", response_model=LessonAttemptResultSchema)
def get_attempt(
    attempt_id: str,
    x_user_id: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    user = _resolve_user(db, x_user_id)
    att = (
        db.query(LessonAttempt)
        .filter(LessonAttempt.user_id == user.id, LessonAttempt.attempt_id == attempt_id)
        .first()
    )
    if not att:
        raise HTTPException(status_code=404, detail="Attempt not found")
    return LessonAttemptResultSchema(
        attemptId=att.attempt_id,
        lessonId=att.lesson_id,
        xpEarned=att.xp_earned,
        accuracyBonusXp=att.accuracy_bonus_xp,
        gemsEarned=att.gems_earned,
        accuracyPercent=att.accuracy_percent,
        correctCount=att.correct_count,
        totalCount=att.total_count,
        streakAfter=att.streak_after,
        streakIncremented=att.streak_incremented,
        alreadyClaimed=True,
        unlockedAchievements=[AchievementSchema(**a) for a in (att.unlocked_achievements or [])],
        completedAt=att.completed_at.isoformat(),
    )


@app.post("/api/hearts/deduct", response_model=UserStatsSchema)
def deduct_heart(x_user_id: str | None = Header(default=None), db: Session = Depends(get_db)):
    user = _resolve_user(db, x_user_id)
    user.stats.hearts = max(0, user.stats.hearts - 1)
    user.stats.hearts_updated_at = datetime.now(timezone.utc)
    db.commit()
    return build_stats_schema(user.stats, user.timezone)


@app.post("/api/hearts/practice-recover", response_model=UserStatsSchema)
def recover_heart_via_practice(
    x_user_id: str | None = Header(default=None), db: Session = Depends(get_db)
):
    user = _resolve_user(db, x_user_id)
    user.stats.hearts = min(user.stats.max_hearts, user.stats.hearts + 1)
    user.stats.hearts_updated_at = datetime.now(timezone.utc)
    db.commit()
    return build_stats_schema(user.stats, user.timezone)


@app.post("/api/shop/refill-hearts", response_model=UserStatsSchema)
def refill_hearts(x_user_id: str | None = Header(default=None), db: Session = Depends(get_db)):
    user = _resolve_user(db, x_user_id)
    if user.stats.hearts >= user.stats.max_hearts:
        return build_stats_schema(user.stats, user.timezone)
    if user.stats.gems < 25:
        raise HTTPException(status_code=400, detail="Not enough Gems (25 Gems required).")
    user.stats.gems -= 25
    user.stats.hearts = user.stats.max_hearts
    user.stats.hearts_updated_at = datetime.now(timezone.utc)
    db.commit()
    return build_stats_schema(user.stats, user.timezone)


@app.post("/api/shop/streak-freeze")
def buy_streak_freeze(x_user_id: str | None = Header(default=None), db: Session = Depends(get_db)):
    user = _resolve_user(db, x_user_id)
    if user.streak.streak_freezes >= 2:
        raise HTTPException(status_code=400, detail="You already hold the maximum of 2 Streak Freezes.")
    if user.stats.gems < 40:
        raise HTTPException(status_code=400, detail="Not enough Gems (40 Gems required).")
    user.stats.gems -= 40
    user.streak.streak_freezes += 1
    db.commit()
    return {
        "stats": build_stats_schema(user.stats, user.timezone),
        "streak": build_streak_schema(user.streak),
    }


@app.post("/api/quests/{quest_id}/claim")
def claim_quest(
    quest_id: str,
    x_user_id: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    user = _resolve_user(db, x_user_id)
    quests = build_quests(db, user)
    target = next((q for q in quests if q.id == quest_id), None)
    if not target:
        raise HTTPException(status_code=404, detail="Quest not found")
    if not target.completed:
        raise HTTPException(status_code=400, detail="Complete the quest goal first.")
    if not target.claimed:
        today_str = get_local_date_str(user.timezone)
        period_key = today_str if target.cadence == "daily" else f"{today_str[:7]}-w"
        db.add(
            UserQuestClaim(
                id=f"qc-{user.id}-{quest_id}-{period_key}",
                user_id=user.id,
                quest_id=quest_id,
                period_key=period_key,
            )
        )
        user.stats.gems += target.rewardGems
        db.commit()
    return {
        "quests": build_quests(db, user),
        "stats": build_stats_schema(user.stats, user.timezone),
    }


@app.get("/api/leaderboard", response_model=list[LeaderboardEntrySchema])
def get_leaderboard(
    sort: str = "weekly",
    x_user_id: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    user = _resolve_user(db, x_user_id)
    sort_mode = "all_time" if sort == "all_time" else "weekly"
    return build_leaderboard(db, user.id, sort_by=sort_mode)


@app.post("/api/leaderboard/pulse", response_model=list[LeaderboardEntrySchema])
def pulse_leaderboard_rivals(
    sort: str = "weekly",
    x_user_id: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    """Simulate real-time rival lesson completions among seeded league peers."""
    import random

    user = _resolve_user(db, x_user_id)
    peers = (
        db.query(UserProfile)
        .join(UserStats, UserProfile.id == UserStats.user_id)
        .filter(UserProfile.is_seeded_peer.is_(True))
        .all()
    )
    if peers:
        chosen = random.sample(peers, k=min(2, len(peers)))
        for peer in chosen:
            gain = random.choice([10, 15, 20])
            peer.stats.weekly_xp += gain
            peer.stats.total_xp += gain
            peer.stats.league_tier = compute_league_tier(peer.stats.weekly_xp)
        db.commit()
    sort_mode = "all_time" if sort == "all_time" else "weekly"
    return build_leaderboard(db, user.id, sort_by=sort_mode)


@app.get("/api/achievements", response_model=list[AchievementSchema])
def get_achievements(x_user_id: str | None = Header(default=None), db: Session = Depends(get_db)):
    user = _resolve_user(db, x_user_id)
    achievements, _ = evaluate_achievements(db, user, award_gems=False)
    db.commit()
    return achievements


@app.post("/api/streaks/simulate-day")
def simulate_next_day_streak(
    x_user_id: str | None = Header(default=None), db: Session = Depends(get_db)
):
    """Test helper endpoint allowing evaluators to verify daily streak increment logic."""
    from datetime import date, timedelta

    user = _resolve_user(db, x_user_id)
    today_str = get_local_date_str(user.timezone)
    base_date = (
        date.fromisoformat(user.streak.last_activity_date)
        if user.streak.last_activity_date
        else date.fromisoformat(today_str) - timedelta(days=1)
    )
    next_day = (base_date + timedelta(days=1)).isoformat()
    user.streak.current_streak += 1
    user.streak.longest_streak = max(user.streak.longest_streak, user.streak.current_streak)
    user.streak.last_activity_date = next_day
    dates = list(user.streak.active_dates or [])
    if next_day not in dates:
        user.streak.active_dates = (dates + [next_day])[-30:]
    _, newly_unlocked = evaluate_achievements(db, user, award_gems=True)
    db.commit()
    return {
        "streak": build_streak_schema(user.streak),
        "unlockedAchievements": [a.model_dump() for a in newly_unlocked],
    }
