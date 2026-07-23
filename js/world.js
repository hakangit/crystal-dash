"use strict";
/**
 * Builds and animates the 3D level from level data.
 */
const World = (() => {
  let group = null;
  let gemMeshes = [];
  let ringMeshes = [];
  let portalMesh = null;
  let platformMeshes = [];
  let platforms = [];
  let levelData = null;
  let t = 0;
  // collect pop animations: { mesh, kind, age, maxAge, baseScale }
  const pops = [];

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
    platformMeshes = [];
    platforms = [];
    levelData = null;
    pops.length = 0;
  }

  function build(level) {
    clear();
    levelData = level;
    platforms = level.platforms.slice();
    group = new THREE.Group();
    group.name = "world";

    for (let i = 0; i < level.platforms.length; i++) {
      const p = level.platforms[i];
      const kind = p.kind || "normal";
      const pal = PALETTE[kind] || PALETTE.normal;

      const plat = new THREE.Group();
      plat.userData.kind = kind;
      plat.userData.phase = Math.random() * Math.PI * 2;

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
      lip.name = "lip";
      plat.add(lip);

      // edge crystals
      const edgeCount = 4 + Math.floor(Math.min(p.w, p.d));
      for (let e = 0; e < edgeCount; e++) {
        const ang = (e / edgeCount) * Math.PI * 2;
        const rx = Math.cos(ang) * (p.w * 0.42);
        const rz = Math.sin(ang) * (p.d * 0.42);
        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.12 + Math.random() * 0.1, 0),
          new THREE.MeshStandardMaterial({
            color: pal.top,
            emissive: pal.top,
            emissiveIntensity: 0.55,
            metalness: 0.7,
            roughness: 0.2,
            transparent: true,
            opacity: 0.9,
          })
        );
        crystal.position.set(rx, p.h / 2 + 0.15, rz);
        crystal.userData.spin = 0.8 + Math.random();
        crystal.name = "edgeCrystal";
        plat.add(crystal);
      }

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
      plat.userData.baseY = p.y;
      group.add(plat);
      platformMeshes.push(plat);
    }

    level.gems.forEach((g, idx) => {
      const gem = makeGem();
      gem.position.set(g.x, g.y, g.z);
      gem.userData.gemId = idx;
      gem.userData.baseY = g.y;
      gem.userData.phase = idx * 0.9;
      group.add(gem);
      gemMeshes.push(gem);
    });

    level.rings.forEach((r, idx) => {
      const ring = makeRing();
      ring.position.set(r.x, r.y, r.z);
      ring.userData.ringId = idx;
      ring.userData.phase = idx * 1.3;
      group.add(ring);
      ringMeshes.push(ring);
    });

    portalMesh = makePortal();
    portalMesh.position.set(level.portal.x, level.portal.y, level.portal.z);
    group.add(portalMesh);

    for (let i = 0; i < 22; i++) {
      const shard = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.12 + Math.random() * 0.28, 0),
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
      const baseY = 2 + Math.random() * 14;
      shard.position.set(
        (Math.random() - 0.5) * 40,
        baseY,
        -Math.random() * 80
      );
      shard.userData.spin = 0.5 + Math.random();
      shard.userData.float = Math.random() * Math.PI * 2;
      shard.userData.baseY = baseY;
      shard.userData.orbit = Math.random() * 0.4;
      shard.name = "floater";
      group.add(shard);
    }

    // ambient dust motes near path
    const moteGeo = new THREE.BufferGeometry();
    const moteCount = 120;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 30;
      motePos[i * 3 + 1] = Math.random() * 16;
      motePos[i * 3 + 2] = -Math.random() * 80;
    }
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
    const motes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: 0xc77dff,
        size: 0.12,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );
    motes.name = "motes";
    group.add(motes);

    Scene3D.getScene().add(group);
    Scene3D.applyLevelTheme(level);
    return platforms;
  }

  function makeGem() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({
        color: 0xc77dff,
        emissive: 0x9b5de5,
        emissiveIntensity: 0.95,
        metalness: 0.85,
        roughness: 0.12,
      })
    );
    core.castShadow = true;
    core.name = "core";
    g.add(core);

    // inner sparkle
    const inner = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.2, 0),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.55,
      })
    );
    inner.name = "inner";
    g.add(inner);

    // halo ring
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.03, 6, 24),
      new THREE.MeshBasicMaterial({
        color: 0xe0b0ff,
        transparent: true,
        opacity: 0.5,
      })
    );
    halo.rotation.x = Math.PI / 2;
    halo.name = "halo";
    g.add(halo);

    const light = new THREE.PointLight(0xc77dff, 0.7, 7);
    g.add(light);
    g.userData.kind = "gem";
    return g;
  }

  function makeRing() {
    const g = new THREE.Group();
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(1.3, 0.12, 10, 36),
      new THREE.MeshStandardMaterial({
        color: 0x5ef0d8,
        emissive: 0x2a9a88,
        emissiveIntensity: 0.9,
        metalness: 0.75,
        roughness: 0.18,
      })
    );
    torus.name = "torus";
    g.add(torus);

    const inner = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.04, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0xa8fff0,
        transparent: true,
        opacity: 0.45,
      })
    );
    inner.name = "innerRing";
    g.add(inner);

    // chevron arrows suggesting boost direction
    for (let i = 0; i < 3; i++) {
      const chev = new THREE.Mesh(
        new THREE.ConeGeometry(0.12, 0.28, 4),
        new THREE.MeshBasicMaterial({
          color: 0x5ef0d8,
          transparent: true,
          opacity: 0.7,
        })
      );
      chev.position.z = -0.4 - i * 0.25;
      chev.rotation.x = -Math.PI / 2;
      chev.name = "chev";
      g.add(chev);
    }

    const light = new THREE.PointLight(0x5ef0d8, 0.85, 9);
    g.add(light);
    g.userData.kind = "ring";
    return g;
  }

  function makePortal() {
    const g = new THREE.Group();

    const outer = new THREE.Mesh(
      new THREE.TorusGeometry(1.7, 0.16, 12, 48),
      new THREE.MeshStandardMaterial({
        color: 0xffd56b,
        emissive: 0xffaa00,
        emissiveIntensity: 1.0,
        metalness: 0.65,
        roughness: 0.18,
      })
    );
    outer.rotation.x = Math.PI / 2;
    outer.name = "outer";
    g.add(outer);

    const mid = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.08, 10, 40),
      new THREE.MeshBasicMaterial({
        color: 0xffe08a,
        transparent: true,
        opacity: 0.55,
      })
    );
    mid.rotation.x = Math.PI / 2;
    mid.name = "mid";
    g.add(mid);

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(1.25, 40),
      new THREE.MeshBasicMaterial({
        color: 0xfff0b0,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
      })
    );
    disc.rotation.x = Math.PI / 2;
    disc.name = "disc";
    g.add(disc);

    // swirling spokes
    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.02, 1.1),
        new THREE.MeshBasicMaterial({
          color: 0xffd56b,
          transparent: true,
          opacity: 0.35,
        })
      );
      spoke.rotation.y = (i / 6) * Math.PI;
      spoke.position.y = 0.02;
      spoke.name = "spoke";
      g.add(spoke);
    }

    const light = new THREE.PointLight(0xffd56b, 1.6, 16);
    light.name = "portalLight";
    g.add(light);
    g.userData.kind = "portal";
    return g;
  }

  function animate(dt) {
    t += dt;

    for (const gem of gemMeshes) {
      if (!gem.visible) continue;
      const phase = gem.userData.phase || 0;
      gem.rotation.y += dt * 2.6;
      gem.rotation.x = Math.sin(t * 2.2 + phase) * 0.25;
      gem.position.y =
        gem.userData.baseY + Math.sin(t * 3.1 + phase) * 0.28;
      const s = 1 + Math.sin(t * 4 + phase) * 0.06;
      gem.scale.setScalar(s);
      const core = gem.getObjectByName("core");
      if (core && core.material) {
        core.material.emissiveIntensity = 0.85 + Math.sin(t * 5 + phase) * 0.2;
      }
      const halo = gem.getObjectByName("halo");
      if (halo) {
        halo.rotation.z += dt * 1.5;
        halo.scale.setScalar(1 + Math.sin(t * 3 + phase) * 0.08);
      }
      const inner = gem.getObjectByName("inner");
      if (inner) {
        inner.rotation.y -= dt * 4;
        inner.material.opacity = 0.4 + Math.sin(t * 6 + phase) * 0.2;
      }
    }

    for (const ring of ringMeshes) {
      if (!ring.visible) continue;
      const phase = ring.userData.phase || 0;
      ring.rotation.y += dt * 1.8;
      const torus = ring.getObjectByName("torus");
      if (torus) {
        torus.rotation.z += dt * 1.2;
        const pulse = 1 + Math.sin(t * 5 + phase) * 0.06;
        torus.scale.setScalar(pulse);
        if (torus.material) {
          torus.material.emissiveIntensity =
            0.75 + Math.sin(t * 6 + phase) * 0.25;
        }
      }
      const inner = ring.getObjectByName("innerRing");
      if (inner) {
        inner.rotation.z -= dt * 2.2;
      }
      // animate chevrons
      ring.children.forEach((ch) => {
        if (ch.name === "chev") {
          ch.material.opacity = 0.4 + Math.sin(t * 8 + ch.position.z * 4) * 0.35;
          ch.position.z += Math.sin(t * 6) * 0.002;
        }
      });
    }

    if (portalMesh) {
      portalMesh.rotation.y += dt * 0.6;
      const outer = portalMesh.getObjectByName("outer");
      const mid = portalMesh.getObjectByName("mid");
      const disc = portalMesh.getObjectByName("disc");
      const light = portalMesh.getObjectByName("portalLight");
      if (outer) outer.rotation.z += dt * 1.4;
      if (mid) mid.rotation.z -= dt * 2.1;
      if (disc) {
        disc.material.opacity = 0.22 + Math.sin(t * 4) * 0.1;
        const s = 1 + Math.sin(t * 3) * 0.04;
        disc.scale.set(s, s, s);
      }
      if (light) light.intensity = 1.3 + Math.sin(t * 5) * 0.4;
      portalMesh.children.forEach((ch) => {
        if (ch.name === "spoke") {
          ch.rotation.y += dt * 1.8;
          ch.material.opacity = 0.25 + Math.sin(t * 4 + ch.rotation.y) * 0.15;
        }
      });
      const breath = 1 + Math.sin(t * 2.5) * 0.04;
      portalMesh.scale.set(breath, breath, breath);
    }

    // platforms: subtle float + lip pulse + edge crystals
    for (const plat of platformMeshes) {
      const phase = plat.userData.phase || 0;
      const baseY = plat.userData.baseY != null ? plat.userData.baseY : plat.position.y;
      if (plat.userData.kind === "goal") {
        plat.position.y = baseY + Math.sin(t * 1.5 + phase) * 0.06;
      }
      const lip = plat.getObjectByName("lip");
      if (lip && lip.material) {
        lip.material.emissiveIntensity =
          0.55 + Math.sin(t * 2.5 + phase) * 0.2;
      }
      plat.traverse((obj) => {
        if (obj.name === "edgeCrystal") {
          obj.rotation.y += dt * (obj.userData.spin || 1);
          obj.rotation.x = Math.sin(t * 2 + (obj.userData.spin || 1)) * 0.2;
        }
      });
    }

    if (group) {
      group.traverse((obj) => {
        if (obj.name === "floater") {
          obj.rotation.x += dt * obj.userData.spin;
          obj.rotation.y += dt * obj.userData.spin * 0.7;
          obj.position.y =
            obj.userData.baseY +
            Math.sin(t * 1.2 + obj.userData.float) * 0.45;
          obj.position.x +=
            Math.sin(t * 0.4 + obj.userData.float) * obj.userData.orbit * dt;
        }
        if (obj.name === "motes") {
          obj.rotation.y += dt * 0.05;
          const arr = obj.geometry.attributes.position.array;
          for (let i = 0; i < arr.length; i += 3) {
            arr[i + 1] += Math.sin(t + i) * 0.002;
          }
          obj.geometry.attributes.position.needsUpdate = true;
        }
      });
    }

    // collect pop animations
    for (let i = pops.length - 1; i >= 0; i--) {
      const pop = pops[i];
      pop.age += dt;
      const u = pop.age / pop.maxAge;
      if (u >= 1) {
        if (pop.mesh.parent) pop.mesh.parent.remove(pop.mesh);
        pop.mesh.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) {
            if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
            else o.material.dispose();
          }
        });
        pops.splice(i, 1);
        continue;
      }
      // scale up then fade
      const s = pop.baseScale * (1 + u * 1.6);
      pop.mesh.scale.setScalar(s);
      pop.mesh.rotation.y += dt * 8;
      pop.mesh.position.y += dt * 1.5;
      pop.mesh.traverse((o) => {
        if (o.material && o.material.opacity != null) {
          o.material.transparent = true;
          o.material.opacity = 1 - u;
        }
      });
    }
  }

  function hideGem(id) {
    const m = gemMeshes[id];
    if (!m) return;
    // clone for pop, hide original
    const clone = m.clone(true);
    clone.position.copy(m.position);
    clone.scale.copy(m.scale);
    // replace materials so fade is independent
    clone.traverse((o) => {
      if (o.material) {
        o.material = o.material.clone();
        o.material.transparent = true;
      }
    });
    group.add(clone);
    pops.push({ mesh: clone, age: 0, maxAge: 0.35, baseScale: m.scale.x || 1 });
    m.visible = false;
  }

  function hideRing(id) {
    const m = ringMeshes[id];
    if (!m) return;
    const clone = m.clone(true);
    clone.position.copy(m.position);
    clone.traverse((o) => {
      if (o.material) {
        o.material = o.material.clone();
        o.material.transparent = true;
      }
    });
    group.add(clone);
    pops.push({ mesh: clone, age: 0, maxAge: 0.4, baseScale: 1 });
    m.visible = false;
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
