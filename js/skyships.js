"use strict";
/**
 * Background skyships — Trek-inspired silhouettes (original designs).
 * Decorative only; no gameplay collision.
 *
 * Coord system: local forward -Z (nose), aft +Z (engines), up +Y, starboard +X.
 */
const Skyships = (() => {
  let ships = [];
  let trails = [];
  let scene = null;
  let group = null;
  const MAX_TRAIL = 60;
  const SHIP_COUNT = 8;

  // Federation greys/blues — not party neon. Per-level accent shifts.
  const THEMES = [
    {
      hull: 0x8fa4b8,
      accent: 0x5b7f9a,
      glow: 0x3de0ff,
      deflector: 0xe8a045,
      trail: 0x5ec8ff,
    },
    {
      hull: 0x7a9bb0,
      accent: 0x4a8aaa,
      glow: 0x4ae8ff,
      deflector: 0xf0b060,
      trail: 0x70d4ff,
    },
    {
      hull: 0x8a96a8,
      accent: 0x6a7f98,
      glow: 0x5ad0f0,
      deflector: 0xe09850,
      trail: 0x68c0e8,
    },
  ];
  let theme = THEMES[0];

  const BUILDERS = [
    build_aetherwing,
    build_talonwing,
    build_bulkhauler,
    build_rivercutter,
    build_needlepath,
  ];

  // ── shared materials ──────────────────────────────────────────────

  function hullMat(color) {
    return new THREE.MeshStandardMaterial({
      color: color || theme.hull,
      metalness: 0.72,
      roughness: 0.38,
      flatShading: true,
    });
  }

  function accentMat(color) {
    return new THREE.MeshStandardMaterial({
      color: color || theme.accent,
      emissive: color || theme.accent,
      emissiveIntensity: 0.16,
      metalness: 0.58,
      roughness: 0.4,
      flatShading: true,
    });
  }

  function nacelleMat(color) {
    return new THREE.MeshStandardMaterial({
      color: color || theme.accent,
      metalness: 0.62,
      roughness: 0.36,
      flatShading: true,
    });
  }

  function glowMat(color) {
    return new THREE.MeshBasicMaterial({
      color: color || theme.glow,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }

  function bussardMat() {
    return new THREE.MeshStandardMaterial({
      color: 0xff5a4a,
      emissive: theme.glow,
      emissiveIntensity: 0.75,
      metalness: 0.3,
      roughness: 0.42,
      flatShading: true,
    });
  }

  function deflectMat(intensity) {
    return new THREE.MeshStandardMaterial({
      color: theme.deflector,
      emissive: theme.deflector,
      emissiveIntensity: intensity != null ? intensity : 0.9,
      metalness: 0.32,
      roughness: 0.38,
      flatShading: true,
    });
  }

  // ── builders (return primary aft engine mesh for pulse) ───────────

  function build_aetherwing(g, c, c2) {
    const hm = hullMat(c);
    const am = accentMat(c2);
    const nm = nacelleMat(c2);
    const gm = glowMat(theme.glow);
    const bm = bussardMat();
    const dm = deflectMat(0.95);

    // primary_saucer — flat grey-blue disk
    const saucer = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.4, 0.28, 14),
      hm
    );
    saucer.position.set(0, 0.35, -0.2);
    saucer.scale.set(1, 0.55, 1);
    saucer.name = "primary_saucer";
    g.add(saucer);

    // bridge_dome
    const bridge = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), am);
    bridge.position.set(0, 0.72, -0.15);
    bridge.scale.set(1.1, 0.55, 1.1);
    bridge.name = "bridge_dome";
    g.add(bridge);

    // saucer_rim — faint cool accent ring
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.06, 5, 20), am);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.35, -0.2);
    rim.name = "saucer_rim";
    g.add(rim);

    // neck — saucer down into secondary
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.55, 0.9), hm);
    neck.position.set(0, -0.15, 0.55);
    neck.scale.set(0.85, 1, 1);
    neck.name = "neck";
    g.add(neck);

    // secondary_hull — cigar under/aft
    const secondary = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.48, 2.4, 10),
      hm
    );
    secondary.rotation.x = Math.PI / 2;
    secondary.position.set(0, -0.55, 1.35);
    secondary.name = "secondary_hull";
    g.add(secondary);

    // small aft impulse block
    const impulse = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.25), am);
    impulse.position.set(0, -0.55, 2.6);
    impulse.name = "impulse_block";
    g.add(impulse);

    // deflector_dish — warm amber at secondary front
    const deflector = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 6), dm);
    deflector.position.set(0, -0.55, 0.15);
    deflector.name = "deflector_dish";
    g.add(deflector);

    let mainEngine = null;
    for (let side = -1; side <= 1; side += 2) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.35), hm);
      pylon.position.set(side * 0.9, 0.15, 1.05);
      pylon.rotation.z = side * -0.55;
      pylon.name = side < 0 ? "pylon_port" : "pylon_starboard";
      g.add(pylon);

      const nacelle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 2.0, 8),
        nm
      );
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(side * 1.85, 0.55, 0.9);
      nacelle.name = side < 0 ? "nacelle_port" : "nacelle_starboard";
      g.add(nacelle);

      const bussard = new THREE.Mesh(new THREE.SphereGeometry(0.32, 7, 6), bm);
      bussard.position.set(side * 1.85, 0.55, -0.15);
      bussard.name = side < 0 ? "bussard_port" : "bussard_starboard";
      g.add(bussard);

      const eng = new THREE.Mesh(new THREE.SphereGeometry(0.4, 7, 6), gm);
      eng.position.set(side * 1.85, 0.55, 1.95);
      eng.scale.setScalar(0.9);
      eng.name = side < 0 ? "engine_glow_port" : "engine_glow_starboard";
      g.add(eng);
      if (side > 0) mainEngine = eng;
    }

    return mainEngine;
  }

  function build_talonwing(g, c, c2) {
    // Bird-of-prey style — nose -Z, engines +Z (design blueprint)
    const hm = new THREE.MeshStandardMaterial({
      color: c || 0x7a8a98,
      metalness: 0.68,
      roughness: 0.38,
      flatShading: true,
    });
    const am = new THREE.MeshStandardMaterial({
      color: c2 || 0x4a5a68,
      metalness: 0.7,
      roughness: 0.34,
      flatShading: true,
    });
    const gm = glowMat(theme.glow);

    // head_beak — cone tip -Z (nose)
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.4, 6), hm);
    head.name = "head_beak";
    head.rotation.x = -Math.PI / 2;
    head.position.set(0, 0.15, -1.9);
    g.add(head);

    // head_dome
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.4, 6, 5), hm);
    dome.name = "head_dome";
    dome.position.set(0, 0.45, -1.5);
    dome.scale.set(1.1, 0.7, 0.9);
    g.add(dome);

    // neck
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 1.1), hm);
    neck.name = "neck";
    neck.position.set(0, 0.05, -0.9);
    g.add(neck);

    // body_core — flattened octahedron
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(1.0, 0), hm);
    body.name = "body_core";
    body.position.set(0, 0, 0.2);
    body.scale.set(1.2, 0.55, 1.4);
    g.add(body);

    // wings, tips, under-wing cannons
    for (let side = -1; side <= 1; side += 2) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 1.1), am);
      wing.name = side < 0 ? "wing_port" : "wing_starboard";
      wing.position.set(side * 1.6, -0.05, 0.35);
      wing.rotation.z = side * 0.25;
      wing.rotation.y = side * -0.15;
      g.add(wing);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.9, 5), am);
      tip.name = side < 0 ? "wingtip_port" : "wingtip_starboard";
      tip.position.set(side * 3.3, 0.1, 0.1);
      tip.rotation.z = -side * (Math.PI / 2);
      g.add(tip);

      const cannon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.7, 5),
        hm
      );
      cannon.name = side < 0 ? "disruptor_port" : "disruptor_starboard";
      cannon.position.set(side * 2.2, -0.15, -0.5);
      cannon.rotation.x = Math.PI / 2;
      g.add(cannon);
    }

    // ventral_keel
    const keel = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.45, 1.6), am);
    keel.name = "ventral_keel";
    keel.position.set(0, -0.45, 0.3);
    g.add(keel);

    // tail_block
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.6), hm);
    tail.name = "tail_block";
    tail.position.set(0, 0, 1.35);
    g.add(tail);

    // engine_glow_main
    const eng = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 6), gm);
    eng.name = "engine_glow_main";
    eng.position.set(0, -0.1, 1.55);
    g.add(eng);

    return eng;
  }

  function build_bulkhauler(g, c, c2) {
    // Modular freighter — nose -Z, engines +Z
    const hm = new THREE.MeshStandardMaterial({
      color: c || 0x7d8b99,
      metalness: 0.85,
      roughness: 0.35,
      flatShading: true,
    });
    const am = new THREE.MeshStandardMaterial({
      color: c2 || 0x4a6d82,
      metalness: 0.8,
      roughness: 0.4,
      flatShading: true,
    });
    const cargoM = new THREE.MeshStandardMaterial({
      color: 0x6a7682,
      metalness: 0.75,
      roughness: 0.45,
      flatShading: true,
    });
    const dm = deflectMat(0.55);
    const gm = glowMat(theme.glow);

    // Bridge high-forward (-Z nose)
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 0.9), am);
    bridge.position.set(0, 0.85, -1.6);
    bridge.name = "bridge_block";
    g.add(bridge);

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.5, 6),
      hm
    );
    mast.position.set(0, 1.35, -1.5);
    mast.name = "sensor_mast";
    g.add(mast);

    // Primary hull
    const primary = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 2.2), hm);
    primary.position.set(0, 0.2, -0.6);
    primary.name = "primary_hull";
    g.add(primary);

    // Warm amber deflector plate on nose
    const deflector = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.12), dm);
    deflector.position.set(0, 0.15, -1.75);
    deflector.name = "deflector_plate";
    g.add(deflector);

    // Docking collar around forward face
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 6, 12), am);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.2, -1.85);
    collar.name = "docking_collar";
    g.add(collar);

    // Modular cargo train (aft = +Z)
    const cargoMid = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.3, 1.4), cargoM);
    cargoMid.position.set(0, -0.05, 0.7);
    cargoMid.name = "cargo_mid";
    g.add(cargoMid);

    const cargoAft = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.3, 1.4), cargoM);
    cargoAft.position.set(0, -0.05, 2.0);
    cargoAft.name = "cargo_aft";
    g.add(cargoAft);

    // Clamp rings between segments
    const ringZs = [0.0, 1.35];
    for (let i = 0; i < ringZs.length; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.05, 0.07, 5, 14),
        am
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0, ringZs[i]);
      ring.name = "cargo_clamp_rings";
      g.add(ring);
    }

    // Side nacelles, struts, cyan engine glows (engines +Z)
    let mainEngine = null;
    for (let s = -1; s <= 1; s += 2) {
      const nacelle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 1.6, 8),
        hm
      );
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(s * 1.55, -0.35, 0.9);
      nacelle.name = s < 0 ? "nacelle_port" : "nacelle_starboard";
      g.add(nacelle);

      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.2), am);
      strut.position.set(s * 1.0, -0.2, 0.9);
      strut.name = s < 0 ? "strut_port" : "strut_starboard";
      g.add(strut);

      const eng = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), gm);
      eng.position.set(s * 1.55, -0.35, 1.75);
      eng.name = s < 0 ? "engine_glow_port" : "engine_glow_starboard";
      g.add(eng);
      if (s < 0) mainEngine = eng;
    }

    return mainEngine;
  }

  function build_rivercutter(g, c, c2) {
    // Compact runabout — scale group ~0.7 later
    const hm = hullMat(c);
    const am = accentMat(c2);
    const glassM = new THREE.MeshStandardMaterial({
      color: c2 || theme.accent,
      emissive: c2 || theme.accent,
      emissiveIntensity: 0.22,
      metalness: 0.15,
      roughness: 0.12,
      transparent: true,
      opacity: 0.72,
      flatShading: true,
    });
    const dm = deflectMat(0.9);
    const gm = glowMat(theme.glow);
    const bm = new THREE.MeshBasicMaterial({
      color: 0xff6a3d,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 2.0), hm);
    hull.name = "hull_main";
    g.add(hull);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), hm);
    nose.position.set(0, 0.05, -1.15);
    nose.scale.set(1.1, 0.75, 0.9);
    nose.name = "nose_cap";
    g.add(nose);

    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 6), glassM);
    canopy.position.set(0, 0.4, -0.55);
    canopy.scale.set(0.9, 0.55, 1.0);
    canopy.name = "cockpit_canopy";
    g.add(canopy);

    const deflector = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), dm);
    deflector.position.set(0, -0.05, -1.35);
    deflector.name = "deflector_spot";
    g.add(deflector);

    for (let side = -1; side <= 1; side += 2) {
      const stub = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 0.45), hm);
      stub.position.set(side * 0.85, -0.05, 0.15);
      stub.name = side < 0 ? "wing_stub_port" : "wing_stub_starboard";
      g.add(stub);

      const nacelle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 1.1, 8),
        am
      );
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(side * 1.25, 0.05, 0.2);
      nacelle.name = side < 0 ? "nacelle_port" : "nacelle_starboard";
      g.add(nacelle);

      const bussard = new THREE.Mesh(new THREE.SphereGeometry(0.17, 6, 6), bm);
      bussard.position.set(side * 1.25, 0.05, -0.4);
      bussard.name = side < 0 ? "bussard_port" : "bussard_starboard";
      g.add(bussard);

      const nacGlow = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), gm);
      nacGlow.position.set(side * 1.25, 0.05, 0.8);
      nacGlow.name = side < 0 ? "engine_glow_port" : "engine_glow_starboard";
      g.add(nacGlow);
    }

    const impulse = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.25), hm);
    impulse.position.set(0, 0.05, 1.05);
    impulse.name = "impulse_block";
    g.add(impulse);

    const engine = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), gm);
    engine.position.set(0, 0, 1.25);
    engine.name = "engine_glow_center";
    g.add(engine);

    return engine;
  }

  function build_needlepath(g, c, c2) {
    // Long-range scout — slender primary, sensor dish
    const hm = hullMat(c);
    const am = accentMat(c2);
    const gm = glowMat(theme.glow);
    const bm = new THREE.MeshStandardMaterial({
      color: theme.glow,
      emissive: theme.glow,
      emissiveIntensity: 0.75,
      metalness: 0.2,
      roughness: 0.35,
      flatShading: true,
    });
    const dm = deflectMat(0.55);

    // primary_needle — long cylinder along Z
    const primary = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 3.6, 8),
      hm
    );
    primary.rotation.x = Math.PI / 2;
    primary.position.set(0, 0, 0.1);
    primary.name = "primary_needle";
    g.add(primary);

    // nose taper — tip toward -Z
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 8), hm);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, 0, -1.85);
    nose.name = "nose_cone";
    g.add(nose);

    // bridge_blister
    const blister = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), am);
    blister.position.set(0, 0.28, -0.4);
    blister.scale.set(1.2, 0.6, 1);
    blister.name = "bridge_blister";
    g.add(blister);

    // sensor_boom
    const boom = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.8, 5),
      am
    );
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0, -0.25, -1.5);
    boom.name = "sensor_boom";
    g.add(boom);

    // sensor_dish ring
    const dish = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 5, 12), am);
    dish.rotation.x = Math.PI / 2;
    dish.position.set(0, -0.25, -1.95);
    dish.name = "sensor_dish";
    g.add(dish);

    // warm deflector / sensor face
    const dishFace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.05, 10),
      dm
    );
    dishFace.rotation.x = Math.PI / 2;
    dishFace.position.set(0, -0.25, -2.0);
    dishFace.name = "sensor_face";
    g.add(dishFace);

    // dorsal_spine
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.25, 2.2), am);
    spine.position.set(0, 0.35, 0.2);
    spine.name = "dorsal_spine";
    g.add(spine);

    // aft_bulb
    const aft = new THREE.Mesh(new THREE.SphereGeometry(0.45, 6, 6), hm);
    aft.position.set(0, 0, 1.7);
    aft.scale.set(0.9, 0.7, 1.1);
    aft.name = "aft_bulb";
    g.add(aft);

    // twin slim nacelles on fine pylons
    for (let side = -1; side <= 1; side += 2) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.2), am);
      pylon.position.set(side * 0.55, 0.15, 0.9);
      pylon.rotation.z = side * 0.2;
      pylon.name = side < 0 ? "pylon_port" : "pylon_starboard";
      g.add(pylon);

      const nacelle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 1.8, 6),
        hm
      );
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(side * 1.35, 0.35, 0.7);
      nacelle.name = side < 0 ? "nacelle_port" : "nacelle_starboard";
      g.add(nacelle);

      const bussard = new THREE.Mesh(new THREE.SphereGeometry(0.15, 5, 5), bm);
      bussard.position.set(side * 1.35, 0.35, -0.25);
      bussard.name = side < 0 ? "bussard_port" : "bussard_starboard";
      g.add(bussard);

      const engNac = new THREE.Mesh(new THREE.SphereGeometry(0.11, 5, 5), gm);
      engNac.position.set(side * 1.35, 0.35, 1.6);
      engNac.name = side < 0 ? "engine_glow_port" : "engine_glow_starboard";
      g.add(engNac);
    }

    // engine_glow_core — main pulse target
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), gm);
    core.position.set(0, 0, 2.05);
    core.name = "engine_glow_core";
    g.add(core);
    return core;
  }

  // ── spawn / flight paths ──────────────────────────────────────────

  function buildShip(i) {
    const c = theme.hull;
    const c2 = theme.accent;
    const g = new THREE.Group();
    const kind = i % BUILDERS.length;
    const eng = BUILDERS[kind](g, c, c2);

    // Engine point light — cyan nacelle glow
    const pl = new THREE.PointLight(theme.glow, 2.0, 20);
    pl.position.set(0, 0, 2.2);
    g.add(pl);

    // Distant flybys only — stay clear of platforms near origin
    const flyby = i < 5;
    const direction = i % 2 ? 1 : -1;
    // Rivercutter is smaller; Aetherwing largest; slight variety
    let scale;
    if (kind === 3) {
      scale = 0.68 + (i % 2) * 0.08; // rivercutter
    } else if (kind === 1) {
      scale = 0.85 + (i % 3) * 0.06; // talonwing (wide)
    } else if (kind === 4) {
      scale = 0.9 + (i % 2) * 0.08; // needlepath
    } else {
      scale = flyby ? 0.95 + (i % 3) * 0.08 : 0.7 + (i % 3) * 0.1;
    }
    g.scale.setScalar(scale);

    return {
      group: g,
      engine: eng,
      light: pl,
      color: theme.glow,
      kind,
      flyby,
      direction,
      // Large radii / far Z so they never clip gameplay islands
      radius: 48 + i * 8,
      height: flyby ? 14 + i * 3.5 : 28 + (i % 4) * 7,
      speed: (0.06 + Math.random() * 0.08) * (i % 2 ? 1 : -1),
      phase: Math.random() * Math.PI * 2,
      wobble: Math.random() * Math.PI * 2,
      zOff: flyby ? -48 - i * 10 : -78 - (i % 3) * 14,
      flyX: direction * (70 + Math.random() * 30),
      flySpeed: direction * (7 + i * 1.4),
      resetAt: direction > 0 ? 95 : -95,
    };
  }

  function init() {
    clear();
    scene = Scene3D.getScene();
    if (!scene) return;
    group = new THREE.Group();
    group.name = "skyships";
    scene.add(group);
    ships = [];
    trails = [];
    for (let i = 0; i < SHIP_COUNT; i++) {
      const s = buildShip(i);
      group.add(s.group);
      ships.push(s);

      const tGeo = new THREE.BufferGeometry();
      tGeo.setAttribute(
        "position",
        new THREE.BufferAttribute(new Float32Array(MAX_TRAIL * 3), 3)
      );
      const tMat = new THREE.PointsMaterial({
        color: theme.trail,
        size: s.flyby ? 0.95 : 0.55,
        transparent: true,
        opacity: s.flyby ? 0.55 : 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const pts = new THREE.Points(tGeo, tMat);
      pts.frustumCulled = false;
      group.add(pts);
      trails.push({ mesh: pts, data: [], timer: 0 });
    }
  }

  function update(dt) {
    if (!group) return;
    for (let i = 0; i < ships.length; i++) {
      const s = ships[i];
      s.wobble += dt;
      const prev = s.group.position.clone();
      if (s.flyby) {
        s.flyX += s.flySpeed * dt;
        if (
          (s.direction > 0 && s.flyX > s.resetAt) ||
          (s.direction < 0 && s.flyX < s.resetAt)
        ) {
          s.flyX = -s.resetAt;
          s.zOff = -40 - Math.random() * 50;
          s.height = 12 + Math.random() * 22;
          trails[i].data.length = 0;
        }
        const swoop = Math.sin(s.wobble * 0.7 + i) * 5;
        s.group.position.set(
          s.flyX,
          s.height + Math.sin(s.wobble * 1.4 + i) * 2.2,
          s.zOff + swoop
        );
      } else {
        s.phase += s.speed * dt * 10;
        s.group.position.set(
          Math.cos(s.phase) * s.radius,
          s.height + Math.sin(s.wobble) * 3.0,
          s.zOff + Math.sin(s.phase) * s.radius * 0.5
        );
      }
      const dir = s.group.position.clone().sub(prev);
      if (dir.lengthSq() > 0.000001) {
        s.group.lookAt(s.group.position.clone().add(dir));
      }
      // Gentle bank only — no disco spin
      s.group.rotation.z += Math.sin(s.wobble * 0.5) * 0.012;

      if (s.engine) {
        s.engine.scale.setScalar(1 + Math.sin(s.wobble * 8) * 0.22);
      }
      if (s.light) {
        s.light.intensity = 2.0 + Math.sin(s.wobble * 8) * 0.7;
      }

      // Subtle cyan/blue warp trail
      const tr = trails[i];
      tr.timer += dt;
      if (tr.timer > 0.06) {
        tr.timer = 0;
        tr.data.unshift(s.group.position.clone());
        if (tr.data.length > MAX_TRAIL) tr.data.pop();
        const attr = tr.mesh.geometry.getAttribute("position");
        for (let j = 0; j < MAX_TRAIL; j++) {
          const p = tr.data[Math.min(j, tr.data.length - 1)] || s.group.position;
          attr.setXYZ(j, p.x, p.y, p.z);
        }
        attr.needsUpdate = true;
        tr.mesh.geometry.setDrawRange(0, Math.max(1, tr.data.length));
      }
    }
  }

  function clear() {
    if (!group) return;
    group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material.dispose();
      }
    });
    if (scene) scene.remove(group);
    group = null;
    ships = [];
    trails = [];
  }

  function themeIndex(level) {
    if (typeof level === "number") return level;
    if (level && typeof level.id === "number") return level.id;
    if (level && typeof level.levelIndex === "number") return level.levelIndex + 1;
    return 1;
  }

  function setTheme(level) {
    const idx = themeIndex(level);
    theme = THEMES[Math.min(Math.max(idx - 1, 0), THEMES.length - 1)];
    if (group) {
      clear();
      init();
    }
  }

  return { init, update, clear, setTheme };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = Skyships;
}
