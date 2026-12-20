// shots.js — deterministic screenshot poses for Cinder Coast Flight.
// ?shot=cover|rings|cockpit|landing freezes a real sortie at a composed
// moment (fixed time, fixed state) so the four dossier screenshots are
// stable, honest renders of the running game.
(function (global) {
  'use strict';
  const E = global.CinderEngine;

  function pose(name) {
    const state = E.newSortie(name === 'landing' ? 0 : 2);
    state.ringsTotal = 10;
    if (name === 'cover') {
      // Dawn departure: eastbound over Emberfield, runway below-left,
      // harbour town ahead, first gold ring on the nose, sun rising.
      Object.assign(state, { x: -980, y: 168, z: 700, heading: Math.PI / 2 - 0.10,
        pitch: 0.045, roll: -0.16, speed: 58, throttle: 0.68, fuel: 94,
        ring: 0, score: 0, time: 24, messageT: 0, warning: '' });
      return { state, mode: 'chase', screen: 'title', time: 24 };
    }
    if (name === 'rings') {
      // Banking through the Gullspire ring with the island and town below.
      Object.assign(state, { x: 880, y: 214, z: -40, heading: 0.62,
        pitch: 0.06, roll: 0.52, speed: 64, throttle: 0.74, fuel: 71,
        ring: 1, score: 1750, time: 96, combo: 2, messageT: 2.4,
        message: 'Dead centre! +750 — Ring 2 · Gullspire Climb', warning: '' });
      state.vspeed = 3.8;
      return { state, mode: 'chase', screen: 'flying', time: 96 };
    }
    if (name === 'cockpit') {
      // On final to RWY 09: runway and PAPI ahead, six-pack lit, gear down.
      Object.assign(state, { x: -1020, y: 92, z: 622, heading: Math.PI / 2,
        pitch: -0.055, roll: 0.03, speed: 44, throttle: 0.34, fuel: 38,
        ring: 10, ringsTotal: 10, score: 6850, time: 431, gear: true,
        flaps: true, messageT: 2.4,
        message: 'All rings threaded — land at Emberfield RWY 09', warning: '' });
      state.vspeed = -2.4;
      return { state, mode: 'cockpit', screen: 'flying', time: 431 };
    }
    // landing: butter touchdown roll-out at dawn, victory panel over it.
    Object.assign(state, { x: -430, y: 24.4, z: 620, heading: Math.PI / 2,
      pitch: 0.015, roll: 0, speed: 31, throttle: 0.08, fuel: 34,
      ring: 6, ringsTotal: 6, score: 8420, time: 286, gear: true,
      phase: 'landed', landingGrade: 'BUTTER LANDING', messageT: 0, warning: '' });
    state.vspeed = -0.6;
    return { state, mode: 'chase', screen: 'victory', time: 286,
      result: { grade: 'BUTTER LANDING', bonus: 1500, timeBonus: 56, fuelBonus: 204 } };
  }

  global.CinderShots = { pose };
})(typeof window !== 'undefined' ? window : globalThis);
