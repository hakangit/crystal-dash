"""Crystal Dash 3D — progress API + static game server.

Run from the backend/ folder:
    python -m uvicorn app:app --port 8000

Then open http://localhost:8000 — the game is served here (same origin as the
API). Opening index.html directly still works offline; saving just won't stick.
"""
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import db

ROOT = Path(__file__).parent.parent


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_db()
    yield


app = FastAPI(title="Crystal Dash Progress API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ProfileIn(BaseModel):
    name: str


class SaveIn(BaseModel):
    state: dict
    best_score: int = 0
    last_score: int = 0
    level_reached: int = 1
    playtime_seconds: int = 0


@app.get("/api/health")
def health():
    return {"status": "ok", "game": "crystal-dash"}


@app.get("/api/profiles")
def get_profiles():
    return db.list_profiles()


@app.post("/api/profiles")
def post_profile(body: ProfileIn):
    name = body.name.strip() or "Player"
    return db.create_profile(name)


@app.get("/api/profiles/{profile_id}/save")
def get_profile_save(profile_id: int, slot: int = 1):
    if not db.get_profile(profile_id):
        raise HTTPException(status_code=404, detail="profile not found")
    save = db.get_save(profile_id, slot)
    if not save:
        return {"exists": False}
    return {"exists": True, **save}


@app.put("/api/profiles/{profile_id}/save")
def put_profile_save(profile_id: int, body: SaveIn, slot: int = 1):
    if not db.get_profile(profile_id):
        raise HTTPException(status_code=404, detail="profile not found")
    return db.upsert_save(
        profile_id,
        slot,
        body.state,
        best_score=body.best_score,
        last_score=body.last_score,
        level_reached=body.level_reached,
        playtime_seconds=body.playtime_seconds,
    )


app.mount("/", StaticFiles(directory=str(ROOT), html=True), name="game")
