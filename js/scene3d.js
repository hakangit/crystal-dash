"use strict";
/**
 * Three.js renderer + camera with juice (FOV punch, shake, look-ahead).
 */
const Scene3D = (() => {
  let renderer, scene, camera, canvas;
  let stars = null;
  let clock = null;

  // camera juice
  let fovBase = 60;
  let fovPunch = 0;
  let shakeAmp = 0;
  let shakeTime = 0;
  let lookAhead = 0;

  function init(canvasEl) {
    canvas = canvasEl;
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07061a);
    scene.fog = new THREE.FogExp2(0x1a0a3a, 0.018);

    camera = new THREE.PerspectiveCamera(
      fovBase,
      window.innerWidth / window.innerHeight,
      0.1,
      400
    );
    camera.position.set(0, 6, 12);

    const amb = new THREE.AmbientLight(0x6655aa, 0.55);
    amb.name = "ambient";
    scene.add(amb);

    const hemi = new THREE.HemisphereLight(0x88aaff, 0x221133, 0.55);
    hemi.name = "hemi";
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe0ff, 1.15);
    key.position.set(8, 18, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 80;
    key.shadow.camera.left = -30;
    key.shadow.camera.right = 30;
    key.shadow.camera.top = 30;
    key.shadow.camera.bottom = -30;
    key.name = "key";
    scene.add(key);

    const rim = new THREE.PointLight(0x5ef0d8, 1.25, 60);
    rim.position.set(-6, 8, -10);
    rim.name = "rim";
    scene.add(rim);

    makeStars();
    clock = new THREE.Clock();

    window.addEventListener("resize", onResize);
    onResize();

    return { renderer, scene, camera };
  }

  function makeStars() {
    if (stars) {
      scene.remove(stars);
      stars.geometry.dispose();
      stars.material.dispose();
    }
    const count = 1100;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const cA = new THREE.Color(0xffffff);
    const cB = new THREE.Color(0xc77dff);
    const cC = new THREE.Color(0x5ef0d8);
    for (let i = 0; i < count; i++) {
      const r = 80 + Math.random() * 140;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.6 + 20;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 40;
      const pick = Math.random();
      const col = pick > 0.85 ? cB : pick > 0.7 ? cC : cA;
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.48,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      vertexColors: true,
    });
    stars = new THREE.Points(geo, mat);
    stars.name = "stars";
    scene.add(stars);
  }

  function applyLevelTheme(level) {
    if (!scene) return;
    const fogCol = level.fogColor != null ? level.fogColor : 0x1a0a3a;
    scene.fog.color.setHex(fogCol);
    scene.background = new THREE.Color(
      level.skyBottom != null ? level.skyBottom : 0x050318
    );
    const amb = scene.getObjectByName("ambient");
    if (amb && level.ambient != null) amb.color.setHex(level.ambient);
  }

  function onResize() {
    if (!renderer || !camera) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  function punchFov(amount) {
    fovPunch = Math.max(fovPunch, amount);
  }

  function shake(amount) {
    shakeAmp = Math.max(shakeAmp, amount);
    shakeTime = 0.25;
  }

  function followPlayer(playerPos, facingYaw, dt, opts) {
    opts = opts || {};
    const speedN = opts.speedN || 0;
    const dashing = !!opts.dashing;

    // look-ahead in facing direction when moving/dashing
    const targetLook = dashing ? 2.2 : speedN * 1.4;
    lookAhead += (targetLook - lookAhead) * Math.min(1, 4 * dt);

    const dist = dashing ? 9.2 : 8.5;
    const height = dashing ? 3.8 : 4.2;
    const lookHeight = 1.2;

    const fx = Math.sin(facingYaw);
    const fz = Math.cos(facingYaw);

    const targetX = playerPos.x - fx * dist + fx * lookAhead * 0.15;
    const targetZ = playerPos.z - fz * dist + fz * lookAhead * 0.15;
    const targetY = playerPos.y + height;
    const k = 1 - Math.exp(-(dashing ? 8 : 6) * dt);
    camera.position.x += (targetX - camera.position.x) * k;
    camera.position.y += (targetY - camera.position.y) * k;
    camera.position.z += (targetZ - camera.position.z) * k;

    // FOV juice
    if (dashing) fovPunch = Math.max(fovPunch, 8);
    fovPunch *= Math.exp(-6 * dt);
    camera.fov = fovBase + fovPunch;
    camera.updateProjectionMatrix();

    // screen shake decay
    if (shakeTime > 0) {
      shakeTime -= dt;
      shakeAmp *= Math.exp(-10 * dt);
    } else {
      shakeAmp = 0;
    }
    const sx = (Math.random() - 0.5) * shakeAmp;
    const sy = (Math.random() - 0.5) * shakeAmp;

    const lookX = playerPos.x + fx * lookAhead + sx;
    const lookY = playerPos.y + lookHeight + sy;
    const lookZ = playerPos.z + fz * lookAhead;
    camera.lookAt(lookX, lookY, lookZ);
  }

  function snapCamera(playerPos, facingYaw) {
    const dist = 8.5;
    const height = 4.2;
    camera.position.set(
      playerPos.x - Math.sin(facingYaw) * dist,
      playerPos.y + height,
      playerPos.z - Math.cos(facingYaw) * dist
    );
    camera.lookAt(playerPos.x, playerPos.y + 1.2, playerPos.z);
    camera.fov = fovBase;
    fovPunch = 0;
    shakeAmp = 0;
    lookAhead = 0;
    camera.updateProjectionMatrix();
  }

  function render() {
    if (stars) {
      stars.rotation.y += 0.00035;
      stars.rotation.x = Math.sin(performance.now() * 0.00005) * 0.02;
    }
    renderer.render(scene, camera);
  }

  function getDelta() {
    return Math.min(0.05, clock.getDelta());
  }

  function getScene() { return scene; }
  function getCamera() { return camera; }
  function getRenderer() { return renderer; }

  function disposeWorldGroup(g) {
    if (!g) return;
    g.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    scene.remove(g);
  }

  return {
    init,
    applyLevelTheme,
    followPlayer,
    snapCamera,
    punchFov,
    shake,
    render,
    getDelta,
    getScene,
    getCamera,
    getRenderer,
    disposeWorldGroup,
  };
})();
