"use strict";
/**
 * Level blueprints for Crystal Dash 3D.
 * Pure data — no Three.js. Coordinates are world units.
 *
 * platform: { x, y, z, w, h, d, kind? }
 *   kind: "normal" | "boost" | "ice" | "goal"
 * gem: { x, y, z }
 * ring: { x, y, z, axis?: "x"|"y"|"z" }  — dash boost rings
 * spawn: { x, y, z }
 * portal: { x, y, z }
 */
const Levels = (() => {
  const LEVELS = [
    {
      id: 1,
      name: "Twilight Steps",
      fogColor: 0x1a0a3a,
      ambient: 0x6655aa,
      skyTop: 0x1a0a40,
      skyBottom: 0x050318,
      platforms: [
        { x: 0, y: 0, z: 0, w: 8, h: 1, d: 8 },
        { x: 0, y: 0, z: -12, w: 5, h: 1, d: 5 },
        { x: 4, y: 1, z: -22, w: 5, h: 1, d: 5 },
        { x: -3, y: 2, z: -32, w: 5, h: 1, d: 5 },
        { x: 2, y: 2.5, z: -42, w: 6, h: 1, d: 6 },
        { x: 0, y: 3, z: -54, w: 7, h: 1, d: 7, kind: "goal" },
      ],
      gems: [
        { x: 0, y: 2, z: -12 },
        { x: 4, y: 3, z: -22 },
        { x: -3, y: 4, z: -32 },
        { x: 2, y: 4.5, z: -42 },
        { x: -1.5, y: 5, z: -50 },
      ],
      rings: [
        { x: 0, y: 2.5, z: -17 },
      ],
      spawn: { x: 0, y: 2, z: 2 },
      portal: { x: 0, y: 5, z: -54 },
    },
    {
      id: 2,
      name: "Aurora Spire",
      fogColor: 0x0a1a3a,
      ambient: 0x4488cc,
      skyTop: 0x0a2040,
      skyBottom: 0x030818,
      platforms: [
        { x: 0, y: 0, z: 0, w: 7, h: 1, d: 7 },
        { x: 6, y: 1, z: -10, w: 4, h: 1, d: 4 },
        { x: 12, y: 2.5, z: -18, w: 4, h: 1, d: 4 },
        { x: 6, y: 4, z: -28, w: 4.5, h: 1, d: 4.5 },
        { x: -2, y: 5, z: -36, w: 4, h: 1, d: 4 },
        { x: -8, y: 6.5, z: -46, w: 5, h: 1, d: 5 },
        { x: -2, y: 8, z: -58, w: 4, h: 1, d: 4 },
        { x: 4, y: 9, z: -70, w: 6, h: 1, d: 6, kind: "goal" },
      ],
      gems: [
        { x: 6, y: 3, z: -10 },
        { x: 12, y: 4.5, z: -18 },
        { x: 6, y: 6, z: -28 },
        { x: -2, y: 7, z: -36 },
        { x: -8, y: 8.5, z: -46 },
        { x: -2, y: 10, z: -58 },
        { x: 4, y: 11, z: -66 },
      ],
      rings: [
        { x: 9, y: 4, z: -14 },
        { x: 2, y: 6.5, z: -32 },
      ],
      spawn: { x: 0, y: 2, z: 2 },
      portal: { x: 4, y: 11, z: -70 },
    },
    {
      id: 3,
      name: "Void Garden",
      fogColor: 0x2a0a2a,
      ambient: 0xaa55cc,
      skyTop: 0x2a0a30,
      skyBottom: 0x0a0210,
      platforms: [
        { x: 0, y: 0, z: 0, w: 6, h: 1, d: 6 },
        { x: -7, y: 1.5, z: -9, w: 3.5, h: 1, d: 3.5 },
        { x: 0, y: 3, z: -18, w: 3.5, h: 1, d: 3.5 },
        { x: 8, y: 4.5, z: -26, w: 3.5, h: 1, d: 3.5 },
        { x: 14, y: 6, z: -36, w: 3.2, h: 1, d: 3.2 },
        { x: 8, y: 7.5, z: -46, w: 3.5, h: 1, d: 3.5 },
        { x: 0, y: 9, z: -54, w: 3.5, h: 1, d: 3.5 },
        { x: -8, y: 10.5, z: -64, w: 3.5, h: 1, d: 3.5 },
        { x: 0, y: 12, z: -76, w: 7, h: 1, d: 7, kind: "goal" },
      ],
      gems: [
        { x: -7, y: 3.5, z: -9 },
        { x: 0, y: 5, z: -18 },
        { x: 8, y: 6.5, z: -26 },
        { x: 14, y: 8, z: -36 },
        { x: 8, y: 9.5, z: -46 },
        { x: 0, y: 11, z: -54 },
        { x: -8, y: 12.5, z: -64 },
        { x: -2, y: 14, z: -72 },
        { x: 2, y: 14, z: -74 },
      ],
      rings: [
        { x: -3.5, y: 3.5, z: -13.5 },
        { x: 11, y: 6.5, z: -31 },
        { x: -4, y: 11, z: -59 },
      ],
      spawn: { x: 0, y: 2, z: 1.5 },
      portal: { x: 0, y: 14.5, z: -76 },
    },
  ];

  function get(index) {
    const i = Math.max(0, Math.min(LEVELS.length - 1, index));
    // deep-ish clone so runtime mutation (collected gems) doesn't stick
    return JSON.parse(JSON.stringify(LEVELS[i]));
  }

  function count() {
    return LEVELS.length;
  }

  return { get, count, LEVELS };
})();

// Node / pytest-friendly export when required
if (typeof module !== "undefined" && module.exports) {
  module.exports = Levels;
}
