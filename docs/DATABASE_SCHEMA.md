# Database Schema (SQLite) — Krillingo

## 1. Design Principles
- **Engine:** SQLite (`backend/krillingo.db`) managed via SQLAlchemy 2.0 ORM (`backend/app/models.py`) with `PRAGMA foreign_keys=ON` and `PRAGMA journal_mode=WAL`.
- **Idempotency & Integrity:** `lesson_attempts` enforces `UNIQUE (user_id, attempt_id)` so refreshing or re-submitting a completed lesson never awards duplicate XP.
- **Timezone-Aware Streaks:** `apply_streak_activity` evaluates `last_activity_date` in the learner's configured IANA `timezone` (`zoneinfo.ZoneInfo`).

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--|| user_stats : owns
    users ||--|| user_streaks : owns
    users ||--o{ user_course_enrollments : enrolls
    users ||--o{ user_lesson_progress : tracks
    users ||--o{ lesson_attempts : logs
    users ||--o{ user_achievements : unlocks
    users ||--o{ user_quest_claims : claims

    courses ||--o{ units : contains
    units ||--o{ lessons : contains
    lessons ||--o{ exercises : contains
    exercises ||--o{ exercise_options : offers
    achievements ||--o{ user_achievements : awards
    quests ||--o{ user_quest_claims : tracks
```

---

## 3. Table Summary (15 Normalized Tables)

1. `courses`: Course catalog (`id` PK, `slug` UNIQUE, `title`, `language_name`, `flag_emoji`, `accent_color`, `description`, `difficulty_label`).
2. `units`: Course chapters (`id` PK, `course_id` FK, `order_index`, `title`, `description`, `theme_color`, `guidebook_summary`, `key_phrases` JSON).
3. `lessons`: Sequential lessons (`id` PK, `unit_id` FK, `course_id` FK, `order_index`, `title`, `description`, `xp_reward`, `estimated_minutes`).
4. `exercises`: Lesson challenges (`id` PK, `lesson_id` FK, `order_index`, `type`, `prompt`, `source_text`, `target_lang`, `correct_answer`, `accepted_answers` JSON, `explanation`, `hint`).
5. `exercise_options`: Selectable chips/choices/match pairs (`id` PK, `exercise_id` FK, `text`, `translation`, `match_pair_key`, `is_correct`, `order_index`, `audio_text`).
6. `users`: Learner profiles (`id` PK, `email` UNIQUE, `password_hash`, `display_name`, `username` UNIQUE, `avatar_color`, `bio`, `timezone`, `active_course_id` FK, `onboarding_completed`, `daily_goal_xp`, `sound_effects_enabled`, `tts_enabled`, `is_guest`, `is_seeded_peer`).
7. `user_stats`: XP, hearts, regeneration timestamp, gems, league tier (`user_id` PK/FK, `total_xp`, `weekly_xp`, `today_xp`, `today_xp_date`, `hearts`, `max_hearts`, `hearts_updated_at`, `gems`, `lessons_completed`, `perfect_lessons`, `league_tier`).
8. `user_streaks`: Daily streak & freezes (`user_id` PK/FK, `current_streak`, `longest_streak`, `last_activity_date`, `streak_freezes`, `active_dates` JSON).
9. `user_course_enrollments`: Enrolled languages (`id` PK, `user_id` FK, `course_id` FK, `enrolled_at`, `last_accessed_at`).
10. `user_lesson_progress`: Skill completion, best accuracy & crown level (`id` PK, `user_id` FK, `lesson_id` FK, `course_id` FK, `completed`, `best_accuracy`, `attempts_count`, `crown_level`, `last_completed_at`).
11. `lesson_attempts`: Idempotency ledger (`id` PK, `attempt_id`, `user_id` FK, `lesson_id` FK, `correct_count`, `total_count`, `accuracy_percent`, `xp_earned`, `accuracy_bonus_xp`, `gems_earned`, `streak_after`, `streak_incremented`, `unlocked_achievements` JSON, `completed_at`, `UNIQUE(user_id, attempt_id)`).
12. `achievements` & 13. `user_achievements`: Milestone catalog and user unlocks.
14. `quests` & 15. `user_quest_claims`: Daily/weekly quest definitions and period-scoped Gem claims.
