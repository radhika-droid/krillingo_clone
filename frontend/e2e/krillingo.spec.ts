import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SCREENSHOT_DIR = path.resolve(__dirname, '../../docs/screenshots');

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
});

test('Next.js + FastAPI + SQLite full flow: landing -> name -> language -> lesson -> results -> upgrade profile -> persistence', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(`${page.url()} :: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`${page.url()} :: ${msg.text()}`);
  });

  await page.addInitScript(() => {
    (window as unknown as { __krillSpoken: string[] }).__krillSpoken = [];
    const synth = window.speechSynthesis;
    if (synth) {
      synth.getVoices = () =>
        [{ lang: 'es-ES', localService: true, name: 'Test ES' } as SpeechSynthesisVoice];
      synth.speak = (utter: SpeechSynthesisUtterance) => {
        (window as unknown as { __krillSpoken: string[] }).__krillSpoken.push(utter.text);
      };
    }
  });

  // 1. Landing Page -> test UI language switching (EN -> HI -> ES -> EN) & morphing mascot -> /onboarding
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /actually speak/i })).toBeVisible();
  const langSelect = page.locator('header select');
  await langSelect.selectOption('hi');
  await expect(page.getByRole('button', { name: /शुरू करें/i }).first()).toBeVisible();
  await langSelect.selectOption('es');
  await expect(page.getByRole('button', { name: /Empezar ahora/i }).first()).toBeVisible();
  await langSelect.selectOption('en');
  await expect(page.getByRole('heading', { name: /actually speak/i })).toBeVisible();
  await page.getByRole('button', { name: /Play with Kriko mascot/i }).click();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'landing.png') });
  await page.getByRole('link', { name: /^Get Started$/i }).first().click();

  // 2. Onboarding Step 1: Ask Name First
  await expect(page).toHaveURL(/\/onboarding/);
  await expect(page.getByText(/What should I call you\?/i)).toBeVisible();
  await page.getByLabel(/Your First Name or Nickname/i).fill('Arjun Mehta');
  await page.getByRole('button', { name: /^Continue$/i }).click();

  // 3. Onboarding Step 2: Languages
  await expect(page.getByRole('heading', { name: /I want to learn/i })).toBeVisible();
  await page.getByRole('button', { name: /Spanish/i }).click();
  await page.getByRole('button', { name: /^Continue$/i }).click();

  // 4. Onboarding Step 3: Reason
  await page.getByRole('button', { name: /Travel & culture/i }).click();
  await page.getByRole('button', { name: /^Continue$/i }).click();

  // 5. Onboarding Step 4: Daily Goal -> Explore Path
  await page.getByRole('button', { name: /Regular/i }).click();
  await page.getByRole('button', { name: /Explore Path/i }).click();

  // 6. Learning Dashboard
  await expect(page).toHaveURL(/\/learn/);
  await expect(page.getByRole('heading', { name: /Spanish Foundations/i })).toBeVisible();
  await expect(page.getByText(/Create a profile to save your progress!/i)).toBeVisible();

  // Hovering trail mascot leaps Kriko from left side to right side of the learning trail
  const trailSlot = page.getByTestId('trail-mascot-slot');
  await expect(trailSlot).toHaveAttribute('data-side', 'left');
  await page.getByRole('button', { name: /make Kriko jump across the trail/i }).hover();
  await expect(trailSlot).toHaveAttribute('data-side', 'right');
  await page.waitForTimeout(650);

  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'dashboard.png') });

  // Verify Lesson 2 is locked
  await page.getByRole('button', { name: /Polite Expressions — Locked/i }).click();
  await expect(page.getByRole('button', { name: /Complete previous lesson/i })).toBeVisible();

  // Unit Guidebook
  await page.goto('/learn/unit/es-u1');
  await expect(page.getByRole('heading', { name: /Greetings & First Words/i })).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'unit-detail.png') });

  // 7. Start Lesson 1
  await page.goto('/lesson/es-u1-l1');
  await expect(page.getByText(/How do you say "Hello" in Spanish\?/i)).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'lesson.png') });

  // Q1: Multiple choice
  await page.getByRole('button', { name: /1\s*Hola/i }).click();
  await page.getByRole('button', { name: /^Check$/i }).click();
  await expect(page.getByText('Nice job!')).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'correct-answer.png') });
  await page.getByRole('button', { name: /^Continue$/i }).click();

  // Q2: Word bank
  await expect(page.getByText(/Buenos días/i)).toBeVisible();
  await page.getByRole('button', { name: 'Good', exact: true }).click();
  await page.getByRole('button', { name: 'morning', exact: true }).click();
  await page.getByRole('button', { name: /^Check$/i }).click();
  await expect(page.getByText('Nice job!')).toBeVisible();
  await page.getByRole('button', { name: /^Continue$/i }).click();

  // Q3: Listening (Intentionally wrong)
  await expect(page.getByText(/Listen carefully and choose what you hear/i)).toBeVisible();
  await page.getByRole('button', { name: /Buenos días/i }).click();
  await page.getByRole('button', { name: /^Check$/i }).click();
  await expect(page.getByText(/Correct solution:/i)).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'incorrect-answer.png') });
  await page.getByRole('button', { name: /Got it/i }).click();

  // Q4: Matching Pairs
  await expect(page.getByText(/Tap the matching Spanish and English pairs/i)).toBeVisible();
  const pairs: [string, string][] = [
    ['Hola', 'Hello'],
    ['Adiós', 'Goodbye'],
    ['Buenas tardes', 'Good afternoon'],
    ['Hasta luego', 'See you later'],
  ];
  for (const [es, en] of pairs) {
    await page.getByRole('button', { name: es, exact: true }).click();
    await page.getByRole('button', { name: en, exact: true }).click();
  }
  await page.getByRole('button', { name: /^Check$/i }).click();
  await expect(page.getByText('Nice job!')).toBeVisible();
  await page.getByRole('button', { name: /^Continue$/i }).click();

  // Q5: Typed Translation
  await expect(page.getByText(/Adiós, hasta mañana/i)).toBeVisible();
  await page.waitForTimeout(250);
  const spoken = await page.evaluate(
    () => (window as unknown as { __krillSpoken: string[] }).__krillSpoken
  );
  expect(spoken).toContain('Buenos días');
  expect(spoken).toContain('Buenas noches');
  expect(spoken).toContain('Adiós, hasta mañana');
  await page.getByLabel('Your translation').fill('Goodbye, see you tomorrow');
  await page.getByRole('button', { name: /^Check$/i }).click();
  await expect(page.getByText('Nice job!')).toBeVisible();
  await page.getByRole('button', { name: /Finish Lesson/i }).click();

  // 8. Result Page & Idempotency
  await expect(page).toHaveURL(/\/lesson\/es-u1-l1\/result\?attemptId=/);
  await expect(page.getByRole('heading', { name: /Lesson Complete!/i })).toBeVisible();
  await expect(page.getByText('+15', { exact: true })).toBeVisible();
  await expect(page.getByText('80%')).toBeVisible();
  await expect(page.getByRole('link', { name: /Save Profile/i })).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'results.png') });

  await page.reload();
  await expect(page.getByText(/already recorded/i)).toBeVisible();

  // 9. Upgrade Guest to Saved Profile
  await page.getByRole('link', { name: /Save Profile/i }).click();
  await expect(page).toHaveURL(/\/register/);
  await page.getByLabel('Email').fill(`arjun_${Date.now()}@krillingo.app`);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: /Save Progress & Continue/i }).click();

  await expect(page).toHaveURL(/\/learn/);
  await page.reload();
  await expect(page.getByText(/1 \/ 12 lessons completed · 15 Total XP/i)).toBeVisible();
  await expect(page.getByRole('button', { name: /Polite Expressions — Ready to start/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Legendary Sprint/i })).toBeVisible();

  // Verify Dark Mode toggle
  await page.getByRole('button', { name: /Switch to dark mode/i }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'dark-dashboard.png') });
  await page.getByRole('button', { name: /Switch to light mode/i }).click();

  // 10. Secondary Pages + Dynamic Leaderboard + Clean UI Copy + Streak Simulation + Screenshots
  await page.goto('/settings');
  await expect(page.getByText(/SQLite|FastAPI/i)).toHaveCount(0);
  await page.getByRole('button', { name: /Simulate \+1 Day/i }).click();
  await expect(page.getByText(/Streak incremented to 2 days!/i)).toBeVisible();
  await page.goto('/leaderboard');
  await expect(page.getByRole('heading', { name: /Bronze League Standings/i })).toBeVisible();
  await page.getByRole('button', { name: /Simulate Live Rivals/i }).click();
  await expect(page.getByText(/League standings updated/i)).toBeVisible();
  await page.getByRole('button', { name: /All Time/i }).click();
  await expect(page.getByText(/Arjun Mehta/i).first()).toBeVisible();
  await expect(page.getByText(/Friends & Study Clubs/i)).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'leaderboard.png') });

  await page.goto('/shop');
  await expect(page.getByText(/Super Krillingo/i)).toBeVisible();

  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Arjun Mehta' })).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'profile.png') });

  await page.goto('/login');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'login.png') });

  // Mobile check
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/learn');
  await expect(page.getByRole('navigation', { name: /Mobile navigation/i })).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile-dashboard.png') });

  expect(errors).toEqual([]);
});
