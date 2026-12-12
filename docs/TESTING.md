# Testing Strategy & Quality Assurance — Krillingo

## 1. Testing Pyramid

| Layer | Tooling | Scope |
|---|---|---|
| **Backend API & SQLite Tests** | `pytest` + FastAPI `TestClient` | Seeded courses, guest onboarding, sequential locks, heart deduction/practice recovery, atomic lesson completion, `attemptId` idempotency, guest-to-account upgrade, shop, settings |
| **Frontend Static Checks** | TypeScript (`tsc --noEmit`), ESLint (`next lint`), Production Build (`next build`) | Strict type checking across all 15 App Router routes |
| **Full-Stack E2E & Visual QA** | Playwright (Chromium against live FastAPI + Next.js) | Landing → Name → Language → Motivation → Daily Goal → `/learn` → Locked nodes → Unit Guidebook → Lesson 1 (5 formats + wrong answer feedback) → Results + reload idempotency → Guest profile upgrade → Reload persistence → Leaderboard/Shop/Profile/Mobile `390x844` + 0 hydration/console errors |

---

## 2. Running All Checks

### Backend (`backend/`)
```bash
PYTHONPATH=backend backend/.venv/bin/pytest backend/tests -v
```

### Frontend (`frontend/`)
```bash
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend run build
npm --prefix frontend run test:e2e
```
