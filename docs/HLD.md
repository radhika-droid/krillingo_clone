# High-Level Design (HLD) — Krillingo

## 1. System Overview
Krillingo is a full-stack language-learning platform built with **Next.js 15 (App Router, TypeScript)** in `frontend/` and **Python FastAPI + SQLAlchemy + SQLite** in `backend/`. Next.js serves the responsive gamified UI and proxies `/api/*` requests via `next.config.ts` to the FastAPI REST API (`BACKEND_URL`), which persists all curriculum, user profiles, lesson completions, streaks, hearts, quests, achievements, and leaderboard standings in SQLite (`backend/krillingo.db`).

---

## 2. System Architecture Diagram

```mermaid
flowchart LR
    B[Learner Browser] --> N[Next.js App Router<br/>TypeScript + Tailwind CSS]
    N --> Q[TanStack Query + Zustand<br/>Client & Lesson State]
    Q -->|/api/* Rewrite Proxy| API[Python FastAPI Backend<br/>Pydantic v2 + SQLAlchemy 2]
    API --> SVC[Gamification Engine<br/>XP, Streaks, Hearts, Quests]
    SVC --> DB[(SQLite Database<br/>krillingo.db - 15 Tables)]
```

---

## 3. Frontend Architecture (`frontend/`)
- **Framework:** Next.js 15 App Router with TypeScript and Tailwind CSS v4.
- **State Separation:**
  - *Server State:* **TanStack Query** (`useCurrentUser`, `useDashboardSnapshot`, `useLessonSession`, `useUnitDetails`) synced with FastAPI endpoints using `X-User-Id` session headers.
  - *Ephemeral Lesson State:* **Zustand** (`useLessonStore`) managing current question index, selected answer/chips/pairs, feedback status, and `attemptId` UUID.
- **Validation & Audio:** React Hook Form + Zod for forms; Web Speech API (`speechSynthesis`) + Web Audio API chimes for pronunciation and feedback SFX.

---

## 4. Backend Architecture (`backend/`)
- **Framework:** FastAPI (`backend/app/main.py`) with Pydantic v2 schemas (`schemas.py`) and SQLAlchemy 2.0 ORM (`models.py`).
- **Database Initialization & Seeding:** On application startup (`lifespan`), SQLAlchemy creates all 15 tables with SQLite `PRAGMA foreign_keys=ON` and `WAL` mode, then runs idempotent seeding (`seed.py`) with 4 courses (Spanish, French, Japanese, German), 7 units, 24 lessons, 120 exercises, 8 achievements, 4 quests, 6 seeded leaderboard peers, and sample learner Maya Rivera.

---

## 5. Guest-First & Authentication Flow

```mermaid
sequenceDiagram
    participant User
    participant Next as Next.js UI
    participant API as FastAPI
    participant DB as SQLite

    User->>Next: Visit / and click Get Started
    Next->>User: /onboarding (Step 1: Name -> Step 2: Language -> Reason -> Daily Goal)
    User->>Next: Complete Onboarding
    Next->>API: POST /api/auth/onboarding
    API->>DB: Create Guest UserProfile, UserStats, UserStreak
    API-->>Next: Return Guest User ID
    Next->>User: Open /learn or Lesson 1 immediately
    Note over User,DB: Optional Profile Upgrade anytime
    User->>Next: Click Create Profile (/register)
    Next->>API: POST /api/auth/register (X-User-Id)
    API->>DB: Upgrade guest record in-place (preserves XP, streak & progress)
```

---

## 6. Lesson Execution & Idempotent Completion Flow

```mermaid
sequenceDiagram
    participant Learner
    participant UI as LessonPage
    participant API as FastAPI
    participant DB as SQLite

    Learner->>UI: Open /lesson/[lessonId]
    UI->>API: GET /api/lessons/{id}
    API-->>UI: Exercises + Hearts + Lock status
    loop Each Exercise
        Learner->>UI: Answer + Click Check
        alt Incorrect (not Practice Mode)
            UI->>API: POST /api/hearts/deduct
            API->>DB: Decrement hearts (min 0)
        end
    end
    UI->>API: POST /api/lessons/{id}/complete (attemptId)
    API->>DB: Check lesson_attempts(user_id, attempt_id)
    alt New attemptId
        API->>DB: Award XP + bonus + Gems, update TZ streak, crowns, achievements
        API-->>UI: LessonAttemptResult (alreadyClaimed=false)
    else Duplicate attemptId / Refresh
        API-->>UI: Stored LessonAttemptResult (alreadyClaimed=true)
    end
```

---

## 7. Security & Reliability Notes
- Passwords hashed with salted SHA-256 on the backend (`hash_password`); never exposed in API responses (`UserSchema` omits `password_hash`).
- Authoritative XP, accuracy bonuses, league tiers, and streak calculations run exclusively on the FastAPI backend.
- `lesson_attempts` enforces `UNIQUE (user_id, attempt_id)` so refreshing `/lesson/[lessonId]/result` cannot double-award XP.
