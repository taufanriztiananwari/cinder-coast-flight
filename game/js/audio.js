// audio.js — synthesized sound for Cinder Coast Flight: piston engine whose
// note follows the throttle, wind rush with airspeed, ring chimes, stall
// horn and landing thumps. WebAudio only; nothing is loaded from disk.
(function (global) {
  'use strict';
  let ctx = null, master = null, engineOsc = null, engineGain = null;
  let windGain = null, muted = false;

  function ensureAudio() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch set by throttle.
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
    const sub = ctx.createOscillator(); sub.type = 'square';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520; filter.Q.value = 2.2;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter); sub.connect(filter);
    filter.connect(engineGain); engineGain.connect(master);
    engineOsc.frequency.value = 62; sub.frequency.value = 31;
    engineOsc.start(); sub.start();
    engineOsc._sub = sub; engineOsc._filter = filter;
    // Wind: looping filtered noise, gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 900; band.Q.value = 0.55;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(band); band.connect(windGain); windGain.connect(master);
    noise.start();
    return true;
  }

  // Called every frame while flying; cheap parameter ramps only.
  function updateFlightSound(state, flying) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const rpm = flying && state.fuel > 0 ? 48 + state.throttle * 96 : 0;
    engineOsc.frequency.setTargetAtTime(Math.max(30, rpm), t, 0.08);
    engineOsc._sub.frequency.setTargetAtTime(Math.max(15, rpm / 2), t, 0.08);
    engineOsc._filter.frequency.setTargetAtTime(320 + state.throttle * 900, t, 0.1);
    engineGain.gain.setTargetAtTime(flying && state.fuel > 0 ? 0.055 + state.throttle * 0.05 : 0, t, 0.12);
    windGain.gain.setTargetAtTime(flying ? Math.min(0.16, state.speed / 700) : 0, t, 0.15);
  }

  function tone(freq, dur, type, gain, when, slideTo) {
    if (!ctx) return;
    const t0 = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain || 0.16, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  function noiseBurst(dur, gain, freq) {
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = freq || 700;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start();
  }

  const sounds = {
    ring(centred) {
      tone(centred ? 1174 : 880, 0.34, 'sine', 0.20);
      tone(centred ? 1760 : 1318, 0.42, 'sine', 0.15, 0.07);
      if (centred) tone(2349, 0.5, 'triangle', 0.10, 0.14);
    },
    stallHorn() { tone(392, 0.22, 'square', 0.055); },
    gear() { noiseBurst(0.16, 0.14, 500); tone(196, 0.18, 'triangle', 0.10, 0.05); },
    thump() { noiseBurst(0.34, 0.34, 260); tone(74, 0.4, 'sine', 0.30, 0, 44); },
    crash() {
      noiseBurst(0.9, 0.5, 900); tone(120, 0.9, 'sawtooth', 0.22, 0, 36);
      noiseBurst(0.5, 0.3, 300);
    },
    fanfare() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.55, 'triangle', 0.18, i * 0.13));
      tone(1318, 0.9, 'sine', 0.14, 0.55);
    },
    click() { tone(740, 0.07, 'triangle', 0.10); },
  };

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.8;
    return muted;
  }

  global.CinderAudio = { ensureAudio, updateFlightSound, sounds, toggleMute,
    isMuted: () => muted };
})(typeof window !== 'undefined' ? window : globalThis);
