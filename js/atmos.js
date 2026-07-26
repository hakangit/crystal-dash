"use strict";
/**
 * Atmosphere dressing — graphics by Kimi (k3 / coding API).
 * Aurora ribbons, crystal moon, satellites, godrays.
 */
const Atmos = (() => {
  let scene = null;
  let group = null;
  let ribbons = [];
  let moon = null;
  let moonGlow = null;
  let satellites = [];
  let cones = [];

  // Cool starfield blues — pairs with Federation skyships
  const THEMES = [
    { aurora: [0x3de0ff, 0x5b7f9a, 0x88aacc], moon: 0xe0eef8, ray: 0x6a9ecc },
    { aurora: [0x4ae8ff, 0x4a8aaa, 0x70b0d0], moon: 0xd8ecf8, ray: 0x5eb0e0 },
    { aurora: [0x5ad0f0, 0x6a7f98, 0x8090b0], moon: 0xe4e8f0, ray: 0x7890b8 },
  ];
  let theme = THEMES[0];

  function makeRibbon(color, idx) {
    const segs = 80;
    const w = 14;
    const geo = new THREE.PlaneGeometry(240, w, segs, 1);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 55 + idx * 14, -100 - idx * 20);
    mesh.rotation.x = -0.25;
    mesh.userData = {
      base: Float32Array.from(geo.getAttribute("position").array),
      idx,
    };
    return mesh;
  }

  function makeMoon() {
    const g = new THREE.Group();
    const geo = new THREE.IcosahedronGeometry(8, 1);
    const mat = new THREE.MeshStandardMaterial({
      color: theme.moon,
      emissive: theme.moon,
      emissiveIntensity: 0.55,
      metalness: 0.9,
      roughness: 0.15,
      flatShading: true,
    });
    g.add(new THREE.Mesh(geo, mat));
    const spikeGeo = new THREE.OctahedronGeometry(1.4, 0);
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Mesh(spikeGeo, mat);
      const v = new THREE.Vector3(
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
        Math.random() * 2 - 1
      )
        .normalize()
        .multiplyScalar(8);
      sp.position.copy(v);
      sp.lookAt(v.clone().multiplyScalar(2));
      sp.scale.set(0.6, 1.6, 0.6);
      g.add(sp);
    }
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        color: theme.moon,
        transparent: true,
        opacity: 0.25,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.scale.setScalar(40);
    g.add(glow);
    g.position.set(-45, 48, -110);
    moonGlow = glow;
    return g;
  }

  function makeSatellite(i) {
    const g = new THREE.Group();
    g.add(
      new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 1.2, 1.8),
        new THREE.MeshStandardMaterial({
          color: 0xccddee,
          metalness: 0.9,
          roughness: 0.3,
          flatShading: true,
        })
      )
    );
    const panelMat = new THREE.MeshBasicMaterial({ color: 0x2266ff });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(5, 0.08, 1.5), panelMat);
    p1.position.x = 3.2;
    g.add(p1);
    const p2 = p1.clone();
    p2.position.x = -3.2;
    g.add(p2);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xff3344 })
    );
    beacon.position.y = 1;
    g.add(beacon);
    g.userData = {
      r: 55 + i * 14,
      h: 28 + i * 10,
      sp: 0.08 + i * 0.03,
      ph: i * 2.1,
      beacon,
    };
    return g;
  }

  function makeCone(x, z) {
    const geo = new THREE.ConeGeometry(12, 80, 12, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: theme.ray,
      transparent: true,
      opacity: 0.07,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const c = new THREE.Mesh(geo, mat);
    c.position.set(x, 40, z);
    c.rotation.x = Math.PI;
    return c;
  }

  function init() {
    clear();
    scene = Scene3D.getScene();
    if (!scene) return;
    group = new THREE.Group();
    group.name = "atmos";
    scene.add(group);
    ribbons = [];
    satellites = [];
    cones = [];

    for (let i = 0; i < 3; i++) {
      const r = makeRibbon(theme.aurora[i % theme.aurora.length], i);
      ribbons.push(r);
      group.add(r);
    }
    moon = makeMoon();
    group.add(moon);
    for (let s = 0; s < 4; s++) {
      const sat = makeSatellite(s);
      satellites.push(sat);
      group.add(sat);
    }
    for (let c = 0; c < 4; c++) {
      const cone = makeCone(-50 + c * 32, -55 - (c % 2) * 25);
      cones.push(cone);
      group.add(cone);
    }
  }

  function update(dt, t) {
    if (!group) return;
    t = t || 0;
    for (let i = 0; i < ribbons.length; i++) {
      const r = ribbons[i];
      const attr = r.geometry.getAttribute("position");
      const base = r.userData.base;
      for (let j = 0; j < attr.count; j++) {
        const bx = base[j * 3];
        attr.setZ(
          j,
          Math.sin(bx * 0.05 + t * 0.8 + i * 2) * 8 +
            Math.sin(bx * 0.02 + t * 0.4 + i) * 10
        );
      }
      attr.needsUpdate = true;
      r.material.opacity = 0.18 + Math.sin(t * 0.6 + i * 1.7) * 0.08;
    }
    if (moon) {
      moon.rotation.y += dt * 0.1;
      moon.position.y = 48 + Math.sin(t * 0.3) * 3;
      if (moonGlow) {
        moonGlow.material.opacity = 0.18 + Math.sin(t * 0.8) * 0.07;
      }
    }
    for (let k = 0; k < satellites.length; k++) {
      const sat = satellites[k];
      const u = sat.userData;
      u.ph += u.sp * dt * 5;
      sat.position.set(
        Math.cos(u.ph) * u.r,
        u.h + Math.sin(t + k) * 2,
        Math.sin(u.ph) * u.r * 0.5 - 70
      );
      sat.rotation.y += dt * 0.4;
      u.beacon.material.color.setHex(
        Math.sin(t * 5 + k * 2) > 0 ? 0xff3344 : 0x441111
      );
    }
    for (let m = 0; m < cones.length; m++) {
      cones[m].rotation.z = Math.sin(t * 0.25 + m) * 0.12;
      cones[m].material.opacity =
        0.04 + (Math.sin(t * 0.5 + m * 1.3) + 1) * 0.025;
    }
  }

  function clear() {
    if (!group) return;
    group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach((mm) => mm.dispose());
        else o.material.dispose();
      }
    });
    if (scene) scene.remove(group);
    group = null;
    ribbons = [];
    satellites = [];
    cones = [];
    moon = null;
    moonGlow = null;
  }

  function themeIndex(level) {
    if (typeof level === "number") return level;
    if (level && typeof level.id === "number") return level.id;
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
  module.exports = Atmos;
}
