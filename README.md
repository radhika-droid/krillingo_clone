# Krillingo — Joyful Gamified Language Learning

**Krillingo** is a full-stack, gamified language-learning web application inspired by Duolingo's tactile micro-learning experience and built with **Next.js (TypeScript)** in `frontend/` and **Python FastAPI + SQLite** in `backend/`.

Learners experience a frictionless Duolingo-style guest-first flow—entering their name, picking a language, choosing a daily goal, and jumping straight into interactive lessons—with all XP, hearts, crowns, streaks, quests, achievements, and leaderboard standings persisted in SQLite.

---
feel free to check docs to se how i approached this problem 
and make sure to hover on the mascot once inside 😊

## 1. Project Introduction

- **What is Krillingo?** A complete multi-page language-learning platform covering onboarding, course switching, a serpentine skill path with circular progress rings and crowns, a 6-format interactive lesson engine, idempotent completion rewards, and competitive leagues.
- **What problem does it solve?** Traditional self-study language tools overwhelm beginners with dense grammar tables and upfront signup walls. Krillingo lets learners start immediately with 3-minute micro-lessons, active sentence construction, instant corrective feedback, and habit-forming streaks.
- **Original Identity:** Features an original green-led visual system and custom SVG explorer mascot (**Kriko**).

---

## 2. Tech Stack

| Layer | Choice | Rationale |
|---|---|---|
| **Frontend (`frontend/`)** | Next.js 15 (App Router), TypeScript, Tailwind CSS v4, TanStack Query, Zustand, React Hook Form + Zod, Lucide Icons, `canvas-confetti` | Clean SSR/App Router architecture, strict typing, tactile 3D UI controls, separated server vs ephemeral quiz state |
| **Backend (`backend/`)** | Python 3.12, FastAPI, SQLAlchemy 2.0, Pydantic v2 | High-velocity typed REST API with automatic OpenAPI docs (`/docs`), clean service separation, and transactional integrity |
| **Database** | SQLite (`backend/krillingo.db`) with `PRAGMA foreign_keys=ON` & `WAL` | Zero-config relational persistence with 15 normalized tables, seeded curriculum, and `attemptId` idempotency |
| **Audio & Accessibility** | Web Speech API (`speechSynthesis`) + Web Audio API chimes + native `<dialog>` | Target-language pronunciation with transcript toggle; keyboard shortcuts (`1–4`) and accessible modals informed by Modern Web Guidance |
| **Testing** | `pytest` (backend API + SQLite), `tsc` / `next lint` / `next build`, Playwright (full-stack E2E + screenshots) | Verifies every endpoint, SQLite persistence, and end-to-end user journey with zero hydration or console errors |

---

## 3. Architecture Overview

```text
Browser (Next.js App Router UI)
   │  TanStack Query + Zustand + X-User-Id session
   ▼
Next.js Server (/api/* rewrite proxy -> BACKEND_URL)
   │
   ▼
FastAPI REST API (backend/app/main.py)
   │  Pydantic Validation + Gamification Services (XP, Streaks, Hearts, Leagues)
   ▼
SQLite Database (backend/krillingo.db - 15 normalized tables)
```

- **Duolingo Guest-First Flow:** Visiting `/` → **Get Started** opens `/onboarding` (asks **Name → Language → Motivation → Daily Goal**), creating a persistent guest learner in SQLite with zero login wall. Learners can upgrade their guest session into a registered account at `/register` anytime without losing earned XP or unlocked lessons.
- **Idempotent Rewards:** Submitting `/api/lessons/{id}/complete` checks `(user_id, attempt_id)` uniqueness in `lesson_attempts`, guaranteeing that refreshing `/lesson/[lessonId]/result` never duplicates XP or Gems.

---

## 4. Database Schema (SQLite)

Designed in `backend/app/models.py` and documented in [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md):
- **Curriculum:** `courses`, `units`, `lessons`, `exercises`, `exercise_options`
- **Users & Progress:** `users`, `user_stats`, `user_streaks`, `user_course_enrollments`, `user_lesson_progress`, `lesson_attempts`
- **Gamification:** `achievements`, `user_achievements`, `quests`, `user_quest_claims`

On startup, `backend/app/seed.py` seeds **4 courses** (Spanish Foundations: 3 units / 12 lessons, French Essentials: 2 units / 6 lessons, Japanese Starter, German Basics; **120 exercises** total), **8 achievements**, **4 quests**, **6 seeded leaderboard peers**, and sample learner **Maya Rivera** (`maya@krillingo.app` / `password123`).

---

## 5. REST API Overview

