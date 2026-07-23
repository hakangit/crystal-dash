"use strict";
/**
 * Game state machine: title → playing → complete / gameover.
 */
const Game = (() => {
  let mode = "title"; // title | playing | complete | gameover
  let levelIndex = 0;
  let run = null;
  let totalScore = 0;
  let playerGroup = null;
  let raf = 0;

  function loadLevel(index) {
    levelIndex = Math.max(0, Math.min(Levels.count() - 1, index));
    const data = Levels.get(levelIndex);
    World.clear();
    const platforms = World.build(data);

    if (!playerGroup) {
      playerGroup = Player.buildMesh();
      Scene3D.getScene().add(playerGroup);
    }
    Player.spawn(data.spawn);
    Scene3D.snapCamera(Player.getPos(), Player.getYaw());

    run = CrystalLogic.createRunState(levelIndex, data);
    run.score = totalScore;
    UI.updateHud(run);
    return platforms;
  }

  async function startFromTitle() {
    await AudioFX.unlock();
    AudioFX.startMusic();
    totalScore = 0;
    levelIndex = 0;
    Input.reset();
    loadLevel(0);
    mode = "playing";
    UI.showPlaying();
    UI.toast(Levels.get(0).name, 2000);
  }

  function nextLevel() {
    if (levelIndex >= Levels.count() - 1) {
      // replay from start keeping vibe
      totalScore = 0;
      levelIndex = 0;
    } else {
      levelIndex += 1;
    }
    Input.reset();
    loadLevel(levelIndex);
    mode = "playing";
    UI.showPlaying();
    UI.toast(Levels.get(levelIndex).name, 2000);
  }

  function retry() {
    // keep totalScore from previous completed levels only — reset this level attempt
    // recreate run with current totalScore baseline from previous clears
    Input.reset();
    // strip this attempt's partial score: reload level with totalScore as base
    loadLevel(levelIndex);
    mode = "playing";
    UI.showPlaying();
  }

  function toMenu() {
    mode = "title";
    World.clear();
    UI.showTitle();
    CrystalSave.renderPicker();
  }

  function collectGemsAndRings() {
    if (!run || run.finished || run.failed) return;
    const p = Player.getPos();
    const L = CrystalLogic;
    const gems = World.getGems();
    const rings = World.getRings();

    for (let i = 0; i < gems.length; i++) {
      if (run.collectedGemIds[i]) continue;
      const g = gems[i];
      if (L.dist3(p.x, p.y + 0.6, p.z, g.x, g.y, g.z) < L.GEM_RADIUS) {
        run.collectedGemIds[i] = true;
        World.hideGem(i);
        const pts = L.scoreGem(run);
        AudioFX.gem();
        UI.toast("+" + pts + " gem", 900);
        UI.updateHud(run);
      }
    }

    for (let i = 0; i < rings.length; i++) {
      if (run.collectedRingIds[i]) continue;
      const r = rings[i];
      if (L.dist3(p.x, p.y + 0.6, p.z, r.x, r.y, r.z) < L.RING_RADIUS) {
        run.collectedRingIds[i] = true;
        World.hideRing(i);
        L.scoreRing(run);
        AudioFX.ring();
        UI.toast("Boost ring!", 900);
        UI.updateHud(run);
      }
    }

    // portal
    const portal = World.getPortalPos();
    if (portal && L.dist3(p.x, p.y + 0.6, p.z, portal.x, portal.y, portal.z) < L.PORTAL_RADIUS) {
      finishLevel();
    }
  }

  async function finishLevel() {
    if (!run || run.finished) return;
    const bonus = CrystalLogic.scoreLevelClear(run, Math.max(0, 120 - run.elapsed));
    totalScore = run.score;
    mode = "complete";
    AudioFX.win();
    UI.updateHud(run);

    const isLast = levelIndex >= Levels.count() - 1;
    const title = isLast ? "You beat Crystal Dash!" : "Level Clear!";
    const detail =
      run.gemsCollected + "/" + run.gemsTotal + " gems · bonus +" + bonus.total +
      (isLast ? " · Best " + Math.max(CrystalSave.getBest(), run.score) : "");
    UI.showComplete(title, detail, run.score, isLast);

    await CrystalSave.saveProgress(CrystalLogic.highScoreSummary(run));
  }

  async function handleFall() {
    if (!run || run.finished || run.failed) return;
    AudioFX.fall();
    const dead = CrystalLogic.loseLife(run);
    UI.updateHud(run);
    if (dead) {
      mode = "gameover";
      run.failed = true;
      AudioFX.lose();
      UI.showGameOver(run.score);
      await CrystalSave.saveProgress(CrystalLogic.highScoreSummary(run));
      return;
    }
    // respawn
    const data = World.getLevel();
    Player.spawn(data.spawn);
    Scene3D.snapCamera(Player.getPos(), Player.getYaw());
    UI.toast("Respawn · " + run.lives + " left", 1200);
  }

  function tick() {
    raf = requestAnimationFrame(tick);
    const dt = Scene3D.getDelta();

    if (mode === "playing" && run) {
      run.elapsed += dt;
      Player.update(dt, World.getPlatforms());
      Scene3D.followPlayer(Player.getPos(), Player.getYaw(), dt);
      World.animate(dt);
      collectGemsAndRings();

      if (Player.getPos().y < CrystalLogic.FALL_Y) {
        handleFall();
      }
      UI.updateHud(run);
    } else if (mode === "title") {
      // gentle idle: spin stars only
      World.animate(dt);
    } else {
      World.animate(dt);
      Scene3D.followPlayer(Player.getPos(), Player.getYaw(), dt);
    }

    Scene3D.render();
  }

  function startLoop() {
    cancelAnimationFrame(raf);
    tick();
  }

  function getMode() { return mode; }

  return {
    startFromTitle,
    nextLevel,
    retry,
    toMenu,
    startLoop,
    getMode,
    loadLevel,
  };
})();
