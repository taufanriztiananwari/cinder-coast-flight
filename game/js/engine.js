// engine.js — pure flight model and mission rules for Cinder Coast Flight.
// No DOM and no rendering: stepFlight(state, input, dt) advances the sortie,
// so Node QA can fly thousands of simulated sorties through the same code.
(function (global) {
  'use strict';
  const W = global.CinderWorld ||
    (typeof require !== 'undefined' ? require('./world.js') : null);
  const clamp = W.clamp;

  // Three sorties: more rings, tighter fuel, stronger crosswind each time.
  const LEVELS = [
    { name: 'Sortie 1 · Harbour Circuit', rings: 6, fuel: 100, wind: 2.2,
      gust: 0.5, par: 300, brief: 'Thread 6 rings, then land at Emberfield.' },
    { name: 'Sortie 2 · Cinder Shoulder', rings: 8, fuel: 88, wind: 4.5,
      gust: 1.0, par: 420, brief: '8 rings in a freshening crosswind. Mind the fuel.' },
    { name: 'Sortie 3 · Dusk Grand Tour', rings: 10, fuel: 76, wind: 6.5,
      gust: 1.6, par: 540, brief: 'The full 10-ring tour at dusk. Land it gently.' },
  ];
  const STALL_SPEED = 27;      // m/s, below this the wing gives up
  const MAX_SPEED = 118;       // m/s, about 425 km/h flat out
  const RING_POINTS = 500;

  function newSortie(levelIndex) {
    const level = LEVELS[clamp(levelIndex, 0, LEVELS.length - 1)];
    return {
      level: levelIndex, phase: 'flying', // flying | landed | crashed
      x: -1250, y: 175, z: 620,          // airborne west of Emberfield
      heading: Math.PI / 2, pitch: 0.02, roll: 0,
      speed: 56, throttle: 0.62, vspeed: 0,
      fuel: level.fuel, hull: 100, gear: true, flaps: false, brake: false,
      ring: 0, ringsTotal: level.rings, score: 0, time: 0,
      stall: false, warning: '', message: level.brief, messageT: 6,
      landingGrade: '', events: [], windNow: 0, turbulence: 0,
      bestCombo: 0, combo: 0, ringTimes: [], lastRingAt: 0,
    };
  }

  // Wind blows across the course; gusts ride on top, worse near the volcano.
  function windAt(state, level) {
    const t = state.time;
    const base = level.wind;
    const gust = Math.sin(t * 0.7) * 0.6 + Math.sin(t * 1.93 + 1.3) * 0.4;
    const nearCinder = clamp(1 - Math.hypot(state.x + 1150, state.z + 450) / 1300, 0, 1);
    return { cross: base + gust * level.gust * 2.2,
      lift: gust * level.gust * (1.2 + nearCinder * 2.6), nearCinder };
  }

  // One physics step. input: {pitch -1..1, roll -1..1, throttleDelta, brake}
  function stepFlight(state, input, dt) {
    if (state.phase !== 'flying') return state;
    const level = LEVELS[state.level];
    state.events.length = 0;
    state.time += dt;
    if (state.messageT > 0) state.messageT -= dt;

    // Throttle, fuel and the engine's push against drag and gravity.
    state.throttle = clamp(state.throttle + (input.throttleDelta || 0) * dt, 0, 1);
    const engineOn = state.fuel > 0;
    if (engineOn) state.fuel = Math.max(0, state.fuel - dt * (0.09 + state.throttle * 0.23));
    const thrust = engineOn ? state.throttle * 13.5 : 0;
    const dragK = 0.00105 + (state.gear ? 0.00035 : 0) + (state.flaps ? 0.0006 : 0)
      + (input.brake ? 0.0022 : 0);
    const accel = thrust - dragK * state.speed * state.speed
      - Math.sin(state.pitch) * 9.81;
    state.speed = clamp(state.speed + accel * dt, 0, MAX_SPEED);

    // Controls bite harder with airspeed; a stalled wing barely answers.
    const authority = clamp((state.speed - 12) / 46, 0.12, 1);
    state.stall = state.speed < STALL_SPEED && state.y > W.terrainHeight(state.x, state.z) + 6;
    const pitchRate = (input.pitch || 0) * 0.62 * authority;
    state.pitch = clamp(state.pitch + pitchRate * dt, -0.72, 0.62);
    if (state.stall) state.pitch = clamp(state.pitch - dt * 0.55, -0.72, 0.62); // nose drops
    const rollTarget = (input.roll || 0) * 1.05;
    state.roll += (rollTarget - state.roll) * Math.min(1, dt * 3.4 * authority + dt * 0.4);
    // Banked lift turns the nose; the turn tightens with speed discipline.
    state.heading += Math.tan(state.roll) * 9.81 / Math.max(24, state.speed) * dt * 2.1;

    // Velocity: forward along heading/pitch, plus crosswind drift and gusts.
    const wind = windAt(state, level);
    state.windNow = wind.cross;
    state.turbulence = Math.abs(wind.lift);
    const fh = Math.cos(state.pitch) * state.speed;
    let vx = Math.sin(state.heading) * fh + wind.cross * 0.55;
    let vz = -Math.cos(state.heading) * fh + wind.cross * 0.3;
    let vy = Math.sin(state.pitch) * state.speed + wind.lift;
    if (state.stall) vy -= (STALL_SPEED - state.speed) * 0.85; // mushy sink
    state.vspeed = vy;
    state.x += vx * dt; state.z += vz * dt; state.y += vy * dt;
    state.y = Math.min(state.y, 1250);
    // Soft world edge: a firm breeze turns you back toward the archipelago.
    const edge = Math.hypot(state.x, state.z);
    if (edge > 3300) {
      const home = Math.atan2(-state.x, state.z);
      let diff = home - state.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      state.heading += clamp(diff, -dt * 0.5, dt * 0.5);
      state.warning = 'EDGE OF THE CHART — TURNING HOME';
    } else if (state.stall) state.warning = 'STALL — NOSE DOWN, ADD POWER';
    else if (state.fuel <= 0) state.warning = 'FUEL EXHAUSTED — GLIDE TO EMBERFIELD';
    else if (state.fuel < 18) state.warning = 'LOW FUEL';
    else state.warning = '';

    checkRing(state);
    checkGround(state, input);
    return state;
  }

  // Passing through the next ring's disc scores; centre hits pay a bonus.
  function checkRing(state) {
    if (state.ring >= state.ringsTotal) return;
    const ring = W.RINGS[state.ring];
    const dx = state.x - ring.x, dy = state.y - ring.y, dz = state.z - ring.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < ring.r * 0.92) {
      const centred = dist < ring.r * 0.38;
      const split = state.time - state.lastRingAt;
      state.combo = split < 42 ? state.combo + 1 : 1;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      const gained = RING_POINTS + (centred ? 250 : 0) + (state.combo - 1) * 100;
      state.score += gained;
      state.ringTimes.push(split);
      state.lastRingAt = state.time;
      state.ring += 1;
      state.events.push({ type: 'ring', gained, centred, ring: state.ring });
      state.message = state.ring >= state.ringsTotal
        ? 'All rings threaded — land at Emberfield RWY 09'
        : (centred ? 'Dead centre! +' : 'Ring threaded +') + gained;
      state.messageT = 3.2;
    }
  }

  // Touchdown judgement: runway + gear + gentle sink + sane speed = landing,
  // graded butter / firm / hard. Anything else bends the airframe.
  function judgeTouchdown(state) {
    const onStrip = W.onRunway(state.x, state.z, 4);
    const aligned = Math.abs(Math.sin(state.heading)) > 0.86; // roughly E or W
    if (!onStrip) return { ok: false, why: state.y <= 2 ? 'Ditched in the sea' : 'Struck the terrain' };
    if (!aligned) return { ok: false, why: 'Touched down across the runway' };
    if (!state.gear) return { ok: false, why: 'Belly landing — gear was up' };
    if (state.speed > 72) return { ok: false, why: 'Too fast — ran off the strip' };
    if (state.vspeed < -9) return { ok: false, why: 'Slammed in — gear collapsed' };
    const grade = state.vspeed > -2.2 && state.speed < 52 ? 'BUTTER LANDING'
      : state.vspeed > -5 ? 'FIRM LANDING' : 'HARD LANDING';
    const bonus = grade === 'BUTTER LANDING' ? 1500 : grade === 'FIRM LANDING' ? 900 : 450;
    return { ok: true, grade, bonus };
  }

  function checkGround(state) {
    const ground = Math.max(W.terrainHeight(state.x, state.z), 0);
    const gearHeight = state.gear ? 2.4 : 1.2;
    if (state.y > ground + gearHeight) return;
    state.y = ground + gearHeight;
    const verdict = judgeTouchdown(state);
    if (verdict.ok && state.ring >= state.ringsTotal) {
      state.phase = 'landed';
      state.landingGrade = verdict.grade;
      const timeBonus = Math.max(0, Math.round((LEVELS[state.level].par - state.time) * 4));
      const fuelBonus = Math.round(state.fuel) * 6;
      state.score += verdict.bonus + timeBonus + fuelBonus;
      state.events.push({ type: 'landed', grade: verdict.grade,
        bonus: verdict.bonus, timeBonus, fuelBonus });
    } else if (verdict.ok) {
      // A practice touchdown mid-course: roll, refuel a splash, take off again.
      state.speed = Math.max(0, state.speed - 14);
      state.pitch = Math.max(state.pitch, 0.04);
      state.y = ground + gearHeight + 0.5;
      state.message = 'Touch-and-go at Emberfield — rings still waiting';
      state.messageT = 3;
      state.events.push({ type: 'touchgo' });
    } else {
      state.phase = 'crashed';
      state.hull = 0;
      state.landingGrade = verdict.why;
      state.events.push({ type: 'crashed', why: verdict.why });
    }
  }

  // Distance and bearing to the current objective, for HUD and QA alike.
  function objective(state) {
    if (state.ring < state.ringsTotal) {
      const r = W.RINGS[state.ring];
      return { kind: 'ring', label: 'Ring ' + (state.ring + 1) + ' · ' + r.label,
        x: r.x, y: r.y, z: r.z,
        dist: Math.hypot(state.x - r.x, state.y - r.y, state.z - r.z) };
    }
    return { kind: 'runway', label: 'Land · Emberfield RWY 09',
      x: W.RUNWAY.cx, y: W.RUNWAY.elev, z: W.RUNWAY.cz,
      dist: Math.hypot(state.x - W.RUNWAY.cx, state.z - W.RUNWAY.cz) };
  }
  function headingDeg(state) {
    let d = state.heading * 180 / Math.PI;
    d = ((d % 360) + 360) % 360;
    return d;
  }
  function formatTime(seconds) {
    const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
    return m + ':' + String(s).padStart(2, '0');
  }

  const api = { LEVELS, STALL_SPEED, MAX_SPEED, RING_POINTS, newSortie,
    stepFlight, judgeTouchdown, objective, headingDeg, formatTime, windAt };
  global.CinderEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
