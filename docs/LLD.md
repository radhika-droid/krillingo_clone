# Low-Level Design (LLD) — Krillingo

## 1. Repository Structure

```text
/Users/radhika/duo/
├── backend/
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py                  # FastAPI REST endpoints & CORS / lifespan
│   │   ├── database.py              # SQLite engine, WAL + FK pragmas, SessionLocal
│   │   ├── models.py                # 15 SQLAlchemy 2.0 ORM models
│   │   ├── schemas.py               # Pydantic v2 request/response schemas
│   │   ├── seed.py                  # Idempotent SQLite seeder
│   │   ├── seed_data.json           # 4 courses, 7 units, 24 lessons, 120 exercises
│   │   └── services/gamification.py # Streaks, heart regen, achievements, quests, leagues
│   └── tests/test_api.py            # Pytest API integration tests
├── frontend/
│   ├── next.config.ts               # Rewrites /api/* -> FastAPI BACKEND_URL
│   ├── playwright.config.ts         # Full-stack Playwright config (FastAPI + Next.js)
│   ├── e2e/krillingo.spec.ts        # Full E2E + screenshot test
│   └── src/
│       ├── app/                     # Next.js App Router pages (15 routes)
│       ├── components/              # ui/, mascot/, layout/, dashboard/, lesson/
│       ├── hooks/                   # useLearningData.ts, useSpeech.ts
│       ├── lib/                     # api.ts, answerValidation.ts, validationSchemas.ts
│       ├── stores/lessonStore.ts    # Zustand active quiz & modal store
│       └── types/domain.ts          # TypeScript domain interfaces
├── docs/                            # PRD, RESEARCH, DESIGN_SYSTEM, HLD, LLD, DATABASE_SCHEMA, TESTING
├── render.yaml                      # Multi-service Render Blueprint (Python API + Next.js Web)
└── README.md
```

---

## 2. Backend API Endpoints (`backend/app/main.py`)

| Method & Path | Purpose |
|---|---|
| `GET /api/health` | Healthcheck confirming FastAPI + SQLite availability |
| `POST /api/auth/guest` | Provision or restore a persistent guest learner in SQLite |
| `POST /api/auth/onboarding` | Save guest name, target language, motivation, and daily XP goal |
| `POST /api/auth/register` | Register new user or upgrade active guest in-place preserving XP |
| `POST /api/auth/login` | Authenticate existing learner |
| `POST /api/auth/demo-login` | Sign in as seeded learner Maya Rivera |
| `GET /api/users/me` | Fetch current learner profile |
| `PATCH /api/users/me/settings` | Update display name, bio, daily goal, timezone, audio toggles |
| `POST /api/users/me/course` | Switch active enrolled course |
| `GET /api/courses` | List all available courses with unit/lesson counts |
| `GET /api/dashboard` | Hydrate `/learn` snapshot (units, lessons, progress, stats, streak, quests, achievements, leaderboard) |
| `GET /api/units/{unit_id}` | Fetch unit guidebook, key phrases, and lesson statuses |
| `GET /api/lessons/{lesson_id}` | Fetch lesson exercises, hearts, and lock status |
| `POST /api/lessons/{lesson_id}/complete` | Atomic, `attemptId`-idempotent XP, streak, crown, and achievement update |
| `GET /api/attempts/{attempt_id}` | Retrieve stored attempt result for `/lesson/[lessonId]/result` |
| `POST /api/hearts/deduct` | Deduct 1 heart on incorrect answer |
| `POST /api/hearts/practice-recover` | Recover +1 heart via practice |
| `POST /api/shop/refill-hearts` | Spend 25 Gems to refill hearts to max |
| `POST /api/shop/streak-freeze` | Spend 40 Gems to equip a Streak Freeze (max 2) |
| `POST /api/quests/{quest_id}/claim` | Claim Gem reward for a completed quest |
| `GET /api/leaderboard` | Weekly league standings |
| `GET /api/achievements` | User achievement progress and unlocks |
