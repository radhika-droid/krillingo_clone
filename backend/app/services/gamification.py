from datetime import date, datetime, timedelta, timezone
import hashlib
from zoneinfo import ZoneInfo
from sqlalchemy.orm import Session
from ..models import (
    Achievement,
    Course,
    Lesson,
    Quest,
    Unit,
    UserAchievement,
    UserLessonProgress,
    UserProfile,
    UserQuestClaim,
    UserStats,
    UserStreak,
)
from ..schemas import (
    AchievementSchema,
    LeaderboardEntrySchema,
    QuestSchema,
    UserSchema,
    UserStatsSchema,
    UserStreakSchema,
)

HEART_REGEN_MINUTES = 30


def hash_password(raw: str) -> str:
    return hashlib.sha256(f"krillingo_salt::{raw}".encode("utf-8")).hexdigest()


def get_local_date_str(tz_name: str, ref: datetime | None = None) -> str:
    now_utc = ref or datetime.now(timezone.utc)
    try:
        tz = ZoneInfo(tz_name or "UTC")
        return now_utc.astimezone(tz).date().isoformat()
    except Exception:
        return now_utc.date().isoformat()


def compute_league_tier(weekly_xp: int) -> str:
    if weekly_xp >= 600:
        return "Diamond"
    if weekly_xp >= 350:
        return "Sapphire"
    if weekly_xp >= 200:
        return "Gold"
    if weekly_xp >= 100:
        return "Silver"
    return "Bronze"


