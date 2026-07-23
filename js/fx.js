"use strict";
/**
 * Lightweight particle FX for Crystal Dash (no textures).
 */
const FX = (() => {
  let group = null;
  const particles = [];

  function ensure() {
    if (group) return group;
    group = new THREE.Group();
    group.name = "fx";
    Scene3D.getScene().add(group);
    return group;
  }

  function spawnBurst(x, y, z, opts) {
    ensure();
    const count = opts.count || 12;
    const color = opts.color != null ? opts.color : 0xc77dff;
    const speed = opts.speed != null ? opts.speed : 4;
    const life = opts.life != null ? opts.life : 0.55;
    const size = opts.size != null ? opts.size : 0.12;
    const upward = opts.upward != null ? opts.upward : 1.2;

    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(size * (0.6 + Math.random() * 0.8), 0),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
        })
      );
      mesh.position.set(x, y, z);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const sp = speed * (0.5 + Math.random());
      const vx = Math.sin(phi) * Math.cos(theta) * sp;
      const vy = Math.cos(phi) * sp * 0.5 + upward;
      const vz = Math.sin(phi) * Math.sin(theta) * sp;
      group.add(mesh);
      particles.push({
        mesh,
        vx,
        vy,
        vz,
        life,
        maxLife: life,
        drag: 0.92,
        gravity: opts.gravity != null ? opts.gravity : 6,
      });
    }
  }

  function gemCollect(x, y, z) {
    spawnBurst(x, y, z, {
      count: 16,
      color: 0xe0b0ff,
      speed: 5,
      life: 0.5,
      size: 0.1,
      upward: 2.5,
      gravity: 4,
    });
    spawnBurst(x, y, z, {
      count: 8,
      color: 0x5ef0d8,
      speed: 3,
      life: 0.4,
      size: 0.08,
      upward: 1.5,
    });
  }

  function ringBoost(x, y, z) {
    spawnBurst(x, y, z, {
      count: 20,
      color: 0x5ef0d8,
      speed: 7,
      life: 0.45,
      size: 0.09,
      upward: 0.5,
      gravity: 2,
    });
  }

  function dashTrail(x, y, z, yaw) {
    ensure();
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.18 + Math.random() * 0.1, 6, 6),
      new THREE.MeshBasicMaterial({
        color: Math.random() > 0.4 ? 0xc77dff : 0x5ef0d8,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      })
    );
    // slightly behind player
    mesh.position.set(
      x - Math.sin(yaw) * 0.3 + (Math.random() - 0.5) * 0.25,
      y + 0.5 + Math.random() * 0.3,
      z - Math.cos(yaw) * 0.3 + (Math.random() - 0.5) * 0.25
    );
    group.add(mesh);
    particles.push({
      mesh,
      vx: (Math.random() - 0.5) * 0.5,
      vy: 0.4 + Math.random() * 0.6,
      vz: (Math.random() - 0.5) * 0.5,
      life: 0.28,
      maxLife: 0.28,
      drag: 0.88,
      gravity: -1,
    });
  }

  function landDust(x, y, z) {
    spawnBurst(x, y + 0.1, z, {
      count: 10,
      color: 0x9a92c9,
      speed: 2.5,
      life: 0.35,
      size: 0.08,
      upward: 0.8,
      gravity: 8,
    });
  }

  function jumpPuff(x, y, z) {
    spawnBurst(x, y + 0.15, z, {
      count: 6,
      color: 0xc77dff,
      speed: 1.8,
      life: 0.3,
      size: 0.07,
      upward: 0.3,
      gravity: 3,
    });
  }

  function update(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        group.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vz *= Math.pow(p.drag, dt * 60);
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const u = p.life / p.maxLife;
      p.mesh.material.opacity = u * 0.95;
      const s = 0.4 + u * 0.8;
      p.mesh.scale.setScalar(s);
      p.mesh.rotation.x += dt * 4;
      p.mesh.rotation.y += dt * 5;
    }
  }

  function clear() {
    for (const p of particles) {
      if (group) group.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    }
    particles.length = 0;
  }

  return {
    gemCollect,
    ringBoost,
    dashTrail,
    landDust,
    jumpPuff,
    update,
    clear,
  };
})();
