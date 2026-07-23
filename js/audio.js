"use strict";
/**
 * Lightweight Web Audio synth — no external assets.
 * Muted until the player starts (browser autoplay policy).
 */
const AudioFX = (() => {
  let ctx = null;
  let master = null;
  let enabled = false;
  let musicNodes = null;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
    return ctx;
  }

  async function unlock() {
    const c = ensure();
    if (!c) return;
    if (c.state === "suspended") {
      try { await c.resume(); } catch (_) { /* ignore */ }
    }
    enabled = true;
  }

  function tone(freq, dur, type, gain, when) {
    if (!enabled || !ctx) return;
    const t0 = when != null ? when : ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.15, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  function gem() {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime;
    tone(880, 0.12, "triangle", 0.12, t);
    tone(1320, 0.18, "sine", 0.1, t + 0.05);
  }

  function ring() {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime;
    tone(440, 0.1, "sawtooth", 0.06, t);
    tone(660, 0.15, "triangle", 0.08, t + 0.04);
    tone(990, 0.2, "sine", 0.07, t + 0.1);
  }

  function jump() {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "square";
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(520, t + 0.12);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + 0.15);
  }

  function dash() {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(80, t + 0.18);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + 0.22);
  }

  function fall() {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime;
    tone(300, 0.25, "sine", 0.1, t);
    tone(120, 0.35, "triangle", 0.08, t + 0.08);
  }

  function win() {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime;
    [523, 659, 784, 1046].forEach((f, i) => {
      tone(f, 0.28, "triangle", 0.1, t + i * 0.12);
    });
  }

  function lose() {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime;
    tone(400, 0.3, "sawtooth", 0.08, t);
    tone(250, 0.4, "triangle", 0.08, t + 0.15);
    tone(150, 0.5, "sine", 0.1, t + 0.3);
  }

  function startMusic() {
    if (!enabled || !ctx || musicNodes) return;
    // Soft drifting pad — two detuned sines
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.value = 0.035;
    g.connect(master);
    const freqs = [110, 164.81, 220];
    const oscs = freqs.map((f, i) => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f * (1 + i * 0.002);
      o.connect(g);
      o.start(t);
      return o;
    });
    musicNodes = { g, oscs };
  }

  function stopMusic() {
    if (!musicNodes) return;
    try {
      musicNodes.oscs.forEach((o) => o.stop());
    } catch (_) { /* already stopped */ }
    musicNodes = null;
  }

  return {
    unlock,
    gem,
    ring,
    jump,
    dash,
    fall,
    win,
    lose,
    startMusic,
    stopMusic,
  };
})();
