"use strict";
/**
 * Game state machine: title → playing → complete / gameover.
 */
const Game = (() => {
  let mode = "title";
  let levelIndex = 0;
  let run = null;
  let totalScore = 0;
  let playerGroup = null;
  let raf = 0;

  function loadLevel(index) {
    levelIndex = Math.max(0, Math.min(Levels.count() - 1, index));
    const data = Levels.get(levelIndex);
    World.clear();
    if (typeof FX !== "undefined") FX.clear();
    World.build(data);

    if (!playerGroup) {
      playerGroup = Player.buildMesh();
      Scene3D.getScene().add(playerGroup);
    }
    Player.spawn(data.spawn);
    Scene3D.snapCamera(Player.getPos(), Player.getYaw());
    if (typeof Skyships !== "undefined") {
      Skyships.clear();
      Skyships.init();
      if (Skyships.setTheme) Skyships.setTheme(data);
    }
    if (typeof Atmos !== "undefined") {
      // atmosphere is persistent; just re-tint
      if (Atmos.setTheme) Atmos.setTheme(data);
    }

    run = CrystalLogic.createRunState(levelIndex, data);
    run.score = totalScore;
    UI.updateHud(run);
  }

  async function startFromTitle() {
    await AudioFX.unlock();
    AudioFX.startMusic();
    totalScore = 0;
    levelIndex = 0;
    Input.reset();
    Input.setEnabled(true);
    loadLevel(0);
    mode = "playing";
    UI.showPlaying();
    UI.toast(Levels.get(0).name + " · click game to use mouse", 2400);
  }

  function nextLevel() {
    if (levelIndex >= Levels.count() - 1) {
      totalScore = 0;
      levelIndex = 0;
    } else {
      levelIndex += 1;
    }
    Input.reset();
    Input.setEnabled(true);
    loadLevel(levelIndex);
    mode = "playing";
    UI.showPlaying();
    UI.toast(Levels.get(levelIndex).name, 2000);
  }

  function retry() {
    Input.reset();
    Input.setEnabled(true);
    loadLevel(levelIndex);
    mode = "playing";
    UI.showPlaying();
  }

  function toMenu() {
    mode = "title";
    Input.setEnabled(false);
    Input.reset();
    World.clear();
    if (typeof FX !== "undefined") FX.clear();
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
        if (typeof FX !== "undefined") FX.gemCollect(g.x, g.y, g.z);
        Scene3D.punchFov(4);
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
        if (typeof FX !== "undefined") FX.ringBoost(r.x, r.y, r.z);
        Scene3D.punchFov(10);
        Scene3D.shake(0.12);
        L.scoreRing(run);
        AudioFX.ring();
        UI.toast("Boost ring!", 900);
        UI.updateHud(run);
      }
    }

    const portal = World.getPortalPos();
    if (
      portal &&
      L.dist3(p.x, p.y + 0.6, p.z, portal.x, portal.y, portal.z) < L.PORTAL_RADIUS
    ) {
      finishLevel();
    }
  }

  async function finishLevel() {
    if (!run || run.finished) return;
    const bonus = CrystalLogic.scoreLevelClear(run, Math.max(0, 120 - run.elapsed));
    totalScore = run.score;
    mode = "complete";
    Input.setEnabled(false);
    AudioFX.win();
    Scene3D.punchFov(12);
    Scene3D.shake(0.18);
    UI.updateHud(run);

    const isLast = levelIndex >= Levels.count() - 1;
    const title = isLast ? "You beat Crystal Dash!" : "Level Clear!";
    const detail =
      run.gemsCollected +
      "/" +
      run.gemsTotal +
      " gems · bonus +" +
      bonus.total +
      (isLast
        ? " · Best " + Math.max(CrystalSave.getBest(), run.score)
        : "");
    UI.showComplete(title, detail, run.score, isLast);

    await CrystalSave.saveProgress(CrystalLogic.highScoreSummary(run));
  }

  async function handleFall() {
    if (!run || run.finished || run.failed) return;
    AudioFX.fall();
    Scene3D.shake(0.2);
    const dead = CrystalLogic.loseLife(run);
    UI.updateHud(run);
    if (dead) {
      mode = "gameover";
      run.failed = true;
      Input.setEnabled(false);
      AudioFX.lose();
      UI.showGameOver(run.score);
      await CrystalSave.saveProgress(CrystalLogic.highScoreSummary(run));
      return;
    }
    const data = World.getLevel();
    Player.spawn(data.spawn);
    Scene3D.snapCamera(Player.getPos(), Player.getYaw());
    UI.toast("Respawn · " + run.lives + " left", 1200);
  }

  function handlePlayerEvents(frame) {
    const p = Player.getPos();
    if (Player.consumeJumped()) {
      if (typeof FX !== "undefined") FX.jumpPuff(p.x, p.y, p.z);
    }
    if (Player.consumeLanded()) {
      if (typeof FX !== "undefined") FX.landDust(p.x, p.y, p.z);
      Scene3D.shake(0.06);
    }
    if (Player.consumeDashed()) {
      Scene3D.punchFov(9);
      Scene3D.shake(0.08);
    }
  }

  function tick() {
    raf = requestAnimationFrame(tick);
    const dt = Scene3D.getDelta();

    if (mode === "playing" && run) {
      run.elapsed += dt;
      const frame = Player.update(dt, World.getPlatforms());
      handlePlayerEvents(frame);
      const camYaw = Player.getCamYaw ? Player.getCamYaw() : Player.getYaw();
      Scene3D.followPlayer(Player.getPos(), camYaw, dt, {
        speedN: frame.speedN || 0,
        dashing: frame.dashed,
      });
      World.animate(dt);
      if (typeof FX !== "undefined") FX.update(dt);
      if (typeof Skyships !== "undefined") Skyships.update(dt);
      if (typeof Atmos !== "undefined") Atmos.update(dt, run.elapsed);
      collectGemsAndRings();

      if (Player.getPos().y < CrystalLogic.FALL_Y) {
        handleFall();
      }
      UI.updateHud(run);
    } else if (mode === "title") {
      World.animate(dt);
      if (typeof FX !== "undefined") FX.update(dt);
      if (typeof Skyships !== "undefined") Skyships.update(dt);
      if (typeof Atmos !== "undefined") Atmos.update(dt, performance.now() * 0.001);
    } else {
      World.animate(dt);
      if (typeof FX !== "undefined") FX.update(dt);
      if (typeof Skyships !== "undefined") Skyships.update(dt);
      if (typeof Atmos !== "undefined") Atmos.update(dt, run ? run.elapsed : 0);
      const camYaw = Player.getCamYaw ? Player.getCamYaw() : Player.getYaw();
      Scene3D.followPlayer(Player.getPos(), camYaw, dt, {});
    }

    Scene3D.render();
  }

  function startLoop() {
    cancelAnimationFrame(raf);
    tick();
  }

  function getMode() {
    return mode;
  }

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
