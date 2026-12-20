// main.js — game loop and screens for Cinder Coast Flight: title attract
// flight, the sortie itself, pause / help, and the landing debrief or the
// crash report. Wires engine + renderer + HUD + input + sound together.
(function () {
  'use strict';
  const E = window.CinderEngine, R = window.CinderRender, H = window.CinderHud;
  const A = window.CinderAudio, I = window.CinderInput;
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('overlay');
  const titleEl = document.getElementById('overlay-title');
  const kickerEl = document.getElementById('overlay-kicker');
  const subEl = document.getElementById('overlay-sub');
  const statsEl = document.getElementById('end-stats');
  const startBtn = document.getElementById('start-btn');
  const levelRow = document.getElementById('level-row');

  const params = new URLSearchParams(location.search);
  const shotName = params.get('shot');
  let screen = 'title'; // title | flying | paused | help | victory | crashed
  let levelIndex = 0;
  let mode = 'chase';
  let state = E.newSortie(0);
  let particles = [];
  let clock = 0, lastTs = 0, stallHornT = 0, result = null;
  let unlocked = 1; // sorties unlocked this session

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  }
  addEventListener('resize', resize);
  resize();

  function burst(x, y, z, colour, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, b = (Math.random() - 0.5) * 2;
      particles.push({ x, y, z, colour, life: 1, size: 1.6 + Math.random() * 2.2,
        vx: Math.cos(a) * speed * Math.random(), vy: b * speed * 0.6,
        vz: Math.sin(a) * speed * Math.random() });
    }
  }
  function stepParticles(dt) {
    for (const p of particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vy -= 6 * dt; p.life -= dt * 0.9;
    }
    particles = particles.filter((p) => p.life > 0);
  }

  function showOverlay(kind) {
    overlay.classList.remove('hidden');
    overlay.classList.toggle('centred', kind === 'help' || kind === 'paused' || kind === 'crashed');
    levelRow.style.display = kind === 'title' || kind === 'victory' || kind === 'crashed' ? 'flex' : 'none';
    if (kind === 'title') {
      kickerEl.textContent = 'EMBERFIELD AERO CLUB · DAWN PATROL';
      titleEl.innerHTML = 'CINDER COAST<br>FLIGHT';
      subEl.innerHTML = 'Thread the golden rings over a volcanic archipelago at ' +
        'sunrise, mind your fuel and the crosswind, then grease the landing on ' +
        '<b>Emberfield RWY 09</b>. Chase view or cockpit — your call, pilot.';
      statsEl.innerHTML = '';
      startBtn.innerHTML = '▶ &nbsp;TAKE OFF';
    } else if (kind === 'help') {
      kickerEl.textContent = 'PILOT HANDBOOK';
      titleEl.innerHTML = 'HOW TO FLY';
      subEl.innerHTML = 'Bank with <b>← →</b> to turn, pull <b>↓</b> to climb, ' +
        'push <b>↑</b> to dive — or just move the mouse. <b>Shift/Ctrl</b> or the ' +
        'wheel works the throttle. Fly through the <b>gold ring</b>; dead-centre ' +
        'and quick splits pay bonus. Below ~97 km/h the wing <b>stalls</b>: nose ' +
        'down, add power. For landing: <b>G</b> gear down, <b>F</b> flaps, ' +
        'approach RWY 09 near 160 km/h and sink gently. <b>C</b> swaps chase / ' +
        'cockpit. Fuel is finite — the gauge is not decoration.';
      statsEl.innerHTML = '';
      startBtn.innerHTML = '▶ &nbsp;BACK TO THE SKY';
    } else if (kind === 'paused') {
      kickerEl.textContent = 'HOLDING PATTERN';
      titleEl.innerHTML = 'PAUSED';
      subEl.innerHTML = 'The coast waits. <b>' + E.objective(state).label +
        '</b> is still out there, ' + Math.round(E.objective(state).dist) + ' m away.';
      statsEl.innerHTML = '';
      startBtn.innerHTML = '▶ &nbsp;RESUME';
    } else if (kind === 'victory') {
      kickerEl.textContent = 'SORTIE COMPLETE · ' + E.LEVELS[state.level].name.toUpperCase();
      titleEl.innerHTML = state.landingGrade.replace(' ', '<br>');
      subEl.innerHTML = 'Emberfield tower: “Beautiful arrival, Cinder One. ' +
        'The kettle is on.”';
      statsEl.innerHTML =
        '<span class="big">' + state.score.toLocaleString('en-US') + ' pts</span><br>' +
        'Rings <b>' + state.ring + '/' + state.ringsTotal + '</b> · Time <b>' +
        E.formatTime(state.time) + '</b> · Fuel left <b>' + Math.round(state.fuel) +
        '%</b><br>Landing bonus <b>+' + (result ? result.bonus : 0) +
        '</b> · Time bonus <b>+' + (result ? result.timeBonus : 0) +
        '</b> · Fuel bonus <b>+' + (result ? result.fuelBonus : 0) + '</b>' +
        (state.bestCombo > 1 ? '<br>Best ring combo <b>×' + state.bestCombo + '</b>' : '');
      startBtn.innerHTML = state.level < 2
        ? '▶ &nbsp;NEXT SORTIE' : '▶ &nbsp;FLY IT AGAIN';
    } else if (kind === 'crashed') {
      kickerEl.textContent = 'INCIDENT REPORT · EMBERFIELD TOWER';
      titleEl.innerHTML = 'AIRCRAFT<br>DOWN';
      subEl.innerHTML = '<b>' + state.landingGrade + '.</b> The aero club ' +
        'insurance is… understanding. Walk away, learn, fly again.';
      statsEl.innerHTML =
        '<span class="big">' + state.score.toLocaleString('en-US') + ' pts</span><br>' +
        'Rings threaded <b>' + state.ring + '/' + state.ringsTotal +
        '</b> · Airborne <b>' + E.formatTime(state.time) + '</b>';
      startBtn.innerHTML = '▶ &nbsp;TRY AGAIN';
    }
  }
  function hideOverlay() { overlay.classList.add('hidden'); }

  function startSortie(index) {
    levelIndex = Math.max(0, Math.min(2, index));
    state = E.newSortie(levelIndex);
    particles = []; result = null;
    screen = 'flying';
    hideOverlay();
    A.ensureAudio(); A.sounds.click();
    document.querySelectorAll('.level-btn').forEach((btn) => {
      btn.classList.toggle('selected', Number(btn.dataset.level) === levelIndex);
    });
  }

  function handleEvents() {
    for (const ev of state.events) {
      if (ev.type === 'ring') {
        A.sounds.ring(ev.centred);
        const ring = window.CinderWorld.RINGS[ev.ring - 1];
        burst(ring.x, ring.y, ring.z, ev.centred ? '#ffd76a' : '#6ee7ff', 42, 26);
      } else if (ev.type === 'landed') {
        result = ev; screen = 'victory';
        unlocked = Math.max(unlocked, Math.min(3, state.level + 2));
        A.sounds.thump(); setTimeout(() => A.sounds.fanfare(), 260);
        burst(state.x, state.y + 3, state.z, '#ffe9b8', 30, 14);
        showOverlay('victory');
      } else if (ev.type === 'crashed') {
        screen = 'crashed';
        A.sounds.crash();
        burst(state.x, state.y + 4, state.z, '#ff8a4d', 70, 34);
        burst(state.x, state.y + 6, state.z, '#4a4a52', 46, 20);
        showOverlay('crashed');
      } else if (ev.type === 'touchgo') {
        A.sounds.thump();
      }
    }
  }

  function onAction(action) {
    if (action === 'camera') {
      mode = mode === 'chase' ? 'cockpit' : 'chase';
      A.ensureAudio(); A.sounds.click();
    } else if (action === 'gear' && screen === 'flying') {
      state.gear = !state.gear;
      state.message = state.gear ? 'Gear down — three greens' : 'Gear up — cleaner, faster';
      state.messageT = 2.2; A.sounds.gear();
    } else if (action === 'flaps' && screen === 'flying') {
      state.flaps = !state.flaps;
      state.message = state.flaps ? 'Flaps down — slower, steadier approach' : 'Flaps up';
      state.messageT = 2.2; A.sounds.gear();
    } else if (action === 'pause') {
      if (screen === 'flying') { screen = 'paused'; showOverlay('paused'); }
      else if (screen === 'paused') { screen = 'flying'; hideOverlay(); }
    } else if (action === 'help') {
      if (screen === 'help') { screen = 'flying'; hideOverlay(); }
      else if (screen === 'flying' || screen === 'title') {
        screen = 'help'; showOverlay('help');
      }
    } else if (action === 'mute') {
      A.ensureAudio();
      document.getElementById('mute-btn').textContent = A.toggleMute() ? '🔇' : '🔊';
    } else if (action === 'restart' && screen !== 'title') {
      startSortie(levelIndex);
    } else if (action === 'confirm') {
      if (screen === 'title') startSortie(levelIndex);
      else if (screen === 'victory') startSortie(Math.min(2, state.level + 1));
      else if (screen === 'crashed') startSortie(levelIndex);
      else if (screen === 'paused' || screen === 'help') { screen = 'flying'; hideOverlay(); }
    } else if (action.startsWith('level')) {
      const idx = Number(action.slice(5)) - 1;
      if (idx < unlocked || screen === 'title') startSortie(idx);
    } else if (action === 'canvasClick') {
      A.ensureAudio();
    }
  }
  I.attach(canvas, onAction);
  startBtn.addEventListener('click', () => onAction('confirm'));
  document.querySelectorAll('.level-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      levelIndex = Number(btn.dataset.level);
      document.querySelectorAll('.level-btn').forEach((b) =>
        b.classList.toggle('selected', b === btn));
      if (screen !== 'title') startSortie(levelIndex);
      else { A.ensureAudio(); A.sounds.click(); }
    });
  });
  document.getElementById('camera-btn').addEventListener('click', () => onAction('camera'));
  document.getElementById('mute-btn').addEventListener('click', () => onAction('mute'));
  document.getElementById('help-btn').addEventListener('click', () => onAction('help'));

  // Title attract mode: a gentle autopilot circuit behind the card.
  function attractStep(dt) {
    const target = { x: 500, y: 210, z: 200 };
    const desired = Math.atan2(target.x - state.x, -(target.z - state.z));
    let diff = desired - state.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    E.stepFlight(state, {
      pitch: Math.max(-0.5, Math.min(0.5, (215 - state.y) / 160)),
      roll: Math.max(-0.7, Math.min(0.7, diff * 1.1)),
      throttleDelta: (0.66 - state.throttle) * dt * 2, brake: false,
    }, dt);
    state.ring = 0; state.score = 0; state.fuel = 100; state.time = clock;
    state.messageT = 0; state.warning = '';
    if (state.phase !== 'flying') state = E.newSortie(0);
  }

  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
    lastTs = ts;
    clock += dt;
    if (screen === 'flying') {
      // Two half-steps keep the flight model stable at low frame rates.
      E.stepFlight(state, I.readInput(), dt / 2);
      handleEvents();
      if (screen === 'flying') {
        E.stepFlight(state, I.readInput(), dt / 2);
        handleEvents();
      }
      if (state.stall && clock - stallHornT > 0.85) {
        stallHornT = clock; A.sounds.stallHorn();
      }
      // Exhaust puffs trail the little piston engine.
      if (Math.random() < 0.55 && state.fuel > 0) {
        particles.push({ x: state.x - Math.sin(state.heading) * 9,
          y: state.y - 1, z: state.z + Math.cos(state.heading) * 9,
          colour: 'rgba(235,230,225,0.7)', life: 0.55, size: 1.1,
          vx: 0, vy: 1.2, vz: 0 });
      }
    } else if (screen === 'title') {
      attractStep(dt);
    }
    stepParticles(dt);
    A.updateFlightSound(state, screen === 'flying');
    const cam = R.drawScene(ctx, canvas.width, canvas.height, state,
      { mode, time: clock, particles });
    if (screen === 'flying' || screen === 'paused' || screen === 'help') {
      H.drawHud(ctx, canvas.width, canvas.height, state, cam, { mode, time: clock });
    }
  }

  if (shotName) {
    // Deterministic dossier pose: one frozen, honest frame of the game.
    const shot = window.CinderShots.pose(shotName);
    state = shot.state; mode = shot.mode; screen = shot.screen;
    result = shot.result || null; clock = shot.time;
    if (screen === 'title') showOverlay('title');
    else if (screen === 'victory') showOverlay('victory');
    else hideOverlay();
    const cam = R.drawScene(ctx, canvas.width, canvas.height, state,
      { mode, time: clock, particles });
    if (screen === 'flying' || screen === 'paused' || screen === 'help') {
      H.drawHud(ctx, canvas.width, canvas.height, state, cam, { mode, time: clock });
    }
    window.__shotReady = true;
  } else {
    showOverlay('title');
    requestAnimationFrame(frame);
  }
  window.__cinder = { get state() { return state; }, get screen() { return screen; },
    startSortie, onAction };
})();
