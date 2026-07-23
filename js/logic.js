"use strict";
/**
 * Pure game logic — no DOM, no Three.js.
 * Used by the live game and by Node unit tests.
 */
const CrystalLogic = (() => {
  const GEM_POINTS = 100;
  const RING_POINTS = 50;
  const LEVEL_CLEAR_BONUS = 500;
  const TIME_BONUS_PER_SEC = 2; // leftover time value (soft)
  const FALL_Y = -20;
  const GRAVITY = 28;
  const JUMP_SPEED = 11.5;
  const MOVE_SPEED = 9;
  const DASH_SPEED = 16;
  const DASH_DURATION = 0.22;
  const AIR_CONTROL = 0.55;
  const FRICTION = 12;
  const GEM_RADIUS = 1.1;
  const RING_RADIUS = 1.6;
  const PORTAL_RADIUS = 2.2;
  const PLAYER_RADIUS = 0.45;
  const PLAYER_HEIGHT = 1.1;

  function createRunState(levelIndex, levelData) {
    return {
      levelIndex,
      levelName: levelData.name,
      gemsTotal: levelData.gems.length,
      gemsCollected: 0,
      score: 0,
      lives: 3,
      elapsed: 0,
      finished: false,
      failed: false,
      collectedGemIds: {},
      collectedRingIds: {},
      combo: 0,
    };
  }

  function scoreGem(state) {
    state.gemsCollected += 1;
    state.combo += 1;
    const mult = 1 + Math.min(4, state.combo - 1) * 0.25;
    const pts = Math.round(GEM_POINTS * mult);
    state.score += pts;
    return pts;
  }

  function scoreRing(state) {
    state.combo += 1;
    const pts = RING_POINTS;
    state.score += pts;
    return pts;
  }

  function scoreLevelClear(state, remainingHintSec) {
    const timeBonus = Math.max(0, Math.floor((remainingHintSec || 0) * TIME_BONUS_PER_SEC));
    const gemBonus = state.gemsCollected === state.gemsTotal ? 250 : 0;
    const total = LEVEL_CLEAR_BONUS + timeBonus + gemBonus;
    state.score += total;
    state.finished = true;
    return { total, timeBonus, gemBonus, base: LEVEL_CLEAR_BONUS };
  }

  function loseLife(state) {
    state.lives -= 1;
    state.combo = 0;
    if (state.lives <= 0) {
      state.failed = true;
      return true;
    }
    return false;
  }

  /** AABB platform vs cylinder-ish player feet. Returns ground Y if standing. */
  function groundY(platforms, px, pz, py, vy) {
    const feetY = py;
    let best = null;
    for (const p of platforms) {
      const halfW = p.w / 2;
      const halfD = p.d / 2;
      const top = p.y + p.h / 2;
      if (
        px + PLAYER_RADIUS > p.x - halfW &&
        px - PLAYER_RADIUS < p.x + halfW &&
        pz + PLAYER_RADIUS > p.z - halfD &&
        pz - PLAYER_RADIUS < p.z + halfD
      ) {
        // accept if feet are near the top and not rising hard
        if (feetY >= top - 0.35 && feetY <= top + 0.55 && vy <= 0.5) {
          if (best === null || top > best) best = top;
        }
      }
    }
    return best;
  }

  function distXZ(ax, az, bx, bz) {
    const dx = ax - bx;
    const dz = az - bz;
    return Math.sqrt(dx * dx + dz * dz);
  }

  function dist3(ax, ay, az, bx, by, bz) {
    const dx = ax - bx;
    const dy = ay - by;
    const dz = az - bz;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  function formatTime(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ":" + String(r).padStart(2, "0");
  }

  function highScoreSummary(state) {
    return {
      score: state.score,
      gems: state.gemsCollected,
      gemsTotal: state.gemsTotal,
      level: state.levelIndex + 1,
      levelName: state.levelName,
      elapsed: Math.round(state.elapsed),
      finished: state.finished,
    };
  }

  return {
    GEM_POINTS,
    RING_POINTS,
    LEVEL_CLEAR_BONUS,
    FALL_Y,
    GRAVITY,
    JUMP_SPEED,
    MOVE_SPEED,
    DASH_SPEED,
    DASH_DURATION,
    AIR_CONTROL,
    FRICTION,
    GEM_RADIUS,
    RING_RADIUS,
    PORTAL_RADIUS,
    PLAYER_RADIUS,
    PLAYER_HEIGHT,
    createRunState,
    scoreGem,
    scoreRing,
    scoreLevelClear,
    loseLife,
    groundY,
    distXZ,
    dist3,
    formatTime,
    highScoreSummary,
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = CrystalLogic;
}
