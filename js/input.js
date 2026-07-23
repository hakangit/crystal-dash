"use strict";
/**
 * Keyboard + mouse (+ light touch) input.
 *
 * Movement is camera-relative when possible:
 *  - WASD / arrows: strafe + forward
 *  - Mouse move (pointer locked): steer yaw / look
 *  - Hold LMB or point near edge: steer toward cursor
 *  - Space / LMB click: jump
 *  - Shift / RMB / F: dash
 *  - Click canvas once to capture mouse (pointer lock)
 */
const Input = (() => {
  const keys = Object.create(null);
  let jumpPressed = false;
  let dashPressed = false;
  let enabled = true;

  // mouse
  let pointerLocked = false;
  let mouseDX = 0;
  let mouseDY = 0;
  let mouseNX = 0; // -1..1 screen
  let mouseNY = 0;
  let mouseDownL = false;
  let mouseDownR = false;
  let canvas = null;

  // steer assist: when not pointer-locked, pull toward mouse X
  let mouseSteer = 0;

  function codeOf(e) {
    return e.code || e.key;
  }

  function onDown(e) {
    if (!enabled) return;
    // ignore typing in buttons
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON") return;

    const c = codeOf(e);
    keys[c] = true;
    if (c === "Space" || c === " ") {
      jumpPressed = true;
      e.preventDefault();
    }
    // ArrowUp is move forward now, not jump (less accidental)
    if (c === "ShiftLeft" || c === "ShiftRight" || c === "KeyF" || c === "KeyE") {
      dashPressed = true;
      e.preventDefault();
    }
  }

  function onUp(e) {
    keys[codeOf(e)] = false;
  }

  function onMouseMove(e) {
    if (!enabled) return;
    if (pointerLocked) {
      mouseDX += e.movementX || 0;
      mouseDY += e.movementY || 0;
    }
    if (canvas) {
      const r = canvas.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        mouseNX = ((e.clientX - r.left) / r.width) * 2 - 1;
        mouseNY = -(((e.clientY - r.top) / r.height) * 2 - 1);
        // soft edge-steer when unlocked
        if (!pointerLocked) {
          mouseSteer = Math.max(-1, Math.min(1, mouseNX));
        }
      }
    }
  }

  function onMouseDown(e) {
    if (!enabled) return;
    if (e.button === 0) {
      mouseDownL = true;
      jumpPressed = true;
      // request pointer lock on gameplay click
      if (canvas && !pointerLocked && document.pointerLockElement !== canvas) {
        try {
          canvas.requestPointerLock();
        } catch (_) { /* ignore */ }
      }
    }
    if (e.button === 2) {
      mouseDownR = true;
      dashPressed = true;
      e.preventDefault();
    }
  }

  function onMouseUp(e) {
    if (e.button === 0) mouseDownL = false;
    if (e.button === 2) mouseDownR = false;
  }

  function onContext(e) {
    e.preventDefault();
  }

  function onLockChange() {
    pointerLocked = document.pointerLockElement === canvas;
    if (!pointerLocked) {
      mouseDX = 0;
      mouseDY = 0;
    }
  }

  function onBlur() {
    reset();
  }

  function bind(canvasEl) {
    canvas = canvasEl || document.getElementById("game");
    window.addEventListener("keydown", onDown, { passive: false });
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("pointerlockchange", onLockChange);
    if (canvas) {
      canvas.addEventListener("mousemove", onMouseMove);
      canvas.addEventListener("mousedown", onMouseDown);
      canvas.addEventListener("mouseup", onMouseUp);
      canvas.addEventListener("contextmenu", onContext);
      // touch: tap = jump, two-finger = dash
      canvas.addEventListener(
        "touchstart",
        (e) => {
          if (e.touches.length >= 2) dashPressed = true;
          else jumpPressed = true;
        },
        { passive: true }
      );
    }
  }

  function unbind() {
    window.removeEventListener("keydown", onDown);
    window.removeEventListener("keyup", onUp);
    window.removeEventListener("blur", onBlur);
    document.removeEventListener("pointerlockchange", onLockChange);
    if (canvas) {
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("mousedown", onMouseDown);
      canvas.removeEventListener("mouseup", onMouseUp);
      canvas.removeEventListener("contextmenu", onContext);
    }
  }

  function setEnabled(v) {
    enabled = !!v;
    if (!enabled) reset();
    if (!enabled && document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch (_) { /* ignore */ }
    }
  }

  /**
   * World-ish wish direction before camera transform.
   * x = strafe, z = forward (negative = into level / W).
   */
  function axis() {
    let x = 0;
    let z = 0;
    if (keys["KeyA"] || keys["ArrowLeft"]) x -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) x += 1;
    if (keys["KeyW"] || keys["ArrowUp"]) z -= 1;
    if (keys["KeyS"] || keys["ArrowDown"]) z += 1;

    // hold LMB also "push forward" slightly when unlocked (arcade feel)
    if (mouseDownL && !pointerLocked && z === 0 && x === 0) {
      z -= 0.85;
      x += mouseSteer * 0.9;
    }

    // when moving only on mouse steer with W held, blend
    if (!pointerLocked && (z !== 0 || x !== 0) && Math.abs(mouseSteer) > 0.15) {
      x += mouseSteer * 0.35;
    }

    if (x !== 0 && z !== 0) {
      const inv = 1 / Math.sqrt(2);
      x *= inv;
      z *= inv;
    }
    // clamp
    const m = Math.hypot(x, z);
    if (m > 1) {
      x /= m;
      z /= m;
    }
    return { x, z };
  }

  /**
   * Consume mouse look delta (radians helper applied by player/camera).
   * Returns { yaw, pitch } deltas in "pixels".
   */
  function consumeLook() {
    const out = { dx: mouseDX, dy: mouseDY, locked: pointerLocked, nx: mouseNX, ny: mouseNY };
    mouseDX = 0;
    mouseDY = 0;
    return out;
  }

  function consumeJump() {
    // also allow continuous hold with auto-buffer: edge only
    if (!jumpPressed) return false;
    jumpPressed = false;
    return true;
  }

  function consumeDash() {
    if (!dashPressed) return false;
    dashPressed = false;
    return true;
  }

  function jumpHeld() {
    return !!(keys["Space"] || keys[" "] || mouseDownL);
  }

  function isDown(code) {
    return !!keys[code];
  }

  function isPointerLocked() {
    return pointerLocked;
  }

  function reset() {
    for (const k of Object.keys(keys)) delete keys[k];
    jumpPressed = false;
    dashPressed = false;
    mouseDX = 0;
    mouseDY = 0;
    mouseDownL = false;
    mouseDownR = false;
    mouseSteer = 0;
  }

  return {
    bind,
    unbind,
    setEnabled,
    axis,
    consumeLook,
    consumeJump,
    consumeDash,
    jumpHeld,
    isDown,
    isPointerLocked,
    reset,
  };
})();
