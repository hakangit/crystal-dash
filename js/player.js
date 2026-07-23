"use strict";
/**
 * Crystal fox player — low-poly mesh + animated motion states.
 * States: idle | run | jump | fall | dash
 */
const Player = (() => {
  let root = null;
  let parts = null; // named submeshes
  let pos = { x: 0, y: 2, z: 0 };
  let vel = { x: 0, y: 0, z: 0 };
  let yaw = 0;
  let grounded = false;
  let wasGrounded = false;
  let dashTimer = 0;
  let animT = 0;
  let squash = 1; // y-scale multiplier, recovers to 1
  let stretch = 1;
  let justLanded = false;
  let justJumped = false;
  let justDashed = false;
  let trailAccum = 0;
  let coyote = 0;
  let jumpBuf = 0;
  let camYaw = Math.PI; // camera-facing yaw for relative move

  function mat(opts) {
    return new THREE.MeshStandardMaterial(opts);
  }

  function buildMesh() {
    const g = new THREE.Group();
    g.name = "player";

    // Pivot for squash/stretch at feet
    const rig = new THREE.Group();
    rig.name = "rig";
    g.add(rig);

    const bodyMat = mat({
      color: 0xc77dff,
      emissive: 0x5a2a9a,
      emissiveIntensity: 0.65,
      metalness: 0.55,
      roughness: 0.25,
    });
    const headMat = mat({
      color: 0xe0b0ff,
      emissive: 0x6a30b0,
      emissiveIntensity: 0.5,
      metalness: 0.4,
      roughness: 0.3,
    });
    const earMat = mat({
      color: 0xff6bcb,
      emissive: 0x881144,
      emissiveIntensity: 0.45,
      metalness: 0.3,
      roughness: 0.4,
    });
    const limbMat = mat({
      color: 0xb06dff,
      emissive: 0x4a2080,
      emissiveIntensity: 0.4,
      metalness: 0.45,
      roughness: 0.3,
    });
    const tailMat = mat({
      color: 0x9b5de5,
      emissive: 0x4a2080,
      emissiveIntensity: 0.55,
      metalness: 0.4,
      roughness: 0.35,
    });

    // torso
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.36, 0.42, 6, 12),
      bodyMat
    );
    body.position.y = 0.72;
    body.castShadow = true;
    body.name = "body";
    rig.add(body);

    // head group (ears attach here so they flop with head)
    const headG = new THREE.Group();
    headG.name = "headG";
    headG.position.set(0, 1.18, 0.04);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), headMat);
    head.castShadow = true;
    headG.add(head);

    const earGeo = new THREE.ConeGeometry(0.11, 0.32, 6);
    const earL = new THREE.Mesh(earGeo, earMat);
    earL.position.set(-0.16, 0.28, 0);
    earL.rotation.z = 0.32;
    earL.name = "earL";
    const earR = new THREE.Mesh(earGeo, earMat);
    earR.position.set(0.16, 0.28, 0);
    earR.rotation.z = -0.32;
    earR.name = "earR";
    headG.add(earL, earR);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x5ef0d8 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
    eyeL.position.set(-0.11, 0.04, 0.26);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.11;
    // blink lids (hidden until blink)
    const lidMat = mat({ color: 0xe0b0ff, emissive: 0x6a30b0, emissiveIntensity: 0.4 });
    const lidL = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 6), lidMat);
    lidL.position.copy(eyeL.position);
    lidL.scale.set(1, 0.15, 1);
    lidL.visible = false;
    const lidR = lidL.clone();
    lidR.position.x = 0.11;
    headG.add(eyeL, eyeR, lidL, lidR);
    rig.add(headG);

    // legs (simple sticks that swing)
    function leg(x) {
      const lg = new THREE.Group();
      lg.position.set(x, 0.38, 0);
      const upper = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.09, 0.22, 4, 8),
        limbMat
      );
      upper.position.y = -0.12;
      upper.castShadow = true;
      lg.add(upper);
      const foot = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 8, 6),
        limbMat
      );
      foot.position.y = -0.32;
      foot.scale.set(1.1, 0.7, 1.3);
      foot.castShadow = true;
      lg.add(foot);
      return lg;
    }
    const legFL = leg(-0.16);
    legFL.name = "legFL";
    const legFR = leg(0.16);
    legFR.name = "legFR";
    const legBL = leg(-0.14);
    legBL.position.z = -0.12;
    legBL.name = "legBL";
    const legBR = leg(0.14);
    legBR.position.z = -0.12;
    legBR.name = "legBR";
    rig.add(legFL, legFR, legBL, legBR);

    // tail
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.58, 6), tailMat);
    tail.position.set(0, 0.62, -0.42);
    tail.rotation.x = Math.PI / 2.15;
    tail.castShadow = true;
    tail.name = "tail";
    rig.add(tail);

    // crystal belly accent
    const belly = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 8),
      mat({
        color: 0x5ef0d8,
        emissive: 0x2a9a88,
        emissiveIntensity: 0.7,
        metalness: 0.7,
        roughness: 0.2,
        transparent: true,
        opacity: 0.85,
      })
    );
    belly.position.set(0, 0.68, 0.22);
    belly.scale.set(0.9, 1.1, 0.55);
    belly.name = "belly";
    rig.add(belly);

    const glow = new THREE.PointLight(0xc77dff, 0.95, 9);
    glow.position.set(0, 0.85, 0);
    glow.name = "glow";
    g.add(glow);

    // soft ground shadow disc
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.45, 20),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    shadow.name = "blobShadow";
    g.add(shadow);

    parts = {
      rig,
      body,
      headG,
      earL,
      earR,
      eyeL,
      eyeR,
      lidL,
      lidR,
      legFL,
      legFR,
      legBL,
      legBR,
      tail,
      belly,
      glow,
      shadow,
      bodyMat,
      headMat,
    };

    root = g;
    return g;
  }

  function spawn(spawnPt) {
    pos.x = spawnPt.x;
    pos.y = spawnPt.y;
    pos.z = spawnPt.z;
    vel.x = vel.y = vel.z = 0;
    yaw = Math.PI;
    camYaw = Math.PI;
    grounded = false;
    wasGrounded = false;
    dashTimer = 0;
    animT = 0;
    squash = 1;
    stretch = 1;
    justLanded = false;
    justJumped = false;
    justDashed = false;
    coyote = 0;
    jumpBuf = 0;
    if (root) {
      root.position.set(pos.x, pos.y, pos.z);
      root.rotation.set(0, yaw, 0);
      if (parts) {
        parts.rig.scale.set(1, 1, 1);
        parts.rig.position.y = 0;
      }
    }
  }

  function getPos() { return pos; }
  function getYaw() { return yaw; }
  function getCamYaw() { return camYaw; }
  function getMesh() { return root; }
  function isGrounded() { return grounded; }
  function getVel() { return vel; }
  function consumeLanded() {
    if (!justLanded) return false;
    justLanded = false;
    return true;
  }
  function consumeJumped() {
    if (!justJumped) return false;
    justJumped = false;
    return true;
  }
  function consumeDashed() {
    if (!justDashed) return false;
    justDashed = false;
    return true;
  }
  function isDashing() { return dashTimer > 0; }

  function animateVisual(dt, moving, speedN) {
    if (!parts) return;
    animT += dt;
    const p = parts;
    const dashing = dashTimer > 0;

    // recover squash/stretch
    squash += (1 - squash) * Math.min(1, 10 * dt);
    stretch += (1 - stretch) * Math.min(1, 10 * dt);

    // state-driven pose
    let bob = 0;
    let leanX = 0;
    let leanZ = 0;
    let headNod = 0;
    let tailWag = 0;
    let earFlop = 0;
    let legSwing = 0;
    let legAmp = 0;

    if (dashing) {
      stretch = 1.25;
      squash = 0.78;
      leanX = 0.35;
      tailWag = Math.sin(animT * 30) * 0.5;
      earFlop = -0.4;
      legSwing = animT * 20;
      legAmp = 0.55;
      p.glow.intensity = 1.8;
      p.glow.color.setHex(0x5ef0d8);
      p.bodyMat.emissiveIntensity = 1.1;
    } else if (!grounded) {
      // air: tuck / reach
      const rising = vel.y > 0.4;
      stretch = rising ? 1.18 : 0.95;
      squash = rising ? 0.88 : 1.05;
      leanX = rising ? 0.15 : -0.2;
      headNod = rising ? -0.15 : 0.2;
      tailWag = Math.sin(animT * 8) * 0.35;
      earFlop = rising ? 0.25 : -0.15;
      legSwing = rising ? 0.35 : -0.45;
      legAmp = 0.35;
      p.glow.intensity = 1.1;
      p.glow.color.setHex(0xc77dff);
      p.bodyMat.emissiveIntensity = 0.75;
    } else if (moving) {
      // run cycle
      const cadence = 10 + speedN * 6;
      const phase = animT * cadence;
      bob = Math.abs(Math.sin(phase)) * 0.07;
      legSwing = phase;
      legAmp = 0.55 + speedN * 0.2;
      leanX = 0.12 + speedN * 0.08;
      leanZ = THREE.MathUtils.clamp(-vel.x * 0.04, -0.28, 0.28);
      headNod = Math.sin(phase) * 0.08;
      tailWag = Math.sin(phase * 1.2) * 0.55;
      earFlop = Math.sin(phase + 0.5) * 0.2;
      p.glow.intensity = 1.0 + speedN * 0.3;
      p.glow.color.setHex(0xc77dff);
      p.bodyMat.emissiveIntensity = 0.65 + speedN * 0.2;
    } else {
      // idle breathe
      bob = Math.sin(animT * 2.4) * 0.03;
      headNod = Math.sin(animT * 2.4) * 0.04;
      tailWag = Math.sin(animT * 2.8) * 0.2;
      earFlop = Math.sin(animT * 2.2 + 1) * 0.08;
      legSwing = 0;
      legAmp = 0.05;
      leanX = 0;
      leanZ = 0;
      p.glow.intensity = 0.85 + Math.sin(animT * 3) * 0.15;
      p.glow.color.setHex(0xc77dff);
      p.bodyMat.emissiveIntensity = 0.55 + Math.sin(animT * 3) * 0.1;
    }

    // occasional blink
    const blinkCycle = (animT % 3.6);
    const blinking = blinkCycle > 3.4;
    p.lidL.visible = blinking;
    p.lidR.visible = blinking;
    p.eyeL.visible = !blinking;
    p.eyeR.visible = !blinking;

    // apply squash/stretch at feet
    const sy = squash;
    const sxz = stretch;
    p.rig.scale.set(sxz, sy, sxz);
    p.rig.position.y = bob;

    p.body.rotation.x = leanX * 0.5;
    p.headG.rotation.x = headNod;
    p.headG.rotation.z = leanZ * 0.5;

    p.earL.rotation.z = 0.32 + earFlop;
    p.earR.rotation.z = -0.32 - earFlop;
    p.earL.rotation.x = earFlop * 0.4;
    p.earR.rotation.x = earFlop * 0.4;

    p.tail.rotation.x = Math.PI / 2.15 + Math.sin(animT * 4) * 0.08;
    p.tail.rotation.z = tailWag;
    p.tail.rotation.y = tailWag * 0.35;

    // diagonal gait
    const a = Math.sin(legSwing) * legAmp;
    p.legFL.rotation.x = a;
    p.legBR.rotation.x = a;
    p.legFR.rotation.x = -a;
    p.legBL.rotation.x = -a;

    // root lean from velocity
    root.rotation.z = THREE.MathUtils.damp(
      root.rotation.z,
      THREE.MathUtils.clamp(-vel.x * 0.035, -0.22, 0.22) + leanZ * 0.3,
      8,
      dt
    );
    root.rotation.x = THREE.MathUtils.damp(
      root.rotation.x,
      THREE.MathUtils.clamp(vel.z * 0.02, -0.18, 0.18) + leanX * 0.25,
      8,
      dt
    );

    // blob shadow scales with air height
    if (p.shadow) {
      const air = grounded ? 0 : Math.min(2.5, Math.max(0, -vel.y * 0.05 + 0.3));
      const s = grounded ? 1 : 0.55 + 0.2 / (1 + air);
      p.shadow.scale.setScalar(s);
      p.shadow.material.opacity = grounded ? 0.28 : 0.12;
      p.shadow.visible = true;
    }

    // belly pulse
    if (p.belly) {
      const pulse = 1 + Math.sin(animT * 5) * 0.04;
      p.belly.scale.set(0.9 * pulse, 1.1 * pulse, 0.55 * pulse);
    }
  }

  function update(dt, platforms) {
    const L = CrystalLogic;
    const axis = Input.axis();
    const look = Input.consumeLook();
    justLanded = false;
    justJumped = false;
    justDashed = false;

    // mouse look (pointer lock) steers camera + player facing assist
    if (look.locked) {
      camYaw -= look.dx * 0.0028;
      yaw = camYaw;
    } else {
      // keep cam yaw near player yaw when unlocked
      let dy = yaw - camYaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      camYaw += dy * Math.min(1, 6 * dt);
    }

    // camera-relative wish: W = face direction (sin/cos yaw), A/D strafe
    const forward = -axis.z; // W => +1
    const strafe = axis.x;
    const sin = Math.sin(camYaw);
    const cos = Math.cos(camYaw);
    // forward vector = (sin, cos); right = (cos, -sin)
    let wishX = strafe * cos + forward * sin;
    let wishZ = strafe * -sin + forward * cos;

    const speed = dashTimer > 0 ? L.DASH_SPEED : L.MOVE_SPEED;
    const control = grounded || coyote > 0 ? 1 : L.AIR_CONTROL;

    // snappier accel so controls feel responsive
    const accel = grounded ? 14 : 10;

    if (wishX !== 0 || wishZ !== 0) {
      if (!look.locked) {
        const targetYaw = Math.atan2(wishX, wishZ);
        let dy = targetYaw - yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        yaw += dy * Math.min(1, 16 * dt);
      }

      vel.x += wishX * speed * control * dt * accel;
      vel.z += wishZ * speed * control * dt * accel;

      const h = Math.hypot(vel.x, vel.z);
      if (h > speed) {
        vel.x = (vel.x / h) * speed;
        vel.z = (vel.z / h) * speed;
      }
    } else if (grounded) {
      const f = Math.exp(-L.FRICTION * dt);
      vel.x *= f;
      vel.z *= f;
      if (Math.hypot(vel.x, vel.z) < 0.05) {
        vel.x = 0;
        vel.z = 0;
      }
    }

    // jump buffer
    if (Input.consumeJump()) jumpBuf = L.JUMP_BUFFER;
    else jumpBuf = Math.max(0, jumpBuf - dt);

    const canJump = grounded || coyote > 0;
    if (jumpBuf > 0 && canJump) {
      vel.y = L.JUMP_SPEED;
      grounded = false;
      coyote = 0;
      jumpBuf = 0;
      squash = 0.72;
      stretch = 1.22;
      justJumped = true;
      AudioFX.jump();
    }

    // variable jump height: release early = shorter hop
    if (!Input.jumpHeld() && vel.y > 3.5) {
      vel.y *= Math.exp(-8 * dt);
    }

    if (Input.consumeDash() && dashTimer <= 0) {
      dashTimer = L.DASH_DURATION;
      const dirX = Math.sin(yaw);
      const dirZ = Math.cos(yaw);
      vel.x = dirX * L.DASH_SPEED;
      vel.z = dirZ * L.DASH_SPEED;
      vel.y = Math.max(vel.y, 2.2);
      squash = 0.7;
      stretch = 1.35;
      justDashed = true;
      AudioFX.dash();
    }
    if (dashTimer > 0) dashTimer -= dt;

    vel.y -= L.GRAVITY * dt;

    pos.x += vel.x * dt;
    pos.y += vel.y * dt;
    pos.z += vel.z * dt;

    wasGrounded = grounded;
    const gy = L.groundY(platforms, pos.x, pos.z, pos.y, vel.y);
    if (gy != null && pos.y <= gy + 0.05) {
      pos.y = gy;
      if (!wasGrounded && vel.y < -2) {
        squash = 0.65;
        stretch = 1.2;
        justLanded = true;
      } else if (!wasGrounded) {
        squash = 0.82;
        stretch = 1.08;
        justLanded = true;
      }
      vel.y = 0;
      grounded = true;
      coyote = L.COYOTE_TIME;
    } else {
      grounded = false;
      coyote = Math.max(0, coyote - dt);
    }

    const moving = Math.hypot(vel.x, vel.z) > 0.5;
    const speedN = Math.min(1, Math.hypot(vel.x, vel.z) / L.MOVE_SPEED);

    if (root) {
      root.position.set(pos.x, pos.y, pos.z);
      // yaw on root Y only — lean handled in animateVisual via rotation.x/z
      root.rotation.y = yaw;
      animateVisual(dt, moving, speedN);
    }

    // dash trail particles
    if (dashTimer > 0) {
      trailAccum += dt;
      if (trailAccum > 0.03) {
        trailAccum = 0;
        if (typeof FX !== "undefined") FX.dashTrail(pos.x, pos.y, pos.z, yaw);
      }
    } else {
      trailAccum = 0;
    }

    return { pos, vel, grounded, yaw, dashed: dashTimer > 0, moving, speedN };
  }

  return {
    buildMesh,
    spawn,
    update,
    getPos,
    getYaw,
    getCamYaw,
    getMesh,
    getVel,
    isGrounded,
    isDashing,
    consumeLanded,
    consumeJumped,
    consumeDashed,
  };
})();
