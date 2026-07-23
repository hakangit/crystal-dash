"use strict";
/**
 * Boot Crystal Dash 3D.
 */
(function main() {
  const canvas = document.getElementById("game");
  if (typeof THREE === "undefined") {
    document.body.innerHTML =
      '<div style="color:#e8e4ff;font-family:sans-serif;padding:2rem;text-align:center">' +
      "<h1>Crystal Dash 3D</h1><p>Could not load Three.js. Check your internet connection and refresh.</p></div>";
    return;
  }

  Scene3D.init(canvas);
  Input.bind(canvas);
  Input.setEnabled(false);

  if (typeof Atmos !== "undefined") Atmos.init();
  if (typeof Skyships !== "undefined") Skyships.init();

  UI.bind({
    onPlay: () => Game.startFromTitle(),
    onNext: () => Game.nextLevel(),
    onRetry: () => Game.retry(),
    onMenu: () => Game.toMenu(),
  });

  CrystalSave.init().then(() => {
    UI.showTitle();
  });

  // Soft ambient preview: starfield + ships while on title
  Game.startLoop();
})();
