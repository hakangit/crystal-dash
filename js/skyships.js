"use strict";
/**
 * Background disco-futurism skyships — graphics by Kimi (k3 / coding API).
 * Decorative only; no gameplay collision.
 */
const Skyships = (() => {
  let ships = [];
  let trails = [];
  let scene = null;
  let group = null;
  const MAX_TRAIL = 60;

  const PALETTES = [
    [0xff2d95, 0x00e5ff, 0xffe93d, 0x9d4dff, 0xff6b35, 0x39ff88, 0x00b3ff, 0xffd166],
    [0x00f0ff, 0xff00c8, 0x7dff00, 0xff9500, 0x4d79ff, 0xff3860, 0x00ffb3, 0xc86bff],
    [0xff0040, 0x40ffdc, 0xfaff00, 0xb300ff, 0xff7300, 0x00ff5e, 0x008cff, 0xffc2e0],
  ];
  let palette = PALETTES[0];

  function neonMat(color) {
    return new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.9,
      metalness: 0.7,
      roughness: 0.25,
      flatShading: true,
    });
  }

  function buildShip(i) {
    const c = palette[i % palette.length];
    const c2 = palette[(i + 3) % palette.length];
    const g = new THREE.Group();

    const hull = new THREE.Mesh(new THREE.ConeGeometry(1.2, 5, 5), neonMat(c));
    hull.rotation.x = Math.PI / 2;
    g.add(hull);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.8, 0.25, 4, 8),
      neonMat(c2)
    );
    ring.rotation.x = Math.PI / 2;
    g.add(ring);

    const finGeo = new THREE.ConeGeometry(0.5, 2, 3);
    for (let f = 0; f < 3; f++) {
      const fin = new THREE.Mesh(finGeo, neonMat(c2));
      const a = (f * Math.PI * 2) / 3;
      fin.position.set(Math.cos(a) * 1.6, Math.sin(a) * 1.6, 1.8);
      fin.rotation.z = a - Math.PI / 2;
      g.add(fin);
    }

    const eng = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    eng.position.z = 2.6;
    g.add(eng);
    const pl = new THREE.PointLight(c, 3, 30);
    pl.position.z = 3;
    g.add(pl);

    // pull ships closer so they read in frame (Kimi radii were huge)
    return {
      group: g,
      engine: eng,
      light: pl,
      color: c,
      radius: 42 + i * 8,
      height: 16 + (i % 4) * 6,
      speed: (0.08 + Math.random() * 0.1) * (i % 2 ? 1 : -1),
      phase: Math.random() * Math.PI * 2,
      wobble: Math.random() * Math.PI * 2,
      zOff: -50 - (i % 3) * 10,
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
    for (let i = 0; i < 8; i++) {
      const s = buildShip(i);
      group.add(s.group);
      ships.push(s);

      const tGeo = new THREE.BufferGeometry();
      tGeo.setAttribute(
        "position",
        new THREE.BufferAttribute(new Float32Array(MAX_TRAIL * 3), 3)
      );
      const tMat = new THREE.PointsMaterial({
        color: s.color,
        size: 0.9,
        transparent: true,
        opacity: 0.7,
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
      s.phase += s.speed * dt * 10;
      s.wobble += dt;
      const x = Math.cos(s.phase) * s.radius;
      const z = s.zOff + Math.sin(s.phase) * s.radius * 0.55;
      const y = s.height + Math.sin(s.wobble) * 3.5;
      const prev = s.group.position.clone();
      s.group.position.set(x, y, z);
      const dir = s.group.position.clone().sub(prev);
      if (dir.lengthSq() > 0.000001) {
        s.group.lookAt(s.group.position.clone().add(dir));
      }
      s.group.rotation.z += Math.sin(s.wobble * 0.7) * 0.02;
      s.engine.scale.setScalar(1 + Math.sin(s.wobble * 8) * 0.25);
      s.light.intensity = 2.5 + Math.sin(s.wobble * 8) * 1;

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
    palette = PALETTES[Math.min(Math.max(idx - 1, 0), PALETTES.length - 1)];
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
