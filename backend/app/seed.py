from datetime import datetime, timezone
import json
from pathlib import Path
from sqlalchemy.orm import Session
from .models import (
    Achievement,
    Course,
    Exercise,
    ExerciseOption,
    Lesson,
    Quest,
    Unit,
    UserAchievement,
    UserCourseEnrollment,
    UserLessonProgress,
    UserProfile,
    UserStats,
    UserStreak,
)
from .services.gamification import get_local_date_str, hash_password

SEED_JSON_PATH = Path(__file__).resolve().parent / "seed_data.json"

SEEDED_PEERS = [
    ("peer-1", "Sofia Alvarez", "sofia_madrid", "#1CB0F6", 195, 1420, 12, "Bronze"),
    ("peer-2", "Liam Chen", "liam_polyglot", "#CE82FF", 145, 980, 7, "Bronze"),
    ("peer-3", "Nadia Okafor", "nadia_learns", "#FF9600", 110, 640, 5, "Bronze"),
    ("peer-4", "Kenji Sato", "kenji_tokyo", "#58CC02", 85, 510, 4, "Bronze"),
    ("peer-5", "Clara Weber", "clara_berlin", "#FF4B4B", 55, 320, 2, "Bronze"),
    ("peer-6", "Mateo Silva", "mateo_rio", "#FFC800", 30, 180, 1, "Bronze"),
]


def seed_database(db: Session) -> None:
    if db.query(Course).first() is not None:
        return

    data = json.loads(SEED_JSON_PATH.read_text(encoding="utf-8"))

    for c in data["COURSES"]:
        db.add(
            Course(
                id=c["id"],
                slug=c["slug"],
                title=c["title"],
                language_name=c["languageName"],
                native_language=c.get("nativeLanguage", "English"),
                flag_emoji=c["flagEmoji"],
                accent_color=c["accentColor"],
                description=c["description"],
                difficulty_label=c["difficultyLabel"],
                is_available=c.get("isAvailable", True),
            )
        )
    db.flush()

    for u in data["UNITS"]:
        db.add(
            Unit(
                id=u["id"],
                course_id=u["courseId"],
                order_index=u["orderIndex"],
                title=u["title"],
                description=u["description"],
                theme_color=u["themeColor"],
                guidebook_summary=u.get("guidebookSummary", ""),
                key_phrases=u.get("keyPhrases", []),
            )
        )
    db.flush()

    for l in data["LESSONS"]:
        db.add(
            Lesson(
                id=l["id"],
                unit_id=l["unitId"],
                course_id=l["courseId"],
                order_index=l["orderIndex"],
                title=l["title"],
                description=l["description"],
                xp_reward=l["xpReward"],
                estimated_minutes=l.get("estimatedMinutes", 3),
            )
        )
    db.flush()

    for e in data["EXERCISES"]:
        db.add(
            Exercise(
                id=e["id"],
                lesson_id=e["lessonId"],
                order_index=e["orderIndex"],
                type=e["type"],
                prompt=e["prompt"],
                source_text=e.get("sourceText"),
                target_lang=e.get("targetLang"),
                correct_answer=e["correctAnswer"],
                accepted_answers=e.get("acceptedAnswers", []),
                explanation=e["explanation"],
                hint=e.get("hint"),
            )
        )
        for opt in e.get("options", []):
            db.add(
                ExerciseOption(
                    id=opt["id"],
                    exercise_id=e["id"],
                    text=opt["text"],
                    translation=opt.get("translation"),
                    match_pair_key=opt.get("matchPairKey"),
                    is_correct=opt.get("isCorrect", False),
                    order_index=opt["orderIndex"],
                    audio_text=opt.get("audioText"),
                )
            )

    for a in data["ACHIEVEMENT_CATALOG"]:
        db.add(
            Achievement(
                id=a["id"],
                code=a["code"],
                title=a["title"],
                description=a["description"],
                icon_name=a["iconName"],
                category=a["category"],
                target_value=a["targetValue"],
                reward_gems=a["rewardGems"],
            )
        )

    for q in data["QUEST_CATALOG"]:
        db.add(
            Quest(
                id=q["id"],
                code=q["code"],
                title=q["title"],
                description=q["description"],
                cadence=q["cadence"],
                metric=q["metric"],
                target_value=q["targetValue"],
                reward_gems=q["rewardGems"],
            )
        )

    for uid, name, uname, color, wxp, txp, streak_days, tier in SEEDED_PEERS:
        peer = UserProfile(
            id=uid,
            email=f"{uname}@peers.krillingo.app",
            password_hash=hash_password("peer-locked"),
            display_name=name,
            username=uname,
            avatar_color=color,
            bio="Weekly league contender",
            active_course_id="es-en",
            onboarding_completed=True,
            is_guest=False,
            is_seeded_peer=True,
        )
        db.add(peer)
        db.add(
            UserStats(
                user_id=uid,
                total_xp=txp,
                weekly_xp=wxp,
                today_xp=0,
                hearts=5,
                max_hearts=5,
                gems=100,
                lessons_completed=max(1, txp // 20),
                perfect_lessons=max(1, txp // 60),
                league_tier=tier,
            )
        )
        db.add(
            UserStreak(
                user_id=uid,
                current_streak=streak_days,
                longest_streak=streak_days,
                streak_freezes=1,
                active_dates=[],
            )
        )

    # Seed sample learner Maya Rivera (for instant "Quick Demo Login" or rubric review)
    now_dt = datetime.now(timezone.utc)
    today_str = get_local_date_str("UTC", now_dt)
    maya = UserProfile(
        id="demo-maya-1001",
        email="maya@krillingo.app",
        password_hash=hash_password("password123"),
        display_name="Maya Rivera",
        username="maya_1001",
        avatar_color="#58CC02",
        bio="Exploring Spanish before my trip to Madrid!",
        timezone="UTC",
        active_course_id="es-en",
        onboarding_completed=True,
        learning_reason="Travel & culture",
        daily_goal_xp=30,
        is_guest=False,
        is_seeded_peer=False,
    )
    db.add(maya)
    db.flush()
    db.add(
        UserStats(
            user_id=maya.id,
            total_xp=45,
            weekly_xp=45,
            today_xp=20,
            today_xp_date=today_str,
            hearts=5,
            max_hearts=5,
            gems=80,
            lessons_completed=2,
            perfect_lessons=2,
            league_tier="Bronze",
        )
    )
    db.add(
        UserStreak(
            user_id=maya.id,
            current_streak=3,
            longest_streak=3,
            last_activity_date=today_str,
            streak_freezes=1,
            active_dates=[today_str],
        )
    )
    db.add(UserCourseEnrollment(id="enr-maya-es", user_id=maya.id, course_id="es-en"))
    for lid in ("es-u1-l1", "es-u1-l2"):
        db.add(
            UserLessonProgress(
                id=f"prog-maya-{lid}",
                user_id=maya.id,
                lesson_id=lid,
                course_id="es-en",
                completed=True,
                best_accuracy=100,
                attempts_count=1,
                crown_level=2,
                last_completed_at=now_dt,
            )
        )
    db.flush()
    db.add(UserAchievement(id="ua-maya-1", user_id=maya.id, achievement_id="ach-first-lesson"))
    db.add(UserAchievement(id="ua-maya-2", user_id=maya.id, achievement_id="ach-perfect-1"))

    db.commit()
