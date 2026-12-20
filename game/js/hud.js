// hud.js — lit flight instruments for Cinder Coast Flight: compass tape,
// speed and altitude tapes, mission panel, minimap, objective marker and
// the full cockpit dashboard with round gauges. All canvas, all procedural.
(function (global) {
  'use strict';
  const W = global.CinderWorld, E = global.CinderEngine, clamp = W.clamp;
  const INK = '#eaf6ff', AMBER = '#ffc440', CYAN = '#6ee7ff', RED = '#ff5a4d';

  function panel(ctx, x, y, w, h, alpha) {
    ctx.fillStyle = 'rgba(10,18,34,' + (alpha || 0.62) + ')';
    ctx.strokeStyle = 'rgba(140,210,255,0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill(); ctx.stroke();
  }
  function label(ctx, text, x, y, size, colour, align, weight) {
    ctx.fillStyle = colour || INK;
    ctx.font = (weight || 600) + ' ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  }
  function bar(ctx, x, y, w, frac, colour) {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(x, y, w, 9, 4); ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(4, w * clamp(frac, 0, 1)), 9, 4); ctx.fill();
  }

  // Compass tape across the top: heading is always readable at a glance.
  function drawCompass(ctx, width, state) {
    const cx = width / 2, w = 430, hdg = E.headingDeg(state);
    panel(ctx, cx - w / 2, 12, w, 46);
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - w / 2 + 4, 14, w - 8, 42); ctx.clip();
    const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    for (let raw = Math.floor((hdg - 78) / 5) * 5; raw <= hdg + 78; raw += 5) {
      const deg = ((raw % 360) + 360) % 360;
      const x = cx + (raw - hdg) * 2.7;
      const major = deg % 45 === 0;
      ctx.strokeStyle = major ? AMBER : 'rgba(234,246,255,0.55)';
      ctx.lineWidth = major ? 2.4 : 1.2;
      ctx.beginPath(); ctx.moveTo(x, 44); ctx.lineTo(x, major ? 30 : 37); ctx.stroke();
      if (names[deg]) label(ctx, names[deg], x, 23, 15, AMBER, 'center', 800);
      else if (deg % 30 === 0) label(ctx, String(deg / 10).padStart(2, '0'), x, 23, 11, INK, 'center');
    }
    ctx.restore();
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.moveTo(cx - 7, 58); ctx.lineTo(cx + 7, 58); ctx.lineTo(cx, 48);
    ctx.closePath(); ctx.fill();
    label(ctx, String(Math.round(hdg)).padStart(3, '0') + '°', cx, 74, 17, '#fff', 'center', 800);
  }

  // Vertical tape instrument (speed left, altitude right) with a lit window.
  function drawTape(ctx, x, y, h, value, step, title, unit, colour, dangerBelow) {
    panel(ctx, x, y, 92, h);
    label(ctx, title, x + 46, y + 16, 12, CYAN, 'center', 800);
    ctx.save();
    ctx.beginPath(); ctx.rect(x + 3, y + 28, 86, h - 62); ctx.clip();
    const midY = y + h / 2;
    const base = Math.round(value / step) * step;
    for (let i = -5; i <= 5; i++) {
      const v = base + i * step;
      if (v < 0) continue;
      const yy = midY - (v - value) / step * 23;
      ctx.strokeStyle = 'rgba(234,246,255,0.5)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x + 12, yy); ctx.lineTo(x + 28, yy); ctx.stroke();
      label(ctx, String(v), x + 58, yy, 13,
        dangerBelow !== undefined && v < dangerBelow ? RED : INK, 'center');
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,196,64,0.92)';
    ctx.beginPath(); ctx.roundRect(x + 8, midY - 17, 76, 34, 7); ctx.fill();
    label(ctx, String(Math.round(value)), x + 46, midY - 3, 21, '#201503', 'center', 900);
    label(ctx, unit, x + 46, midY + 11, 9, '#201503', 'center', 800);
    label(ctx, unit === 'km/h' ? 'SPEED' : 'ALTITUDE', x + 46, y + h - 14, 10, CYAN, 'center', 700);
  }

  function drawMissionPanel(ctx, state) {
    panel(ctx, 14, 12, 252, 104);
    label(ctx, E.LEVELS[state.level].name.toUpperCase(), 26, 30, 13, AMBER, 'left', 800);
    label(ctx, 'SCORE ' + state.score.toLocaleString('en-US'), 26, 54, 21, '#fff', 'left', 900);
    label(ctx, 'Rings ' + state.ring + '/' + state.ringsTotal +
      '   Time ' + E.formatTime(state.time), 26, 80, 14, INK);
    label(ctx, state.combo > 1 ? 'Combo ×' + state.combo + ' — keep the pace!' :
      'Wind ' + state.windNow.toFixed(1) + ' m/s cross', 26, 100, 12,
      state.combo > 1 ? AMBER : CYAN);
  }

  function drawSystemsPanel(ctx, width, height, state) {
    const x = 14, y = height - 132;
    panel(ctx, x, y, 226, 118);
    label(ctx, 'FUEL', x + 14, y + 20, 12, CYAN, 'left', 800);
    bar(ctx, x + 62, y + 15, 104, state.fuel / 100,
      state.fuel < 18 ? RED : '#ffb84d');
    label(ctx, Math.round(state.fuel) + '%', x + 176, y + 20, 13, INK);
    label(ctx, 'HULL', x + 14, y + 44, 12, CYAN, 'left', 800);
    bar(ctx, x + 62, y + 39, 104, state.hull / 100, '#5ee08a');
    label(ctx, Math.round(state.hull) + '%', x + 176, y + 44, 13, INK);
    label(ctx, 'THR', x + 14, y + 68, 12, CYAN, 'left', 800);
    bar(ctx, x + 62, y + 63, 104, state.throttle, CYAN);
    label(ctx, Math.round(state.throttle * 100) + '%', x + 176, y + 68, 13, INK);
    const gear = state.gear ? 'GEAR ▼ DOWN' : 'GEAR ▲ UP';
    const flaps = state.flaps ? 'FLAPS ▼' : 'FLAPS —';
    label(ctx, gear, x + 14, y + 94, 13, state.gear ? '#5ee08a' : AMBER, 'left', 800);
    label(ctx, flaps, x + 128, y + 94, 13, state.flaps ? AMBER : INK, 'left', 700);
    void width;
  }

  // Circular chart of the archipelago: islands, runway, rings, own ship.
  function drawMinimap(ctx, width, height, state) {
    const r = 86, cx = width - r - 18, cy = height - r - 18;
    ctx.fillStyle = 'rgba(8,20,38,0.72)';
    ctx.strokeStyle = 'rgba(140,210,255,0.45)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#123f63'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    const scale = r / 3300;
    const plot = (x, z) => [cx + x * scale, cy + z * scale];
    for (const peak of W.PEAKS) {
      const [px, py] = plot(peak.x, peak.z);
      ctx.fillStyle = peak.kind === 'cinder' ? '#6b4650'
        : peak.kind === 'sand' ? '#d9bc7f' : '#3d7a4c';
      ctx.beginPath();
      ctx.ellipse(px, py, peak.r * scale * 0.72, peak.r * scale * 0.6, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    const [rx, ry] = plot(W.RUNWAY.cx, W.RUNWAY.cz);
    ctx.fillStyle = '#f5f2e6'; ctx.fillRect(rx - 9, ry - 1.6, 18, 3.2);
    W.RINGS.slice(0, state.ringsTotal).forEach((ring, i) => {
      const [px, py] = plot(ring.x, ring.z);
      ctx.strokeStyle = i < state.ring ? '#5ee08a' : i === state.ring ? AMBER : CYAN;
      ctx.lineWidth = i === state.ring ? 2.6 : 1.6;
      ctx.beginPath(); ctx.arc(px, py, i === state.ring ? 6 : 4, 0, Math.PI * 2); ctx.stroke();
    });
    const [px, py] = plot(state.x, state.z);
    ctx.save(); ctx.translate(px, py); ctx.rotate(state.heading);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
    ctx.closePath(); ctx.fill();
    ctx.restore(); ctx.restore();
    label(ctx, 'N', cx, cy - r + 13, 13, AMBER, 'center', 900);
    label(ctx, 'CINDER COAST', cx, cy + r - 12, 9, CYAN, 'center', 700);
  }

  // Centre reticle, flight-path marker and the objective diamond + range.
  function drawReticleAndObjective(ctx, width, height, state, cam) {
    const cx = width / 2, cy = height / 2;
    ctx.strokeStyle = 'rgba(160,240,255,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 22, cy);
    ctx.moveTo(cx + 22, cy); ctx.lineTo(cx + 34, cy);
    ctx.moveTo(cx, cy - 34); ctx.lineTo(cx, cy - 22);
    ctx.stroke();
    const obj = E.objective(state);
    const p = global.CinderRender.project(cam, obj);
    let mx = cx, my = cy - 120, off = false;
    if (p && p.x > 30 && p.x < width - 30 && p.y > 90 && p.y < height - 40) {
      mx = p.x; my = p.y;
    } else {
      off = true;
      const ang = Math.atan2(-state.z + obj.z, obj.x - state.x);
      void ang;
      // Clamp an arrow to the screen edge toward the objective bearing.
      const rel = Math.atan2(obj.x - state.x, -(obj.z - state.z)) - state.heading;
      mx = cx + Math.sin(rel) * (width / 2 - 90);
      my = cy - Math.cos(rel) * (height / 2 - 110);
      mx = clamp(mx, 70, width - 70); my = clamp(my, 105, height - 70);
    }
    ctx.save(); ctx.translate(mx, my); ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = AMBER; ctx.lineWidth = 3;
    ctx.strokeRect(-11, -11, 22, 22);
    ctx.restore();
    const range = obj.dist >= 1000
      ? (obj.dist / 1000).toFixed(1) + ' km' : Math.round(obj.dist) + ' m';
    label(ctx, obj.label, mx, my - 30, 14, '#fff', 'center', 800);
    label(ctx, range + (off ? ' ▸' : ''), mx, my + 30, 13, AMBER, 'center', 800);
  }

  function drawWarnings(ctx, width, height, state, time) {
    if (state.warning && Math.sin(time * 6) > -0.35) {
      panel(ctx, width / 2 - 215, height - 178, 430, 38, 0.78);
      label(ctx, '⚠ ' + state.warning, width / 2, height - 159, 16, RED, 'center', 900);
    }
    if (state.messageT > 0 && state.message) {
      panel(ctx, width / 2 - 260, 96, 520, 40, 0.66);
      label(ctx, state.message, width / 2, 116, 16, '#fff', 'center', 700);
    }
    // Vertical-speed readout beside the altitude tape.
    const vs = state.vspeed;
    label(ctx, (vs >= 0 ? '▲ +' : '▼ ') + vs.toFixed(1) + ' m/s',
      width - 60, height / 2 + 128, 14, vs < -6 ? RED : CYAN, 'center', 800);
  }

  // ---- Cockpit: glareshield, round gauges, yoke and the nose --------------
  function gauge(ctx, x, y, r, title, valueText, frac, colour) {
    ctx.fillStyle = '#10151f';
    ctx.strokeStyle = 'rgba(180,220,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
      ctx.strokeStyle = 'rgba(234,246,255,0.75)'; ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7));
      ctx.lineTo(x + Math.cos(a) * (r - 13), y + Math.sin(a) * (r - 13));
      ctx.stroke();
    }
    const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = colour || AMBER; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * (r - 12), y + Math.sin(a) * (r - 12)); ctx.stroke();
    ctx.fillStyle = '#e8eef4';
    ctx.beginPath(); ctx.arc(x, y, 4.4, 0, Math.PI * 2); ctx.fill();
    label(ctx, title, x, y + r * 0.52, 10, CYAN, 'center', 800);
    label(ctx, valueText, x, y - r * 0.42, 13, '#fff', 'center', 900);
  }
  function attitudeGauge(ctx, x, y, r, state) {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    ctx.translate(x, y); ctx.rotate(-state.roll);
    const pitchPx = state.pitch * r * 1.5;
    ctx.fillStyle = '#3d7ab8'; ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
    ctx.fillStyle = '#8a5a33'; ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchPx); ctx.lineTo(r * 1.6, pitchPx); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(180,220,255,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x - r * 0.2, y + 7);
    ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.2, y + 7);
    ctx.stroke();
    label(ctx, 'ATTITUDE', x, y + r * 0.68, 10, CYAN, 'center', 800);
  }
  function drawCockpit(ctx, width, height, state) {
    // Windshield pillars and glareshield.
    ctx.fillStyle = '#141a26';
    ctx.beginPath();
    ctx.moveTo(0, height); ctx.lineTo(0, height * 0.30);
    ctx.lineTo(width * 0.075, height * 0.42); ctx.lineTo(width * 0.16, height);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(width, height); ctx.lineTo(width, height * 0.30);
    ctx.lineTo(width * 0.925, height * 0.42); ctx.lineTo(width * 0.84, height);
    ctx.closePath(); ctx.fill();
    const dashY = height * 0.735;
    const dash = ctx.createLinearGradient(0, dashY, 0, height);
    dash.addColorStop(0, '#232c3d'); dash.addColorStop(0.12, '#161d2b');
    dash.addColorStop(1, '#0b0f18');
    ctx.fillStyle = dash;
    ctx.beginPath();
    ctx.moveTo(width * 0.05, height);
    ctx.quadraticCurveTo(width * 0.5, dashY - 44, width * 0.95, height);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(140,210,255,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(width * 0.05, height);
    ctx.quadraticCurveTo(width * 0.5, dashY - 44, width * 0.95, height);
    ctx.stroke();
    // Red nose cowling ahead, propeller arc above it.
    ctx.fillStyle = '#b23a2e';
    ctx.beginPath();
    ctx.moveTo(width * 0.455, dashY + 6);
    ctx.quadraticCurveTo(width * 0.5, dashY - 58, width * 0.545, dashY + 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(240,240,235,0.16)';
    ctx.beginPath();
    ctx.ellipse(width / 2, dashY - 52, 86, 13, 0, 0, Math.PI * 2); ctx.fill();
    // Six-pack of lit gauges.
    const gy = height * 0.875, r = Math.min(54, height * 0.075);
    const xs = [0.255, 0.365, 0.475, 0.585, 0.695, 0.805].map((f) => width * f);
    gauge(ctx, xs[0], gy, r, 'SPEED km/h', String(Math.round(state.speed * 3.6)),
      state.speed / 118, state.stall ? RED : AMBER);
    attitudeGauge(ctx, xs[1], gy, r, state);
    gauge(ctx, xs[2], gy, r, 'ALTITUDE m', String(Math.round(state.y)),
      state.y / 700, CYAN);
    gauge(ctx, xs[3], gy, r, 'HEADING', String(Math.round(E.headingDeg(state))).padStart(3, '0') + '°',
      E.headingDeg(state) / 360, AMBER);
    gauge(ctx, xs[4], gy, r, 'VERT m/s', state.vspeed.toFixed(1),
      (state.vspeed + 15) / 30, state.vspeed < -6 ? RED : '#5ee08a');
    gauge(ctx, xs[5], gy, r, 'FUEL %', String(Math.round(state.fuel)),
      state.fuel / 100, state.fuel < 18 ? RED : '#ffb84d');
    // Yoke that turns with the roll input, and throttle quadrant lights.
    ctx.save();
    ctx.translate(width / 2, height * 0.985);
    ctx.rotate(state.roll * 0.7);
    ctx.strokeStyle = '#05070c'; ctx.lineWidth = 15; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 74, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.strokeStyle = '#2c3648'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(0, 0, 74, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.restore();
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i / 8 < state.throttle ? '#5ee08a' : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(width * 0.155, height * 0.95 - i * 15, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
    label(ctx, 'THR', width * 0.155, height * 0.985, 10, CYAN, 'center', 800);
  }

  function drawHud(ctx, width, height, state, cam, opts) {
    drawCompass(ctx, width, state);
    drawMissionPanel(ctx, state);
    if (opts.mode === 'cockpit') {
      drawCockpit(ctx, width, height, state);
    } else {
      drawTape(ctx, 14, height / 2 - 128, 256, state.speed * 3.6, 20,
        'AIRSPEED', 'km/h', AMBER, 97);
      drawTape(ctx, width - 106, height / 2 - 128, 256, state.y, 50,
        'ALTITUDE', 'metres', CYAN);
      drawSystemsPanel(ctx, width, height, state);
      drawMinimap(ctx, width, height, state);
    }
    drawReticleAndObjective(ctx, width, height, state, cam);
    drawWarnings(ctx, width, height, state, opts.time);
    label(ctx, opts.mode === 'cockpit' ? 'COCKPIT · C chase view' : 'CHASE · C cockpit view',
      width - 18, 30, 12, 'rgba(234,246,255,0.85)', 'right', 700);
  }

  global.CinderHud = { drawHud, drawCockpit };
})(typeof window !== 'undefined' ? window : globalThis);
