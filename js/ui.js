"use strict";
/** DOM HUD / screens for Crystal Dash. */
const UI = (() => {
  const $ = (id) => document.getElementById(id);

  function show(el) {
    if (el) el.classList.remove("hidden");
  }
  function hide(el) {
    if (el) el.classList.add("hidden");
  }

  function showTitle() {
    show($("titleScreen"));
    hide($("hud"));
    hide($("completeScreen"));
    hide($("gameOverScreen"));
    hide($("toast"));
  }

  function showPlaying() {
    hide($("titleScreen"));
    hide($("completeScreen"));
    hide($("gameOverScreen"));
    show($("hud"));
  }

  function showComplete(title, detail, score, isLast) {
    $("completeTitle").textContent = title;
    $("completeDetail").textContent = detail;
    $("completeScore").textContent = String(score);
    $("nextBtn").textContent = isLast ? "Play Again ★" : "Next Level →";
    show($("completeScreen"));
  }

  function showGameOver(score) {
    $("gameOverScore").textContent = String(score);
    show($("gameOverScreen"));
  }

  function updateHud(state) {
    if (!state) return;
    $("gemCount").textContent = String(state.gemsCollected);
    $("gemTotal").textContent = String(state.gemsTotal);
    $("scoreVal").textContent = String(state.score);
    $("livesVal").textContent = String(state.lives);
    $("timer").textContent = CrystalLogic.formatTime(state.elapsed);
    $("levelLabel").textContent =
      "Level " + (state.levelIndex + 1) + " · " + (state.levelName || "");
  }

  let toastTimer = null;
  function toast(msg, ms) {
    const el = $("toast");
    el.textContent = msg;
    show(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => hide(el), ms || 1600);
  }

  function bind(handlers) {
    $("playBtn").addEventListener("click", () => handlers.onPlay && handlers.onPlay());
    $("nextBtn").addEventListener("click", () => handlers.onNext && handlers.onNext());
    $("menuBtn").addEventListener("click", () => handlers.onMenu && handlers.onMenu());
    $("menuBtn2").addEventListener("click", () => handlers.onMenu && handlers.onMenu());
    $("retryBtn").addEventListener("click", () => handlers.onRetry && handlers.onRetry());
  }

  return {
    showTitle,
    showPlaying,
    showComplete,
    showGameOver,
    updateHud,
    toast,
    bind,
  };
})();
