// world.js — the Cinder Coast archipelago: deterministic island heightfield,
// the Emberfield runway, the ring course, harbour town, lighthouse and clouds.
// Pure data + maths, no DOM, so Node QA can import the same world the game flies.
(function (global) {
  'use strict';

  // Seeded PRNG (mulberry32) so every pilot and every screenshot sees one coast.
  function makeRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  // Island peaks: x, z in metres (x east, z south), height, radius, kind.
  // Kind drives colour: green hills, cinder volcano, pale sand cay.
  const PEAKS = [
    { x: -350, z: 250, h: 150, r: 1500, kind: 'green', name: 'Emberfield Isle' },
    { x: -1150, z: -450, h: 330, r: 1050, kind: 'cinder', name: 'Mount Cinder' },
    { x: 1250, z: -950, h: 215, r: 950, kind: 'green', name: 'Gullspire' },
    { x: 1750, z: 650, h: 130, r: 820, kind: 'green', name: 'Tern Holm' },
    { x: -1750, z: 1250, h: 175, r: 900, kind: 'green', name: 'Saltmarsh Isle' },
    { x: 350, z: 1850, h: 95, r: 760, kind: 'sand', name: 'Pale Cay' },
    { x: -450, z: -1850, h: 150, r: 850, kind: 'green', name: 'Northwatch' },
    { x: 2250, z: -1750, h: 260, r: 900, kind: 'cinder', name: 'Ashen Sister' },
    { x: -2450, z: -1250, h: 120, r: 700, kind: 'sand', name: 'West Spit' },
    { x: 650, z: -350, h: 70, r: 520, kind: 'green', name: 'Lantern Rock' },
  ];

  // Emberfield runway: a flat strip on the main island, heading east (090).
  const RUNWAY = {
    cx: -250, cz: 620, elev: 22, length: 620, width: 46, heading: Math.PI / 2,
    name: 'Emberfield RWY 09/27',
  };
  // Local runway axes: u along the strip (east), v across it (south).
  function runwayLocal(x, z) {
    const dx = x - RUNWAY.cx, dz = z - RUNWAY.cz;
    return { u: dx, v: dz }; // heading is due east, so axes stay axis-aligned
  }
  function onRunway(x, z, margin) {
    const m = margin || 0, p = runwayLocal(x, z);
    return Math.abs(p.u) <= RUNWAY.length / 2 + m && Math.abs(p.v) <= RUNWAY.width / 2 + m;
  }

  // Gentle deterministic relief so slopes are not billiard-smooth.
  function relief(x, z) {
    return Math.sin(x * 0.0041 + z * 0.0017) * 9
      + Math.sin(x * 0.0013 - z * 0.0037) * 13
      + Math.sin((x + z) * 0.0091) * 3.5;
  }

  // Terrain height in metres; sea level is 0, the seabed falls to -26.
  function terrainHeight(x, z) {
    let h = -26;
    for (const p of PEAKS) {
      const dx = x - p.x, dz = z - p.z;
      const d2 = (dx * dx + dz * dz) / (p.r * p.r);
      if (d2 < 4) h = Math.max(h, -14 + (p.h + 14) * Math.exp(-d2 * 2.7));
    }
    if (h > 2) h += relief(x, z) * clamp(h / 90, 0, 1);
    // Flatten a generous apron around the runway so Emberfield sits on a bench.
    const p = runwayLocal(x, z);
    const du = Math.max(0, Math.abs(p.u) - RUNWAY.length / 2 - 90);
    const dv = Math.max(0, Math.abs(p.v) - RUNWAY.width / 2 - 120);
    const d = Math.hypot(du, dv);
    if (d < 340) h = lerp(RUNWAY.elev, h, smooth(d / 340));
    return h;
  }
  function terrainKind(x, z, h) {
    let best = null, bestScore = -1;
    for (const p of PEAKS) {
      const d = Math.hypot(x - p.x, z - p.z) / p.r;
      const score = p.h * Math.exp(-d * d * 2.7);
      if (score > bestScore) { bestScore = score; best = p; }
    }
    if (h < 1.5) return 'sea';
    if (h < 6) return 'sand';
    if (best && best.kind === 'cinder' && h > 120) return 'cinder';
    if (best && best.kind === 'sand' && h < 45) return 'sand';
    if (h > 235) return 'snow';
    if (h > 150) return 'rock';
    return 'green';
  }

  // The ring course: a sightseeing circuit of the archipelago that ends with
  // a straight-in approach to Emberfield. y is centre altitude, r the radius.
  const RINGS = [
    { x: 420, y: 150, z: 430, r: 34, label: 'Harbour Gate' },
    { x: 1050, y: 205, z: -180, r: 32, label: 'Gullspire Climb' },
    { x: 1420, y: 300, z: -880, r: 30, label: 'Over Gullspire' },
    { x: 620, y: 255, z: -1420, r: 30, label: 'Northwatch Turn' },
    { x: -420, y: 330, z: -1500, r: 30, label: 'High Coast' },
    { x: -1180, y: 430, z: -620, r: 32, label: 'Cinder Shoulder' },
    { x: -1520, y: 250, z: 420, r: 30, label: 'Saltmarsh Dive' },
    { x: -820, y: 150, z: 1080, r: 30, label: 'Pale Cay Sweep' },
    { x: 80, y: 120, z: 1180, r: 30, label: 'Town Flypast' },
    { x: 760, y: 105, z: 760, r: 28, label: 'Finals Gate' },
  ];
  // Each ring faces the previous point, so flying the course threads them.
  RINGS.forEach((ring, i) => {
    const prev = i === 0 ? { x: -250, z: 620 } : RINGS[i - 1];
    ring.heading = Math.atan2(ring.x - prev.x, -(ring.z - prev.z));
  });

  // Harbour town: lit houses along the shore south of the runway, a tower,
  // a lighthouse on Lantern Rock, wind turbines and moored boats.
  function buildTown() {
    const rng = makeRng(20261220), houses = [];
    for (let i = 0; i < 78; i++) {
      const x = -820 + rng() * 1100, z = 740 + rng() * 380;
      const h = terrainHeight(x, z);
      if (h < 3 || h > 60 || onRunway(x, z, 60)) continue;
      houses.push({ x, z, y: h, w: 14 + rng() * 16, d: 12 + rng() * 14,
        hgt: 9 + rng() * 17, rot: (rng() - 0.5) * 0.7, warm: rng() });
    }
    const trees = [];
    for (let i = 0; i < 900 && trees.length < 340; i++) {
      const x = -2900 + rng() * 5800, z = -2900 + rng() * 5800;
      const h = terrainHeight(x, z);
      if (h < 8 || h > 150 || onRunway(x, z, 40)) continue;
      if (terrainKind(x, z, h) !== 'green') continue;
      trees.push({ x, z, y: h, s: 0.7 + rng() * 0.9, tone: rng() });
    }
    const boats = [];
    for (let i = 0; i < 26; i++) {
      const x = 620 + rng() * 640, z = 1240 + rng() * 330;
      if (terrainHeight(x, z) > -2) continue;
      boats.push({ x, z, rot: rng() * Math.PI * 2, hue: rng() });
    }
    const turbines = [
      { x: -980, z: 90 }, { x: -1080, z: 260 }, { x: 1180, z: -620 },
    ].map((t) => ({ x: t.x, z: t.z, y: terrainHeight(t.x, t.z) }));
    return { houses, trees, boats, turbines,
      lighthouse: { x: 650, z: -350, y: terrainHeight(650, -350) },
      tower: { x: -60, z: 520, y: terrainHeight(-60, 520) } };
  }
  const TOWN = buildTown();

  // Puffy sunset clouds, parked at fixed spots so screenshots are stable.
  const CLOUDS = (() => {
    const rng = makeRng(777), list = [];
    for (let i = 0; i < 46; i++) {
      list.push({ x: -3400 + rng() * 6800, y: 430 + rng() * 330,
        z: -3400 + rng() * 6800, s: 90 + rng() * 190, puffs: 4 + (rng() * 4 | 0),
        seed: rng() * 100 });
    }
    return list;
  })();

  const api = { makeRng, clamp, lerp, smooth, PEAKS, RUNWAY, runwayLocal,
    onRunway, terrainHeight, terrainKind, RINGS, TOWN, CLOUDS };
  global.CinderWorld = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
