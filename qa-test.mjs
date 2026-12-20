// qa-test.mjs — Node QA for Cinder Coast Flight: unit checks on the pure
// flight model plus autopilot sorties flown through the real engine.
// Run: node qa-test.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.CinderWorld = require('./game/js/world.js');
const W = globalThis.CinderWorld;
const E = require('./game/js/engine.js');

let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log('  ok  ' + name + (detail ? ' — ' + detail : '')); }
  else { fail++; console.log('FAIL  ' + name + (detail ? ' — ' + detail : '')); }
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// --- World sanity -----------------------------------------------------------
check('runway bench is flat at field elevation',
  Math.abs(W.terrainHeight(W.RUNWAY.cx, W.RUNWAY.cz) - W.RUNWAY.elev) < 0.01);
check('Mount Cinder rises over 280 m', W.terrainHeight(-1150, -450) > 280,
  Math.round(W.terrainHeight(-1150, -450)) + ' m');
check('open sea is below zero', W.terrainHeight(0, -3200) < 0);
check('town, trees, boats and clouds are populated',
  W.TOWN.houses.length > 30 && W.TOWN.trees.length > 200 &&
  W.TOWN.boats.length > 5 && W.CLOUDS.length === 46,
  W.TOWN.houses.length + ' houses, ' + W.TOWN.trees.length + ' trees');
check('every ring centre is clear of terrain',
  W.RINGS.every((r) => r.y > W.terrainHeight(r.x, r.z) + 40));

// --- Flight model units -----------------------------------------------------
{
  const s = E.newSortie(0);
  const x0 = s.x;
  for (let i = 0; i < 600; i++) E.stepFlight(s, { pitch: 0, roll: 0, throttleDelta: 0 }, 1 / 60);
  check('cruise flight moves east and burns fuel', s.x > x0 + 400 && s.fuel < 100,
    'x +' + Math.round(s.x - x0) + ' m, fuel ' + s.fuel.toFixed(1));
}
{
  const s = E.newSortie(0);
  s.speed = 20; s.pitch = 0.4; s.throttle = 0;
  for (let i = 0; i < 120; i++) E.stepFlight(s, { pitch: 1, roll: 0, throttleDelta: 0 }, 1 / 60);
  check('slow flight stalls and the nose drops', s.stall || s.pitch < 0.4,
    'pitch ' + s.pitch.toFixed(2) + ', vspeed ' + s.vspeed.toFixed(1));
}
{
  const s = E.newSortie(0);
  const h0 = s.heading;
  for (let i = 0; i < 300; i++) E.stepFlight(s, { pitch: 0, roll: 1, throttleDelta: 0 }, 1 / 60);
  check('banking turns the aircraft', Math.abs(angleDiff(s.heading, h0)) > 0.5,
    'heading change ' + angleDiff(s.heading, h0).toFixed(2) + ' rad');
}
{
  const s = E.newSortie(0);
  s.fuel = 0.01; s.throttle = 1;
  for (let i = 0; i < 60 * 20; i++) E.stepFlight(s, { pitch: -0.2, roll: 0, throttleDelta: 0 }, 1 / 60);
  check('fuel exhaustion kills thrust but the glider flies on',
    s.fuel === 0 && s.speed > 15 && s.warning.includes('FUEL'),
    'speed ' + s.speed.toFixed(0) + ' m/s');
}
{
  // Ring capture, centre bonus and combo.
  const s = E.newSortie(0);
  const ring = W.RINGS[0];
  Object.assign(s, { x: ring.x, y: ring.y, z: ring.z, time: 30, lastRingAt: 0 });
  E.stepFlight(s, { pitch: 0, roll: 0, throttleDelta: 0 }, 1 / 60);
  check('dead-centre ring pays 500 + 250', s.ring === 1 && s.score === 750,
    'score ' + s.score);
}

// --- Touchdown judgement matrix ---------------------------------------------
function touchdown(overrides) {
  const s = E.newSortie(0);
  Object.assign(s, { x: W.RUNWAY.cx, z: W.RUNWAY.cz, y: W.RUNWAY.elev + 2.4,
    heading: Math.PI / 2, speed: 44, vspeed: -1.4, gear: true,
    ring: s.ringsTotal }, overrides);
  return E.judgeTouchdown(s);
}
check('gentle aligned touchdown is a butter landing',
  touchdown({}).grade === 'BUTTER LANDING');
