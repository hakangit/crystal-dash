"use strict";
/**
 * Crystal fox player — low-poly mesh + movement/physics.
 */
const Player = (() => {
  let mesh = null;
  let body = null;
  let pos = { x: 0, y: 2, z: 0 };
  let vel = { x: 0, y: 0, z: 0 };
  let yaw = 0;
  let grounded = false;
  let dashTimer = 0;
  let trail = [];

  function buildMesh() {
    const g = new THREE.Group();
    g.name = "player";

    // body (crystal capsule)
    const bodyGeo = new THREE.CapsuleGeometry(0.38, 0.45, 6, 12);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xc77dff,
      emissive: 0x5a2a9a,
      emissiveIntensity: 0.65,
      metalness: 0.55,
      roughness: 0.25,
    });
    body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.6;
    body.castShadow = true;
    g.add(body);

    // head
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 12),
      new THREE.MeshStandardMaterial({
        color: 0xe0b0ff,
        emissive: 0x6a30b0,
        emissiveIntensity: 0.5,
        metalness: 0.4,
        roughness: 0.3,
      })
    );
    head.position.set(0, 1.15, 0.05);
    head.castShadow = true;
    g.add(head);

    // ears
    const earMat = new THREE.MeshStandardMaterial({
      color: 0xff6bcb,
      emissive: 0x881144,
      emissiveIntensity: 0.4,
      metalness: 0.3,
      roughness: 0.4,
    });
    const earGeo = new THREE.ConeGeometry(0.12, 0.35, 6);
    const earL = new THREE.Mesh(earGeo, earMat);
    earL.position.set(-0.18, 1.45, 0);
    earL.rotation.z = 0.35;
    const earR = earL.clone();
    earR.position.x = 0.18;
    earR.rotation.z = -0.35;
    g.add(earL, earR);

    // eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x5ef0d8 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), eyeMat);
    eyeL.position.set(-0.12, 1.18, 0.28);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.12;
    g.add(eyeL, eyeR);

    // tail
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.55, 6),
      new THREE.MeshStandardMaterial({
        color: 0x9b5de5,
        emissive: 0x4a2080,
        emissiveIntensity: 0.5,
        metalness: 0.4,
        roughness: 0.35,
      })
    );
    tail.position.set(0, 0.55, -0.45);
    tail.rotation.x = Math.PI / 2.2;
    g.add(tail);

    // glow sprite-ish core
    const glow = new THREE.PointLight(0xc77dff, 0.9, 8);
    glow.position.set(0, 0.8, 0);
    g.add(glow);

    mesh = g;
    return g;
  }

  function spawn(spawn) {
    pos.x = spawn.x;
    pos.y = spawn.y;
    pos.z = spawn.z;
    vel.x = vel.y = vel.z = 0;
    // Face into the level (islands run toward -Z).
    yaw = Math.PI;
    grounded = false;
    dashTimer = 0;
    if (mesh) {
      mesh.position.set(pos.x, pos.y, pos.z);
      mesh.rotation.y = yaw;
    }
  }

  function getPos() { return pos; }
  function getYaw() { return yaw; }
  function getMesh() { return mesh; }
  function isGrounded() { return grounded; }

  function update(dt, platforms) {
    const L = CrystalLogic;
    const axis = Input.axis();

    // camera-relative movement: forward is -Z in our default, yaw rotates
    const moveX = axis.x;
    const moveZ = axis.z;
    // convert to world: rotate by yaw so W goes where we face
    // Actually we face -Z initially; WASD moves in world XZ and we turn to face move dir
    let wishX = moveX;
    let wishZ = moveZ;

    const speed = dashTimer > 0 ? L.DASH_SPEED : L.MOVE_SPEED;
    const control = grounded ? 1 : L.AIR_CONTROL;

    if (wishX !== 0 || wishZ !== 0) {
      const targetYaw = Math.atan2(wishX, wishZ);
      // smooth turn
      let dy = targetYaw - yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      yaw += dy * Math.min(1, 14 * dt);

      vel.x += wishX * speed * control * dt * 8;
      vel.z += wishZ * speed * control * dt * 8;

      // clamp horizontal
      const h = Math.hypot(vel.x, vel.z);
      const maxH = speed;
      if (h > maxH) {
        vel.x = (vel.x / h) * maxH;
        vel.z = (vel.z / h) * maxH;
      }
    } else if (grounded) {
      // friction
      const f = Math.exp(-L.FRICTION * dt);
      vel.x *= f;
      vel.z *= f;
      if (Math.hypot(vel.x, vel.z) < 0.05) {
        vel.x = 0;
        vel.z = 0;
      }
    }

    // jump
    if (Input.consumeJump() && grounded) {
      vel.y = L.JUMP_SPEED;
      grounded = false;
      AudioFX.jump();
    }

    // dash
    if (Input.consumeDash() && dashTimer <= 0) {
      dashTimer = L.DASH_DURATION;
      const dirX = Math.sin(yaw);
      const dirZ = Math.cos(yaw);
      // if no facing from movement, dash along current yaw
      vel.x = dirX * L.DASH_SPEED;
      vel.z = dirZ * L.DASH_SPEED;
      vel.y = Math.max(vel.y, 1.5);
      AudioFX.dash();
    }
    if (dashTimer > 0) dashTimer -= dt;

    // gravity
    vel.y -= L.GRAVITY * dt;

    // integrate
    pos.x += vel.x * dt;
    pos.y += vel.y * dt;
    pos.z += vel.z * dt;

    // ground
    const gy = L.groundY(platforms, pos.x, pos.z, pos.y, vel.y);
    if (gy != null && pos.y <= gy + 0.02) {
      pos.y = gy;
      vel.y = 0;
      grounded = true;
    } else {
      grounded = false;
    }

    // mesh
    if (mesh) {
      mesh.position.set(pos.x, pos.y, pos.z);
      mesh.rotation.y = yaw;
      // bob when grounded and moving
      const moving = Math.hypot(vel.x, vel.z) > 0.5;
      if (body) {
        body.position.y = 0.6 + (moving && grounded ? Math.sin(performance.now() * 0.02) * 0.04 : 0);
      }
      // slight lean
      mesh.rotation.z = THREE.MathUtils.clamp(-vel.x * 0.03, -0.25, 0.25);
      mesh.rotation.x = THREE.MathUtils.clamp(vel.z * 0.02, -0.2, 0.2);
    }

    return { pos, vel, grounded, yaw, dashed: dashTimer > 0 };
  }

  return {
    buildMesh,
    spawn,
    update,
    getPos,
    getYaw,
    getMesh,
    isGrounded,
  };
})();
