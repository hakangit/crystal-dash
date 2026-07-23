"""SQLite data layer for Crystal Dash progress.

Small, dependency-free wrapper around sqlite3. All SQL lives here so the API
layer (app.py) never touches the database directly.
"""
import json
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

DB_PATH = Path(os.environ.get("CRYSTAL_DB") or (Path(__file__).parent / "progress.db"))


@contextmanager
def _conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db():
    """Create tables if they don't exist. Safe to call repeatedly."""
    with _conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS profiles (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                name        TEXT    NOT NULL UNIQUE,
                created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS saves (
                id                INTEGER PRIMARY KEY AUTOINCREMENT,
                profile_id        INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
                slot              INTEGER NOT NULL DEFAULT 1,
                state_json        TEXT    NOT NULL,
                best_score        INTEGER NOT NULL DEFAULT 0,
                last_score        INTEGER NOT NULL DEFAULT 0,
                level_reached     INTEGER NOT NULL DEFAULT 1,
                playtime_seconds  INTEGER NOT NULL DEFAULT 0,
                updated_at        TEXT    NOT NULL DEFAULT (datetime('now')),
                UNIQUE(profile_id, slot)
            );
            """
        )


def list_profiles():
    """All profiles with slot-1 save summary for the title picker."""
    with _conn() as conn:
        rows = conn.execute(
            """
            SELECT p.id, p.name, p.created_at,
                   s.best_score, s.last_score, s.level_reached,
                   s.playtime_seconds, s.updated_at
            FROM profiles p
            LEFT JOIN saves s ON s.profile_id = p.id AND s.slot = 1
            ORDER BY p.id
            """
        ).fetchall()
        return [dict(r) for r in rows]


def get_profile(profile_id):
    with _conn() as conn:
        row = conn.execute(
            "SELECT id, name, created_at FROM profiles WHERE id = ?", (profile_id,)
        ).fetchone()
        return dict(row) if row else None


def get_profile_by_name(name):
    with _conn() as conn:
        row = conn.execute(
            "SELECT id, name, created_at FROM profiles WHERE name = ?", (name,)
        ).fetchone()
        return dict(row) if row else None


def create_profile(name):
    """Create a profile, or return the existing one if the name is taken."""
    existing = get_profile_by_name(name)
    if existing:
        return existing
    with _conn() as conn:
        cur = conn.execute("INSERT INTO profiles (name) VALUES (?)", (name,))
        new_id = cur.lastrowid
    return get_profile(new_id)


def get_save(profile_id, slot=1):
    with _conn() as conn:
        row = conn.execute(
            "SELECT * FROM saves WHERE profile_id = ? AND slot = ?",
            (profile_id, slot),
        ).fetchone()
        if not row:
            return None
        d = dict(row)
        d["state"] = json.loads(d.pop("state_json"))
        return d


def upsert_save(
    profile_id,
    slot,
    state,
    best_score=0,
    last_score=0,
    level_reached=1,
    playtime_seconds=0,
):
    """Insert or update the save for (profile, slot). Best score only rises."""
    with _conn() as conn:
        existing = conn.execute(
            "SELECT best_score FROM saves WHERE profile_id = ? AND slot = ?",
            (profile_id, slot),
        ).fetchone()
        if existing:
            best_score = max(int(best_score or 0), int(existing["best_score"] or 0))

        conn.execute(
            """
            INSERT INTO saves (profile_id, slot, state_json, best_score, last_score,
                               level_reached, playtime_seconds, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
            ON CONFLICT(profile_id, slot) DO UPDATE SET
                state_json       = excluded.state_json,
                best_score       = excluded.best_score,
                last_score       = excluded.last_score,
                level_reached    = excluded.level_reached,
                playtime_seconds = excluded.playtime_seconds,
                updated_at       = datetime('now')
            """,
            (
                profile_id,
                slot,
                json.dumps(state),
                best_score,
                last_score,
                level_reached,
                playtime_seconds,
            ),
        )
    return get_save(profile_id, slot)