check('firm sink is a firm landing', touchdown({ vspeed: -4 }).grade === 'FIRM LANDING');
check('gear-up touchdown is refused', !touchdown({ gear: false }).ok);
check('cross-runway touchdown is refused', !touchdown({ heading: 0 }).ok);
check('overspeed touchdown is refused', !touchdown({ speed: 90 }).ok);
check('slammed touchdown is refused', !touchdown({ vspeed: -12 }).ok);
check('sea ditching is refused', !touchdown({ x: 0, z: -2000, y: 2 }).ok);

// --- Autopilot sorties through the real engine ------------------------------
// A simple proportional pilot: steer to the objective, hold its altitude,
// manage throttle to a target speed, then fly a stabilised final approach.
function flyAutopilot(level, maxSeconds) {
  const s = E.newSortie(level);
  let phase = 'rings';
  for (let t = 0; t < maxSeconds * 30 && s.phase === 'flying'; t++) {
    const dt = 1 / 30;
    let tx, ty, tz, targetSpeed = 62;
    if (s.ring < s.ringsTotal) {
      const r = W.RINGS[s.ring];
      tx = r.x; ty = r.y; tz = r.z;
    } else if (phase === 'rings') {
      phase = 'approach';
      tx = -1950; ty = 230; tz = W.RUNWAY.cz; targetSpeed = 52;
    }
    if (phase === 'approach') {
      tx = -1950; ty = 230; tz = W.RUNWAY.cz; targetSpeed = 52;
      const aligned = Math.abs(angleDiff(s.heading, Math.PI / 2)) < 0.55;
      if (Math.hypot(s.x - tx, s.z - tz) < 340 && aligned &&
          Math.abs(s.z - W.RUNWAY.cz) < 240) phase = 'final';
    } else if (phase === 'final') {
      s.gear = true; s.flaps = true;
      tx = s.x + 520; tz = W.RUNWAY.cz; // lookahead point keeps cross-track honest
      const distToStrip = Math.max(0, (W.RUNWAY.cx - 200) - s.x);
      ty = W.RUNWAY.elev + 0.8 + distToStrip * 0.115;
      targetSpeed = 43;
    }
    if (phase !== 'final') ty = Math.max(ty, W.terrainHeight(s.x, s.z) + 110);
    const desiredHeading = Math.atan2(tx - s.x, -(tz - s.z));
    const diff = angleDiff(desiredHeading, s.heading);
    const roll = clamp(diff * 1.35, -1, 1);
    let desiredPitch = clamp((ty - s.y) / 260, -0.34, 0.34);
    if (s.speed < 40) desiredPitch = Math.min(desiredPitch, -0.08);
    if (phase === 'final') desiredPitch = clamp((ty - s.y) / 160, -0.16, 0.12);
    const pitch = clamp((desiredPitch - s.pitch) * 3.2, -1, 1);
    const throttleDelta = clamp((targetSpeed - s.speed) * 0.06, -0.8, 0.8);
    E.stepFlight(s, { pitch, roll, throttleDelta, brake: phase === 'final' && s.speed > 50 }, dt);
  }
  return s;
}
for (const level of [0, 1, 2]) {
  const s = flyAutopilot(level, 1500);
  check('autopilot completes sortie ' + (level + 1),
    s.phase === 'landed' && s.ring === s.ringsTotal,
    s.phase + ', rings ' + s.ring + '/' + s.ringsTotal + ', score ' + s.score +
    ', time ' + E.formatTime(s.time) + ', fuel ' + Math.round(s.fuel) +
    '%, ' + (s.landingGrade || ''));
}

// --- Determinism: identical inputs, identical sortie -------------------------
{
  const run = () => {
    const s = E.newSortie(1);
    for (let i = 0; i < 3600; i++) {
      E.stepFlight(s, { pitch: Math.sin(i / 300) * 0.4,
        roll: Math.cos(i / 420) * 0.6, throttleDelta: 0 }, 1 / 60);
    }
    return [s.x, s.y, s.z, s.score, s.fuel].map((v) => v.toFixed(6)).join(',');
  };
  check('flight model is deterministic', run() === run());
}

// --- Static scan: the game must not reach the network -----------------------
{
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = dir + '/' + name;
      if (statSync(path).isDirectory()) walk(path); else files.push(path);
    }
  };
  walk('game');
  let bad = 0, bytes = 0;
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    bytes += Buffer.byteLength(text);
    if (/https?:|fetch\s*\(|WebSocket|@import|url\s*\(/.test(text)) {
      bad++; console.log('  network reference in ' + file);
    }
  }
  check('game/ has 0 network references', bad === 0,
    files.length + ' files, ' + bytes + ' source bytes');
  check('source text under the 163840-byte dossier cap', bytes < 163840);
}

console.log('\n' + pass + ' pass / ' + fail + ' fail');
process.exit(fail ? 1 : 0);
