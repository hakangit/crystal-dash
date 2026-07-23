"use strict";
/**
 * Three.js renderer + camera setup.
 * Expects global THREE from the CDN script.
 */
const Scene3D = (() => {
  let renderer, scene, camera, canvas;
  let stars = null;
  let clock = null;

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

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07061a);
    scene.fog = new THREE.FogExp2(0x1a0a3a, 0.018);

    camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      400
    );
    camera.position.set(0, 6, 12);

    // lights
    const amb = new THREE.AmbientLight(0x6655aa, 0.55);
    amb.name = "ambient";
    scene.add(amb);

    const hemi = new THREE.HemisphereLight(0x88aaff, 0x221133, 0.55);
    hemi.name = "hemi";
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe0ff, 1.1);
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

    const rim = new THREE.PointLight(0x5ef0d8, 1.2, 60);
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
    const count = 900;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 80 + Math.random() * 120;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.6 + 20;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 40;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.45,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    stars = new THREE.Points(geo, mat);
    stars.name = "stars";
    scene.add(stars);
  }

  function applyLevelTheme(level) {
    if (!scene) return;
    const fogCol = level.fogColor != null ? level.fogColor : 0x1a0a3a;
    scene.fog.color.setHex(fogCol);
    scene.background = new THREE.Color(level.skyBottom != null ? level.skyBottom : 0x050318);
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

  /**
   * Smooth third-person follow behind the player facing.
   */
  function followPlayer(playerPos, facingYaw, dt) {
    const dist = 8.5;
    const height = 4.2;
    const lookHeight = 1.2;
    const targetX = playerPos.x - Math.sin(facingYaw) * dist;
    const targetZ = playerPos.z - Math.cos(facingYaw) * dist;
    const targetY = playerPos.y + height;
    const k = 1 - Math.exp(-6 * dt);
    camera.position.x += (targetX - camera.position.x) * k;
    camera.position.y += (targetY - camera.position.y) * k;
    camera.position.z += (targetZ - camera.position.z) * k;
    camera.lookAt(playerPos.x, playerPos.y + lookHeight, playerPos.z);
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
  }

  function render() {
    if (stars) stars.rotation.y += 0.0004;
    renderer.render(scene, camera);
  }

  function getDelta() {
    return Math.min(0.05, clock.getDelta());
  }

  function getScene() { return scene; }
  function getCamera() { return camera; }
  function getRenderer() { return renderer; }

  function disposeWorldGroup(group) {
    if (!group) return;
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    scene.remove(group);
  }

  return {
    init,
    applyLevelTheme,
    followPlayer,
    snapCamera,
    render,
    getDelta,
    getScene,
    getCamera,
    getRenderer,
    disposeWorldGroup,
  };
})();