def regenerate_hearts_if_needed(stats: UserStats) -> None:
    if stats.hearts >= stats.max_hearts:
        stats.hearts_updated_at = datetime.now(timezone.utc)
        return
    now = datetime.now(timezone.utc)
    last = stats.hearts_updated_at
    if last.tzinfo is None:
        last = last.replace(tzinfo=timezone.utc)
    elapsed_minutes = (now - last).total_seconds() / 60.0
    gained = int(elapsed_minutes // HEART_REGEN_MINUTES)
    if gained > 0:
        stats.hearts = min(stats.max_hearts, stats.hearts + gained)
        stats.hearts_updated_at = now


def apply_streak_activity(streak: UserStreak, tz_name: str) -> tuple[int, bool]:
    today_str = get_local_date_str(tz_name)
    today_date = date.fromisoformat(today_str)
    yesterday_str = (today_date - timedelta(days=1)).isoformat()
    two_days_ago_str = (today_date - timedelta(days=2)).isoformat()

    incremented = False
    if not streak.last_activity_date:
        streak.current_streak = 1
        incremented = True
    elif streak.last_activity_date == today_str:
        incremented = False
    elif streak.last_activity_date == yesterday_str:
        streak.current_streak += 1
        incremented = True
    elif streak.last_activity_date == two_days_ago_str and streak.streak_freezes > 0:
        streak.streak_freezes -= 1
        streak.current_streak += 1
        incremented = True
    else:
        streak.current_streak = 1
        incremented = True

    streak.longest_streak = max(streak.longest_streak, streak.current_streak)
    streak.last_activity_date = today_str
    dates = list(streak.active_dates or [])
    if today_str not in dates:
        dates = (dates + [today_str])[-30:]
        streak.active_dates = dates
    return streak.current_streak, incremented


def build_user_schema(user: UserProfile) -> UserSchema:
    return UserSchema(
        id=user.id,
        email=user.email,
        displayName=user.display_name,
        username=user.username,
        avatarColor=user.avatar_color,
        bio=user.bio,
        timezone=user.timezone,
        activeCourseId=user.active_course_id,
        onboardingCompleted=user.onboarding_completed,
        learningReason=user.learning_reason,
        dailyGoalXp=user.daily_goal_xp,
        soundEffectsEnabled=user.sound_effects_enabled,
        ttsEnabled=user.tts_enabled,
        isGuest=user.is_guest,
        createdAt=user.created_at.isoformat(),
    )


def build_stats_schema(stats: UserStats, user_tz: str) -> UserStatsSchema:
    regenerate_hearts_if_needed(stats)
    today_str = get_local_date_str(user_tz)
    today_xp = stats.today_xp if stats.today_xp_date == today_str else 0
    return UserStatsSchema(
        userId=stats.user_id,
        totalXp=stats.total_xp,
        weeklyXp=stats.weekly_xp,
        todayXp=today_xp,
        hearts=stats.hearts,
        maxHearts=stats.max_hearts,
        gems=stats.gems,
        lessonsCompleted=stats.lessons_completed,
        perfectLessons=stats.perfect_lessons,
        leagueTier=stats.league_tier,
    )


def build_streak_schema(streak: UserStreak) -> UserStreakSchema:
    return UserStreakSchema(
        userId=streak.user_id,
        currentStreak=streak.current_streak,
        longestStreak=streak.longest_streak,
        lastActivityDate=streak.last_activity_date,
        streakFreezes=streak.streak_freezes,
        activeDates=list(streak.active_dates or []),
    )


def evaluate_achievements(db: Session, user: UserProfile, award_gems: bool = False) -> tuple[list[AchievementSchema], list[AchievementSchema]]:
    catalog = db.query(Achievement).all()
    existing_map = {
        ua.achievement_id: ua
        for ua in db.query(UserAchievement).filter(UserAchievement.user_id == user.id).all()
    }
    stats = user.stats
    streak = user.streak
    newly_unlocked: list[AchievementSchema] = []
    all_items: list[AchievementSchema] = []

    for item in catalog:
        if item.category == "xp":
            val = stats.total_xp
        elif item.category == "streak":
            val = streak.longest_streak
        elif item.category == "lessons":
            val = stats.lessons_completed
        else:
            val = stats.perfect_lessons

        existing = existing_map.get(item.id)
        unlocked = existing is not None or val >= item.target_value
        unlocked_at = existing.unlocked_at.isoformat() if existing else None

        if val >= item.target_value and existing is None:
            now_dt = datetime.now(timezone.utc)
            ua = UserAchievement(
                id=f"ua-{user.id}-{item.id}",
                user_id=user.id,
                achievement_id=item.id,
                unlocked_at=now_dt,
            )
            db.add(ua)
            unlocked_at = now_dt.isoformat()
            if award_gems:
                stats.gems += item.reward_gems

        schema = AchievementSchema(
            id=item.id,
            code=item.code,
            title=item.title,
            description=item.description,
            iconName=item.icon_name,
            category=item.category,
            targetValue=item.target_value,
            rewardGems=item.reward_gems,
            unlocked=unlocked,
            unlockedAt=unlocked_at,
            currentProgress=min(val, item.target_value),
        )
        all_items.append(schema)
        if val >= item.target_value and existing is None:
            newly_unlocked.append(schema)

    return all_items, newly_unlocked


def build_quests(db: Session, user: UserProfile) -> list[QuestSchema]:
    today_str = get_local_date_str(user.timezone)
    week_key = f"{today_str[:7]}-w"
    claims = {
        (c.quest_id, c.period_key)
        for c in db.query(UserQuestClaim).filter(UserQuestClaim.user_id == user.id).all()
    }
    stats_schema = build_stats_schema(user.stats, user.timezone)

    result: list[QuestSchema] = []
    for q in db.query(Quest).all():
        period_key = today_str if q.cadence == "daily" else week_key
        if q.metric == "xp":
            cur = stats_schema.todayXp if q.cadence == "daily" else stats_schema.weeklyXp
        elif q.metric == "lessons":
            cur = min(stats_schema.lessonsCompleted, q.target_value)
        else:
            cur = min(stats_schema.perfectLessons, q.target_value)

        result.append(
            QuestSchema(
                id=q.id,
                code=q.code,
                title=q.title,
                description=q.description,
                cadence=q.cadence,
                metric=q.metric,
                targetValue=q.target_value,
                currentValue=min(cur, q.target_value),
                rewardGems=q.reward_gems,
                completed=cur >= q.target_value,
                claimed=(q.id, period_key) in claims,
            )
        )
    return result


def build_leaderboard(
    db: Session, current_user_id: str, sort_by: str = "weekly"
) -> list[LeaderboardEntrySchema]:
    order_cols = (
        (UserStats.total_xp.desc(), UserStats.weekly_xp.desc())
        if sort_by == "all_time"
        else (UserStats.weekly_xp.desc(), UserStats.total_xp.desc())
    )
    users = (
        db.query(UserProfile)
        .join(UserStats, UserProfile.id == UserStats.user_id)
        .join(UserStreak, UserProfile.id == UserStreak.user_id)
        .filter(
            (UserProfile.is_seeded_peer.is_(True))
            | (UserProfile.is_guest.is_(False))
            | (UserProfile.id == current_user_id)
        )
        .order_by(*order_cols, UserProfile.created_at.asc())
        .all()
    )
    ranked = [
        LeaderboardEntrySchema(
            userId=u.id,
            displayName=u.display_name,
            username=u.username,
            avatarColor=u.avatar_color,
            weeklyXp=u.stats.weekly_xp,
            totalXp=u.stats.total_xp,
            currentStreak=u.streak.current_streak,
            leagueTier=compute_league_tier(u.stats.weekly_xp),
            rank=idx + 1,
            isCurrentUser=(u.id == current_user_id),
        )
        for idx, u in enumerate(users)
    ]
    top_slice = ranked[:15]
    if any(r.isCurrentUser for r in top_slice):
        return top_slice
    current_row = next((r for r in ranked if r.isCurrentUser), None)
    return top_slice + ([current_row] if current_row else [])


def get_ordered_course_lessons(db: Session, course_id: str) -> list[Lesson]:
    return (
        db.query(Lesson)
        .join(Unit, Lesson.unit_id == Unit.id)
        .filter(Lesson.course_id == course_id)
        .order_by(Unit.order_index.asc(), Lesson.order_index.asc())
        .all()
    )


def is_lesson_locked(db: Session, user_id: str, lesson: Lesson) -> bool:
    ordered = get_ordered_course_lessons(db, lesson.course_id)
    ids = [l.id for l in ordered]
    if lesson.id not in ids:
        return True
    idx = ids.index(lesson.id)
    if idx <= 0:
        return False
    prev_id = ids[idx - 1]
    prev_prog = (
        db.query(UserLessonProgress)
        .filter(
            UserLessonProgress.user_id == user_id,
            UserLessonProgress.lesson_id == prev_id,
            UserLessonProgress.completed.is_(True),
        )
        .first()
    )
    return prev_prog is None