- `GET /api/health` — Backend & SQLite readiness check
- `POST /api/auth/guest` / `POST /api/auth/onboarding` — Guest session & 4-step onboarding persistence
- `POST /api/auth/register` / `POST /api/auth/login` / `POST /api/auth/demo-login` — Account creation (including in-place guest upgrade) & authentication
- `GET /api/courses` / `POST /api/users/me/course` — List and switch active courses
- `GET /api/dashboard` / `GET /api/units/{unit_id}` — Learning path, progress rings/crowns, quests, achievements, and leaderboard
- `GET /api/leaderboard` / `POST /api/leaderboard/pulse` — Dynamic multi-user standings (`weekly` / `all_time`) & live rival activity pulse
- `GET /api/lessons/{lesson_id}` / `POST /api/lessons/{lesson_id}/complete` — Lesson session loading & idempotent reward persistence
- `POST /api/hearts/deduct` / `POST /api/hearts/practice-recover` — Heart deduction and free practice recovery
- `POST /api/shop/refill-hearts` / `POST /api/shop/streak-freeze` / `POST /api/quests/{quest_id}/claim` — Gem economy & quest rewards
- `POST /api/streaks/simulate-day` — Advance active learner's daily streak for deterministic testing
- `PATCH /api/users/me/settings` — Profile, daily goal, timezone, and audio preferences

---

## 6. Implemented Features & Mocked / Coming Soon Placeholders

- **Core Implemented Features:**
  - Guest-first onboarding (`Name → Language → Reason → Daily Goal`) + optional Login/Register & case-insensitive email/password login
  - **Multi-Language Interface (`English` · `हिन्दी` · `Español`):** Switch the entire UI language from the homepage header, onboarding flow, sidebar footer, or Settings
  - **Serpentine Learning Path (`/learn`):** Progress rings, crown levels, lock/unlock progression, Unit Guidebooks (`/learn/unit/[unitId]`), persistent top-bar XP/Streak/Gems/Hearts, global toast notifications, **interactive Kriko mascot** (hover or click Kriko on the trail to make him leap across to the opposite side, plus playful morph-jump animation on the homepage), and full **Dark Mode**
  - **6-Mode Lesson Player (`/lesson/[lessonId]`):** Multiple Choice, Word Bank, Matching Pairs, Fill in the Blank, Typed Translation, and Listening (auto-speaking every exercise on display via Web Speech API + slow playback + transcript), plus **Timed Legendary Sprint** challenge mode (+15 XP & crown level 5 reward)
  - Hearts system (deduction on mistake, Out-of-Hearts modal with Quick Practice `+1 Free Heart` recovery, Gem refill, and time regeneration)
  - **Dynamic Leaderboard (`/leaderboard`):** Ranks all registered learners alongside seeded league peers with live auto-refresh, **This Week / All Time** views, Promotion Zone cutline, and **Simulate Live Rivals** pulse
  - Timezone-aware daily streaks (plus **Simulate +1 Day** test action in Settings), Streak Freezes, Daily/Weekly Quests, Achievements, Profile, and Settings
- **Intentional Placeholders ("Coming Soon"):**
  - Live microphone speech-recognition scoring (badge shown in lesson header; Web Speech TTS + typing available)
  - Super Krillingo paid subscription card in `/shop`
  - Friends & Study Clubs social feed in `/leaderboard`

---

## 7. Screenshots

| Landing Page | Learning Dashboard |
|---|---|
| ![Krillingo Landing](docs/screenshots/landing.png) | ![Krillingo Dashboard](docs/screenshots/dashboard.png) |

| Lesson Engine | Correct Answer Feedback |
|---|---|
| ![Krillingo Lesson](docs/screenshots/lesson.png) | ![Correct Feedback](docs/screenshots/correct-answer.png) |

| Incorrect Answer Feedback | Lesson Results |
|---|---|
| ![Incorrect Feedback](docs/screenshots/incorrect-answer.png) | ![Lesson Results](docs/screenshots/results.png) |

| Weekly Leaderboard | Learner Profile |
|---|---|
| ![Weekly Leaderboard](docs/screenshots/leaderboard.png) | ![Learner Profile](docs/screenshots/profile.png) |

---

## 8. Setup Instructions

### Prerequisites
- Python 3.12+
- Node.js 20+ and npm 10+

### 1. Clone Repository
```bash
git clone https://github.com/radhika-droid/krillingo_clone.git
cd krillingo_clone
```

### 2. Start Backend (`backend/` — FastAPI + SQLite)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
The SQLite database (`backend/krillingo.db`) is created and seeded automatically on startup. Interactive OpenAPI docs are available at `http://127.0.0.1:8000/docs`.

### 3. Start Frontend (`frontend/` — Next.js TypeScript)
```bash
cd frontend
npm install
npm run dev
```
Open `http://127.0.0.1:3000`.

### 4. Run Tests
```bash
# Backend pytest suite
PYTHONPATH=backend backend/.venv/bin/pytest backend/tests -v

# Frontend checks & full-stack Playwright E2E
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend run build
npm --prefix frontend run test:e2e
```

---

## 9. Deployment & Architecture Docs

- **GitHub Repository:** https://github.com/radhika-droid/krillingo_clone
- **Hosted Application URL (Render):** https://krillingo-web.onrender.com (Next.js Web Service connected to `https://krillingo-api.onrender.com` FastAPI + SQLite via [render.yaml](render.yaml))
- **Additional Docs:** [PRD](docs/PRD.md) · [Product Research](docs/RESEARCH.md) · [Design System](docs/DESIGN_SYSTEM.md) · [HLD](docs/HLD.md) · [LLD](docs/LLD.md) · [Database Schema](docs/DATABASE_SCHEMA.md) · [Testing](docs/TESTING.md)
