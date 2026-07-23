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
  // Friendlier platformer tuning (wider jumps, stickier air control)
  const GRAVITY = 22;
  const JUMP_SPEED = 12.5;
  const MOVE_SPEED = 11;
  const DASH_SPEED = 18;
  const DASH_DURATION = 0.28;
  const AIR_CONTROL = 0.85;
  const FRICTION = 10;
  const GEM_RADIUS = 1.45;
  const RING_RADIUS = 1.9;
  const PORTAL_RADIUS = 2.6;
  const PLAYER_RADIUS = 0.5;
  // coyote time + jump buffer handled in player (seconds)
  const COYOTE_TIME = 0.14;
  const JUMP_BUFFER = 0.14;
  // slightly taller land snap so jumps feel sticky
  const LAND_SNAP = 0.55;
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
    // slightly larger footprint = easier landings
    const r = PLAYER_RADIUS * 1.15;
    for (const p of platforms) {
      const halfW = p.w / 2;
      const halfD = p.d / 2;
      const top = p.y + p.h / 2;
      if (
        px + r > p.x - halfW &&
        px - r < p.x + halfW &&
        pz + r > p.z - halfD &&
        pz - r < p.z + halfD
      ) {
        // accept if feet are near the top and not rising hard
        if (feetY >= top - 0.55 && feetY <= top + LAND_SNAP && vy <= 1.2) {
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
    COYOTE_TIME,
    JUMP_BUFFER,
    LAND_SNAP,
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
