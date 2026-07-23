"""End-to-end tests for the progress API, each against a fresh temp database."""
import pytest
from fastapi.testclient import TestClient

import db
import app as appmod


@pytest.fixture
def client(tmp_path):
    db.DB_PATH = tmp_path / "test.db"
    db.init_db()
    return TestClient(appmod.app)


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["game"] == "crystal-dash"


def test_create_and_list_profile(client):
    r = client.post("/api/profiles", json={"name": "Zoe"})
    assert r.status_code == 200
    pid = r.json()["id"]
    assert r.json()["name"] == "Zoe"

    profiles = client.get("/api/profiles").json()
    assert any(p["id"] == pid and p["name"] == "Zoe" for p in profiles)


def test_duplicate_profile_returns_existing(client):
    a = client.post("/api/profiles", json={"name": "Sam"}).json()
    b = client.post("/api/profiles", json={"name": "Sam"}).json()
    assert a["id"] == b["id"]


def test_save_roundtrip(client):
    pid = client.post("/api/profiles", json={"name": "Zoe"}).json()["id"]

    assert client.get(f"/api/profiles/{pid}/save").json()["exists"] is False

    state = {"lastLevel": 2, "gems": 5, "finished": True}
    r = client.put(
        f"/api/profiles/{pid}/save",
        json={
            "state": state,
            "best_score": 1200,
            "last_score": 900,
            "level_reached": 2,
            "playtime_seconds": 180,
        },
    )
    assert r.status_code == 200

    loaded = client.get(f"/api/profiles/{pid}/save").json()
    assert loaded["exists"] is True
    assert loaded["best_score"] == 1200
    assert loaded["last_score"] == 900
    assert loaded["level_reached"] == 2
    assert loaded["state"]["lastLevel"] == 2
    assert loaded["state"]["gems"] == 5


def test_best_score_only_rises(client):
    pid = client.post("/api/profiles", json={"name": "Zoe"}).json()["id"]
    client.put(
        f"/api/profiles/{pid}/save",
        json={"state": {}, "best_score": 500, "last_score": 500},
    )
    client.put(
        f"/api/profiles/{pid}/save",
        json={"state": {}, "best_score": 200, "last_score": 200},
    )
    loaded = client.get(f"/api/profiles/{pid}/save").json()
    assert loaded["best_score"] == 500
    assert loaded["last_score"] == 200


def test_save_unknown_profile_404(client):
    r = client.put(
        "/api/profiles/9999/save",
        json={"state": {}, "best_score": 1},
    )
    assert r.status_code == 404
