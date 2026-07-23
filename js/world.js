"use strict";
/**
 * Builds and animates the 3D level from level data.
 */
const World = (() => {
  let group = null;
  let gemMeshes = [];
  let ringMeshes = [];
  let portalMesh = null;
  let platforms = [];
  let levelData = null;
  let t = 0;

  const PALETTE = {
    normal: { color: 0x3a2a6a, emissive: 0x1a0a40, top: 0x5ef0d8 },
    boost: { color: 0x2a4a5a, emissive: 0x0a3040, top: 0x5ef0d8 },
    goal: { color: 0x5a3a1a, emissive: 0x3a2000, top: 0xffd56b },
    ice: { color: 0x2a4a6a, emissive: 0x103050, top: 0xaaddff },
  };

  function clear() {
    if (group) {
      Scene3D.disposeWorldGroup(group);
      group = null;
    }
    gemMeshes = [];
    ringMeshes = [];
    portalMesh = null;
    platforms = [];
    levelData = null;
  }

  function build(level) {
    clear();
    levelData = level;
    platforms = level.platforms.slice();
    group = new THREE.Group();
    group.name = "world";

    // platforms
    for (let i = 0; i < level.platforms.length; i++) {
      const p = level.platforms[i];
      const kind = p.kind || "normal";
      const pal = PALETTE[kind] || PALETTE.normal;

      const plat = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(p.w, p.h, p.d),
        new THREE.MeshStandardMaterial({
          color: pal.color,
          emissive: pal.emissive,
          emissiveIntensity: 0.35,
          metalness: 0.45,
          roughness: 0.4,
        })
      );
      base.castShadow = true;
      base.receiveShadow = true;
      plat.add(base);

      // glowing top lip
      const lip = new THREE.Mesh(
        new THREE.BoxGeometry(p.w * 0.98, 0.08, p.d * 0.98),
        new THREE.MeshStandardMaterial({
          color: pal.top,
          emissive: pal.top,
          emissiveIntensity: 0.7,
          metalness: 0.6,
          roughness: 0.2,
        })
      );
      lip.position.y = p.h / 2 + 0.02;
      plat.add(lip);

      // underside crystal spike for drama
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(Math.min(p.w, p.d) * 0.25, p.h * 1.8, 5),
        new THREE.MeshStandardMaterial({
          color: 0x2a1850,
          emissive: 0x4a2080,
          emissiveIntensity: 0.25,
          metalness: 0.5,
          roughness: 0.35,
          transparent: true,
          opacity: 0.85,
        })
      );
      spike.position.y = -p.h / 2 - p.h * 0.7;
      spike.rotation.x = Math.PI;
      plat.add(spike);

      plat.position.set(p.x, p.y, p.z);
      group.add(plat);
    }

    // gems
    level.gems.forEach((g, idx) => {
      const gem = makeGem();
      gem.position.set(g.x, g.y, g.z);
      gem.userData.gemId = idx;
      gem.userData.baseY = g.y;
      group.add(gem);
      gemMeshes.push(gem);
    });

    // rings
    level.rings.forEach((r, idx) => {
      const ring = makeRing();
      ring.position.set(r.x, r.y, r.z);
      ring.userData.ringId = idx;
      group.add(ring);
      ringMeshes.push(ring);
    });

    // portal
    portalMesh = makePortal();
    portalMesh.position.set(level.portal.x, level.portal.y, level.portal.z);
    group.add(portalMesh);

    // decorative floaters
    for (let i = 0; i < 18; i++) {
      const shard = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.15 + Math.random() * 0.25, 0),
        new THREE.MeshStandardMaterial({
          color: Math.random() > 0.5 ? 0x5ef0d8 : 0xc77dff,
          emissive: Math.random() > 0.5 ? 0x1a8070 : 0x5a2a9a,
          emissiveIntensity: 0.6,
          metalness: 0.7,
          roughness: 0.2,
          transparent: true,
          opacity: 0.7,
        })
      );
      shard.position.set(
        (Math.random() - 0.5) * 40,
        2 + Math.random() * 14,
        -Math.random() * 80
      );
      shard.userData.spin = 0.5 + Math.random();
      shard.userData.float = Math.random() * Math.PI * 2;
      shard.name = "floater";
      group.add(shard);
    }

    Scene3D.getScene().add(group);
    Scene3D.applyLevelTheme(level);
    return platforms;
  }

  function makeGem() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({
        color: 0xc77dff,
        emissive: 0x9b5de5,
        emissiveIntensity: 0.9,
        metalness: 0.8,
        roughness: 0.15,
      })
    );
    core.castShadow = true;
    g.add(core);
    const light = new THREE.PointLight(0xc77dff, 0.6, 6);
    g.add(light);
    g.userData.kind = "gem";
    return g;
  }

  function makeRing() {
    const g = new THREE.Group();
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(1.3, 0.12, 10, 32),
      new THREE.MeshStandardMaterial({
        color: 0x5ef0d8,
        emissive: 0x2a9a88,
        emissiveIntensity: 0.85,
        metalness: 0.7,
        roughness: 0.2,
      })
    );
    g.add(torus);
    const light = new THREE.PointLight(0x5ef0d8, 0.7, 8);
    g.add(light);
    g.userData.kind = "ring";
    return g;
  }

  function makePortal() {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.6, 0.18, 12, 40),
      new THREE.MeshStandardMaterial({
        color: 0xffd56b,
        emissive: 0xffaa00,
        emissiveIntensity: 0.95,
        metalness: 0.6,
        roughness: 0.2,
      })
    );
    ring.rotation.x = Math.PI / 2;
    g.add(ring);

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(1.4, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffe08a,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
      })
    );
    disc.rotation.x = Math.PI / 2;
    g.add(disc);

    const light = new THREE.PointLight(0xffd56b, 1.4, 14);
    g.add(light);
    g.userData.kind = "portal";
    return g;
  }

  function animate(dt) {
    t += dt;
    for (const gem of gemMeshes) {
      if (!gem.visible) continue;
      gem.rotation.y += dt * 2.2;
      gem.rotation.x = Math.sin(t * 2 + gem.userData.gemId) * 0.2;
      gem.position.y = gem.userData.baseY + Math.sin(t * 3 + gem.userData.gemId) * 0.25;
    }
    for (const ring of ringMeshes) {
      if (!ring.visible) continue;
      ring.rotation.y += dt * 1.5;
      ring.rotation.z += dt * 0.8;
    }
    if (portalMesh) {
      portalMesh.rotation.y += dt * 1.2;
      const s = 1 + Math.sin(t * 3) * 0.05;
      portalMesh.scale.set(s, s, s);
    }
    if (group) {
      group.traverse((obj) => {
        if (obj.name === "floater") {
          obj.rotation.x += dt * obj.userData.spin;
          obj.rotation.y += dt * obj.userData.spin * 0.7;
          obj.position.y += Math.sin(t + obj.userData.float) * 0.003;
        }
      });
    }
  }

  function hideGem(id) {
    const m = gemMeshes[id];
    if (m) m.visible = false;
  }

  function hideRing(id) {
    const m = ringMeshes[id];
    if (m) m.visible = false;
  }

  function getPlatforms() { return platforms; }
  function getLevel() { return levelData; }
  function getPortalPos() {
    return levelData ? levelData.portal : null;
  }

  function getGems() {
    return levelData ? levelData.gems : [];
  }

  function getRings() {
    return levelData ? levelData.rings : [];
  }

  return {
    build,
    clear,
    animate,
    hideGem,
    hideRing,
    getPlatforms,
    getLevel,
    getPortalPos,
    getGems,
    getRings,
  };
})();
