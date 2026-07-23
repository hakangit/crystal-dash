"use strict";
/** Keyboard + touch input for Crystal Dash. */
const Input = (() => {
  const keys = Object.create(null);
  let jumpPressed = false;
  let dashPressed = false;

  function codeOf(e) {
    return e.code || e.key;
  }

  function onDown(e) {
    const c = codeOf(e);
    keys[c] = true;
    if (c === "Space" || c === " " || c === "ArrowUp") {
      jumpPressed = true;
      e.preventDefault();
    }
    if (c === "ShiftLeft" || c === "ShiftRight") {
      dashPressed = true;
    }
  }

  function onUp(e) {
    keys[codeOf(e)] = false;
  }

  function bind() {
    window.addEventListener("keydown", onDown, { passive: false });
    window.addEventListener("keyup", onUp);
  }

  function unbind() {
    window.removeEventListener("keydown", onDown);
    window.removeEventListener("keyup", onUp);
  }

  function axis() {
    let x = 0;
    let z = 0;
    if (keys["KeyA"] || keys["ArrowLeft"] || keys["a"] || keys["A"]) x -= 1;
    if (keys["KeyD"] || keys["ArrowRight"] || keys["d"] || keys["D"]) x += 1;
    if (keys["KeyW"] || keys["ArrowUp"] || keys["w"] || keys["W"]) z -= 1;
    if (keys["KeyS"] || keys["ArrowDown"] || keys["s"] || keys["S"]) z += 1;
    // normalize diagonal
    if (x !== 0 && z !== 0) {
      const inv = 1 / Math.sqrt(2);
      x *= inv;
      z *= inv;
    }
    return { x, z };
  }

  function consumeJump() {
    if (!jumpPressed) return false;
    jumpPressed = false;
    return true;
  }

  function consumeDash() {
    if (!dashPressed) return false;
    dashPressed = false;
    return true;
  }

  function isDown(code) {
    return !!keys[code];
  }

  function reset() {
    for (const k of Object.keys(keys)) delete keys[k];
    jumpPressed = false;
    dashPressed = false;
  }

  return { bind, unbind, axis, consumeJump, consumeDash, isDown, reset };
})();
