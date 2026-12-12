import os
import tempfile
import uuid
import pytest
from fastapi.testclient import TestClient

# Isolate test SQLite DB before importing app
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c
    if os.path.exists(_tmp_db.name):
        os.unlink(_tmp_db.name)


def test_health_and_seeded_courses(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["database"] == "sqlite"

    courses = client.get("/api/courses")
    assert courses.status_code == 200
    data = courses.json()
    assert len(data) == 4
    assert data[0]["id"] == "es-en"
    assert data[0]["totalLessons"] == 12


def test_guest_onboarding_lesson_idempotency_and_upgrade(client: TestClient):
    # 1. Guest onboarding (Name -> Language -> Goal)
    ob = client.post(
        "/api/auth/onboarding",
        json={
            "displayName": "Arjun",
            "courseId": "es-en",
            "learningReason": "Travel & culture",
            "dailyGoalXp": 30,
        },
    )
    assert ob.status_code == 200
    guest = ob.json()
    assert guest["isGuest"] is True
    assert guest["displayName"] == "Arjun"
    headers = {"X-User-Id": guest["id"]}

    # 2. Lesson 2 is locked before Lesson 1
    l2 = client.get("/api/lessons/es-u1-l2", headers=headers)
    assert l2.status_code == 200
    assert l2.json()["isLocked"] is True

    # 3. Deduct 1 heart and refill
    deduct = client.post("/api/hearts/deduct", headers=headers)
    assert deduct.status_code == 200
    assert deduct.json()["hearts"] == 4

    # 4. Complete Lesson 1 with 100% accuracy
    attempt_id = str(uuid.uuid4())
    comp = client.post(
        "/api/lessons/es-u1-l1/complete",
        headers=headers,
        json={"attemptId": attempt_id, "correctCount": 5, "totalCount": 5},
    )
    assert comp.status_code == 200
    body = comp.json()
    assert body["alreadyClaimed"] is False
    assert body["xpEarned"] == 25  # 15 base + 10 perfect bonus
    assert body["streakAfter"] == 1

    # 5. Idempotency: duplicate submission does not award duplicate XP
    dup = client.post(
        "/api/lessons/es-u1-l1/complete",
        headers=headers,
        json={"attemptId": attempt_id, "correctCount": 5, "totalCount": 5},
    )
    assert dup.status_code == 200
    assert dup.json()["alreadyClaimed"] is True

    # 6. Lesson 2 is now unlocked
    l2_after = client.get("/api/lessons/es-u1-l2", headers=headers)
    assert l2_after.json()["isLocked"] is False

    # 7. Upgrade guest to saved profile preserving XP
    reg = client.post(
        "/api/auth/register",
        headers=headers,
        json={
            "displayName": "Arjun Mehta",
            "email": "arjun_pytest@krillingo.app",
            "password": "password123",
        },
    )
    assert reg.status_code == 200
    assert reg.json()["isGuest"] is False

    dash = client.get("/api/dashboard", headers=headers)
    assert dash.status_code == 200
    assert dash.json()["stats"]["totalXp"] == 25
    assert dash.json()["stats"]["lessonsCompleted"] == 1
    assert any(e["isCurrentUser"] for e in dash.json()["leaderboard"])


def test_shop_practice_quests_settings_and_course_switch(client: TestClient):
    demo = client.post("/api/auth/demo-login")
    assert demo.status_code == 200
    headers = {"X-User-Id": demo.json()["id"]}

    # Deduct heart then recover via practice
    client.post("/api/hearts/deduct", headers=headers)
    rec = client.post("/api/hearts/practice-recover", headers=headers)
    assert rec.status_code == 200
    assert rec.json()["hearts"] == 5

    # Buy streak freeze (40 gems from 80 -> 40)
    freeze = client.post("/api/shop/streak-freeze", headers=headers)
    assert freeze.status_code == 200
    assert freeze.json()["streak"]["streakFreezes"] == 2
    assert freeze.json()["stats"]["gems"] == 40

    # Switch course & update settings
    sw = client.post("/api/users/me/course", headers=headers, json={"courseId": "fr-en"})
    assert sw.status_code == 200
    assert sw.json()["activeCourseId"] == "fr-en"

    st = client.patch(
        "/api/users/me/settings",
        headers=headers,
        json={
            "displayName": "Maya R.",
            "bio": "Learning French too!",
            "dailyGoalXp": 50,
            "timezone": "UTC",
            "soundEffectsEnabled": True,
            "ttsEnabled": False,
        },
    )
    assert st.status_code == 200
    assert st.json()["dailyGoalXp"] == 50
    assert st.json()["ttsEnabled"] is False

    # Simulate next-day activity & check streak increment
    sim = client.post("/api/streaks/simulate-day", headers=headers)
    assert sim.status_code == 200
    assert sim.json()["streak"]["currentStreak"] == 4

    # Dynamic multi-user leaderboard (includes registered learners + live rival pulse)
    reg2 = client.post(
        "/api/auth/register",
        json={
            "displayName": "Priya Nair",
            "email": "priya_lb@krillingo.app",
            "password": "password123",
        },
    )
    assert reg2.status_code == 200
    lb = client.get("/api/leaderboard?sort=all_time", headers=headers)
    assert lb.status_code == 200
    lb_names = {entry["displayName"] for entry in lb.json()}
    assert "Priya Nair" in lb_names
    assert "Maya R." in lb_names

    pulsed = client.post("/api/leaderboard/pulse", headers=headers)
    assert pulsed.status_code == 200
    assert len(pulsed.json()) >= 7

