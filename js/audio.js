"use strict";
/**
 * Web Audio synth — SFX + 70s funky disco-space soundtrack.
 * No external audio files.
 */
const AudioFX = (() => {
  let ctx = null;
  let master = null;
  let musicBus = null;
  let sfxBus = null;
  let enabled = false;
  let music = null; // { nodes, timer, step, nextTime }
  let mutedMusic = false;

  // funk in Em-ish disco: bass + stab chords + hats
  // tempo ~108 BPM (classic funky pocket)
  const BPM = 108;
  const SPB = 60 / BPM; // seconds per beat
  const STEP = SPB / 4; // 16th notes

  // bass pattern (degree in E minor pent-ish + chromatic funk)
  // E2=82.41, G2=98, A2=110, B2=123.47, D3=146.83, E3=164.81
  const BASS_PAT = [
    82.41, 0, 82.41, 0, 110, 0, 98, 0,
    82.41, 0, 123.47, 0, 146.83, 110, 98, 0,
    82.41, 0, 82.41, 82.41, 110, 0, 98, 0,
    73.42, 0, 82.41, 0, 98, 110, 123.47, 0,
  ];

  // wah-ish stab roots every half bar
  const STAB_PAT = [
    164.81, 0, 0, 0, 196, 0, 0, 0,
    146.83, 0, 0, 0, 220, 0, 0, 0,
    164.81, 0, 0, 0, 196, 0, 0, 0,
    130.81, 0, 0, 0, 174.61, 0, 0, 0,
  ];

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.42;
    master.connect(ctx.destination);

    musicBus = ctx.createGain();
    musicBus.gain.value = 0.55;
    musicBus.connect(master);

    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(master);
    return ctx;
  }

  async function unlock() {
    const c = ensure();
    if (!c) return;
    if (c.state === "suspended") {
      try {
        await c.resume();
      } catch (_) { /* ignore */ }
    }
    enabled = true;
  }

  function tone(freq, dur, type, gain, when, bus) {
    if (!enabled || !ctx) return;
    const t0 = when != null ? when : ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.15, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(bus || sfxBus || master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  function noiseHit(dur, gain, when, hpFreq) {
    if (!enabled || !ctx) return;
    const t0 = when != null ? when : ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = "highpass";
    filt.frequency.value = hpFreq || 4000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain || 0.08, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(musicBus || master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  function kick(when) {
    if (!enabled || !ctx) return;
    const t0 = when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(140, t0);
    o.frequency.exponentialRampToValueAtTime(45, t0 + 0.12);
    g.gain.setValueAtTime(0.35, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
    o.connect(g);
    g.connect(musicBus);
    o.start(t0);
    o.stop(t0 + 0.25);
  }

  function snare(when) {
    noiseHit(0.12, 0.12, when, 1200);
    tone(200, 0.08, "triangle", 0.05, when, musicBus);
  }

  function hat(when, open) {
    noiseHit(open ? 0.1 : 0.035, open ? 0.05 : 0.035, when, open ? 6000 : 8000);
  }

  function bassNote(freq, when, dur) {
    if (!freq || !enabled || !ctx) return;
    const t0 = when;
    const o = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g = ctx.createGain();
    const filt = ctx.createBiquadFilter();
    o.type = "sawtooth";
    o2.type = "square";
    o.frequency.setValueAtTime(freq, t0);
    o2.frequency.setValueAtTime(freq * 0.5, t0);
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(900, t0);
    filt.frequency.exponentialRampToValueAtTime(220, t0 + dur);
    filt.Q.value = 6;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(filt);
    o2.connect(filt);
    filt.connect(g);
    g.connect(musicBus);
    o.start(t0);
    o2.start(t0);
    o.stop(t0 + dur + 0.02);
    o2.stop(t0 + dur + 0.02);
  }

  function stab(freq, when) {
    if (!freq || !enabled || !ctx) return;
    // major 9-ish disco stab: root, fifth, ninth
    const ratios = [1, 1.5, 2.25];
    ratios.forEach((r, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const filt = ctx.createBiquadFilter();
      o.type = i === 0 ? "sawtooth" : "square";
      o.frequency.setValueAtTime(freq * r, when);
      filt.type = "bandpass";
      filt.frequency.setValueAtTime(900, when);
      filt.frequency.exponentialRampToValueAtTime(1800, when + 0.08);
      filt.Q.value = 4;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(0.045, when + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.22);
      o.connect(filt);
      filt.connect(g);
      g.connect(musicBus);
      o.start(when);
      o.stop(when + 0.25);
    });
  }

  // clav-ish octave pluck
  function clav(freq, when) {
    if (!freq || !enabled || !ctx) return;
    tone(freq * 2, 0.08, "square", 0.03, when, musicBus);
    tone(freq * 3, 0.06, "triangle", 0.02, when + 0.01, musicBus);
  }

  function scheduleStep(step, when) {
    const i = step % BASS_PAT.length;
    // drums: four-on-the-floor + offbeat hats + snare on 2 and 4
    const beat = i % 16;
    if (beat % 4 === 0) kick(when);
    if (beat === 4 || beat === 12) snare(when);
    if (beat % 2 === 0) hat(when, false);
    if (beat === 6 || beat === 14) hat(when, true);

    const b = BASS_PAT[i];
    if (b) bassNote(b, when, STEP * 1.6);

    const s = STAB_PAT[i];
    if (s) {
      stab(s, when);
      if (i % 8 === 0) clav(s, when + STEP * 0.5);
    }

    // funky ghost notes
    if (i % 16 === 10) clav(246.94, when);
    if (i % 16 === 11) clav(220, when);
  }

  function musicTick() {
    if (!music || !ctx || mutedMusic) return;
    const horizon = ctx.currentTime + 0.2;
    while (music.nextTime < horizon) {
      scheduleStep(music.step, music.nextTime);
      music.step += 1;
      music.nextTime += STEP;
    }
    music.timer = setTimeout(musicTick, 40);
  }

  function startMusic() {
    if (!enabled || !ctx || music) return;
    // subtle space pad under the funk
    const padG = ctx.createGain();
    padG.gain.value = 0.03;
    padG.connect(musicBus);
    const padOscs = [82.41, 123.47, 164.81].map((f, i) => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f * (1 + i * 0.0015);
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.frequency.value = 0.15 + i * 0.05;
      lfoG.gain.value = 4;
      lfo.connect(lfoG);
      lfoG.connect(o.frequency);
      o.connect(padG);
      o.start();
      lfo.start();
      return { o, lfo };
    });

    music = {
      step: 0,
      nextTime: ctx.currentTime + 0.08,
      timer: null,
      padOscs,
      padG,
    };
    musicTick();
  }

  function stopMusic() {
    if (!music) return;
    if (music.timer) clearTimeout(music.timer);
    try {
      music.padOscs.forEach(({ o, lfo }) => {
        o.stop();
        lfo.stop();
      });
    } catch (_) { /* ignore */ }
    music = null;
  }

  function gem() {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime;
    tone(880, 0.1, "triangle", 0.12, t);
    tone(1320, 0.16, "sine", 0.1, t + 0.04);
    tone(1760, 0.12, "sine", 0.06, t + 0.08);
  }

  function ring() {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime;
    tone(440, 0.08, "sawtooth", 0.06, t);
    tone(660, 0.12, "triangle", 0.08, t + 0.04);
    tone(990, 0.18, "sine", 0.07, t + 0.09);
  }

  function jump() {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "square";
    o.frequency.setValueAtTime(240, t);
    o.frequency.exponentialRampToValueAtTime(560, t + 0.1);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g);
    g.connect(sfxBus);
    o.start(t);
    o.stop(t + 0.14);
  }

  function dash() {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(200, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.16);
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g);
    g.connect(sfxBus);
    o.start(t);
    o.stop(t + 0.2);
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
    [523, 659, 784, 987, 1175].forEach((f, i) => {
      tone(f, 0.22, "triangle", 0.09, t + i * 0.1);
    });
  }

  function lose() {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime;
    tone(400, 0.3, "sawtooth", 0.08, t);
    tone(250, 0.4, "triangle", 0.08, t + 0.15);
    tone(150, 0.5, "sine", 0.1, t + 0.3);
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
