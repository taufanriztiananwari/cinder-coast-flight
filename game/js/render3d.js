// render3d.js — hand-rolled canvas 3D for Cinder Coast Flight: dawn sky, sea,
// painter-sorted island mesh, harbour town, glowing rings, runway, and the
// chase-view aircraft. Everything is drawn procedurally; no assets at all.
(function (global) {
  'use strict';
  const W = global.CinderWorld, clamp = W.clamp, lerp = W.lerp;

  const PALETTE = {
    sea: [20, 74, 110], sand: [232, 201, 138], green: [63, 125, 68],
    forest: [38, 92, 58], rock: [122, 106, 99], cinder: [74, 50, 56],
    snow: [244, 240, 234], haze: [242, 165, 107],
  };
  function mix(a, b, t) {
    return 'rgb(' + Math.round(lerp(a[0], b[0], t)) + ',' +
      Math.round(lerp(a[1], b[1], t)) + ',' + Math.round(lerp(a[2], b[2], t)) + ')';
  }
  function shade(c, f) {
    return 'rgb(' + clamp(Math.round(c[0] * f), 0, 255) + ',' +
      clamp(Math.round(c[1] * f), 0, 255) + ',' + clamp(Math.round(c[2] * f), 0, 255) + ')';
  }
  function cellHash(x, z) {
    let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }

  // Camera basis from heading / pitch / roll; chase cam lags the bank a
  // little so the horizon tilts without fighting the pilot.
  function makeCamera(state, mode, width, height) {
    const chase = mode !== 'cockpit';
    const pitch = chase ? state.pitch * 0.72 - 0.045 : state.pitch;
    const roll = chase ? state.roll * 0.55 : state.roll;
    const sh = Math.sin(state.heading), ch = Math.cos(state.heading);
    const fwd = { x: sh * Math.cos(pitch), y: Math.sin(pitch), z: -ch * Math.cos(pitch) };
    const right0 = { x: ch, y: 0, z: sh };
    const up0 = { x: right0.y * fwd.z - right0.z * fwd.y,
      y: right0.z * fwd.x - right0.x * fwd.z, z: right0.x * fwd.y - right0.y * fwd.x };
    const cr = Math.cos(roll), sr = Math.sin(roll);
    const right = { x: right0.x * cr - up0.x * sr, y: right0.y * cr - up0.y * sr,
      z: right0.z * cr - up0.z * sr };
    const up = { x: right0.x * sr + up0.x * cr, y: right0.y * sr + up0.y * cr,
      z: right0.z * sr + up0.z * cr };
    const back = chase ? 40 : -3, lift = chase ? 12.5 : 2.6;
    return { mode, width, height, focal: width * 0.74, fwd, right, up,
      x: state.x - fwd.x * back, y: state.y - fwd.y * back + lift,
      z: state.z - fwd.z * back, planePitch: state.pitch, planeRoll: state.roll };
  }
  function toCam(cam, p) {
    const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z;
    return { x: dx * cam.right.x + dy * cam.right.y + dz * cam.right.z,
      y: dx * cam.up.x + dy * cam.up.y + dz * cam.up.z,
      z: dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z };
  }
  function project(cam, p) {
    const c = toCam(cam, p);
    if (c.z < 2) return null;
    return { x: cam.width / 2 + c.x / c.z * cam.focal,
      y: cam.height / 2 - c.y / c.z * cam.focal, z: c.z,
      scale: cam.focal / c.z };
  }
  // Clip a camera-space polygon against the near plane, then fill it.
  function fillPoly(ctx, cam, points, fill, stroke) {
    let poly = points.map((p) => toCam(cam, p));
    const clipped = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      if (a.z >= 6) clipped.push(a);
      if ((a.z >= 6) !== (b.z >= 6)) {
        const t = (6 - a.z) / (b.z - a.z);
        clipped.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: 6 });
      }
    }
    if (clipped.length < 3) return;
    ctx.beginPath();
    clipped.forEach((c, i) => {
      const sx = cam.width / 2 + c.x / c.z * cam.focal;
      const sy = cam.height / 2 - c.y / c.z * cam.focal;
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    });
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function drawLine3d(ctx, cam, a, b, style, width) {
    const pa = project(cam, a), pb = project(cam, b);
    if (!pa || !pb) return;
    ctx.strokeStyle = style; ctx.lineWidth = width || 2;
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
  }

  function drawSky(ctx, cam, time) {
    const { width, height } = cam;
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#16245c'); grad.addColorStop(0.34, '#4b3a7d');
    grad.addColorStop(0.58, '#b45a7d'); grad.addColorStop(0.76, '#ff9a5c');
    grad.addColorStop(1, '#ffd9a0');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, width, height);
    // Fading dawn stars up high.
    const rng = W.makeRng(42);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 90; i++) {
      const x = rng() * width, y = rng() * height * 0.34;
      ctx.globalAlpha = 0.25 + rng() * 0.6 * (1 - y / (height * 0.4));
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
    // The rising sun in the east, with a warm halo.
    const sunDir = { x: cam.x + 6000, y: 620, z: cam.z - 1500 };
    const sun = project(cam, sunDir);
    if (sun && sun.x > -300 && sun.x < width + 300) {
      const halo = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 340);
      halo.addColorStop(0, 'rgba(255,236,190,0.95)');
      halo.addColorStop(0.18, 'rgba(255,190,110,0.55)');
      halo.addColorStop(1, 'rgba(255,150,90,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(sun.x - 340, sun.y - 340, 680, 680);
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath(); ctx.arc(sun.x, sun.y, 34, 0, Math.PI * 2); ctx.fill();
    }
    void time;
  }

  function drawSea(ctx, cam, time) {
    const e = 9500;
    fillPoly(ctx, cam, [
      { x: cam.x - e, y: 0, z: cam.z - e }, { x: cam.x + e, y: 0, z: cam.z - e },
      { x: cam.x + e, y: 0, z: cam.z + e }, { x: cam.x - e, y: 0, z: cam.z + e },
    ], '#17557f');
    // Sun-glitter sparkles and slow swell lines, fixed in the world.
    const rng = W.makeRng(99);
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 130; i++) {
      const x = Math.round((cam.x + (rng() - 0.5) * 5200) / 90) * 90;
      const z = Math.round((cam.z + (rng() - 0.5) * 5200) / 90) * 90;
      if (W.terrainHeight(x, z) > 0) continue;
      const twinkle = 0.25 + 0.55 * Math.abs(Math.sin(time * 1.4 + x * 0.05 + z * 0.03));
      drawLine3d(ctx, cam, { x, y: 0.4, z }, { x: x + 26, y: 0.4, z },
        'rgba(255,214,150,' + twinkle.toFixed(2) + ')', 1.6);
    }
  }

  function drawTerrain(ctx, cam) {
    const step = 115, extent = 3105;
    const gx = Math.round(cam.x / step) * step, gz = Math.round(cam.z / step) * step;
    const n = Math.floor(extent / step);
    const quads = [];
    for (let i = -n; i < n; i++) {
      for (let j = -n; j < n; j++) {
        const x0 = gx + i * step, z0 = gz + j * step;
        const corners = [[x0, z0], [x0 + step, z0], [x0 + step, z0 + step], [x0, z0 + step]]
          .map(([x, z]) => ({ x, z, y: Math.max(W.terrainHeight(x, z), -4) }));
        const cy = corners.reduce((s, c) => s + c.y, 0) / 4;
        if (cy < 0.5) continue; // the sea plane already covers open water
        const cx = x0 + step / 2, cz = z0 + step / 2;
        const dist = Math.hypot(cx - cam.x, cz - cam.z);
        quads.push({ corners, cy, cx, cz, dist });
      }
    }
    quads.sort((a, b) => b.dist - a.dist);
    for (const q of quads) {
      const kind = W.terrainKind(q.cx, q.cz, q.cy);
      let base = PALETTE[kind] || PALETTE.green;
      if (kind === 'green' && cellHash(q.cx, q.cz) > 0.55) base = PALETTE.forest;
      // Patchwork fields on the low coastal farmland.
      if (kind === 'green' && q.cy < 55 && cellHash(q.cx * 7, q.cz * 3) > 0.78) {
        base = [176, 158, 84];
      } else if (kind === 'green' && q.cy < 55 && cellHash(q.cx * 5, q.cz * 11) > 0.86) {
        base = [104, 148, 72];
      }
      // Slope shading from the corner heights gives the hills their form.
      const slope = (q.corners[0].y + q.corners[3].y - q.corners[1].y - q.corners[2].y) / step;
      const light = clamp(0.82 + slope * 1.5 + cellHash(q.cz, q.cx) * 0.14, 0.55, 1.22);
      const fog = clamp((q.dist - 1500) / 2600, 0, 0.72);
      const lit = [base[0] * light, base[1] * light, base[2] * light];
      fillPoly(ctx, cam, q.corners, mix(lit, PALETTE.haze, fog));
      // Lava seams glow on the cinder peaks at dawn.
      if (kind === 'cinder' && q.cy > 190 && cellHash(q.cx * 3, q.cz) > 0.72) {
        fillPoly(ctx, cam, q.corners.map((c) => ({
          x: lerp(c.x, q.cx, 0.72), y: c.y + 1.5, z: lerp(c.z, q.cz, 0.72) })),
          'rgba(255,110,50,0.75)');
      }
    }
  }

  function drawBox(ctx, cam, x, y, z, w, h, d, rot, colours) {
    const cos = Math.cos(rot), sin = Math.sin(rot);
    const corner = (lx, ly, lz) => ({ x: x + lx * cos - lz * sin, y: y + ly,
      z: z + lx * sin + lz * cos });
    const c = [corner(-w / 2, 0, -d / 2), corner(w / 2, 0, -d / 2),
      corner(w / 2, 0, d / 2), corner(-w / 2, 0, d / 2),
      corner(-w / 2, h, -d / 2), corner(w / 2, h, -d / 2),
      corner(w / 2, h, d / 2), corner(-w / 2, h, d / 2)];
    const faces = [
      { pts: [c[4], c[5], c[6], c[7]], fill: colours.roof },
      { pts: [c[0], c[1], c[5], c[4]], fill: colours.wall },
      { pts: [c[1], c[2], c[6], c[5]], fill: colours.side },
      { pts: [c[2], c[3], c[7], c[6]], fill: colours.wall },
      { pts: [c[3], c[0], c[4], c[7]], fill: colours.side },
    ];
    faces.forEach((f) => {
      f.dist = Math.hypot(f.pts[0].x - cam.x, f.pts[0].z - cam.z);
    });
    faces.sort((a, b) => b.dist - a.dist)
      .forEach((f) => fillPoly(ctx, cam, f.pts, f.fill));
    return c;
  }

  function drawTown(ctx, cam, time) {
    const items = [];
    for (const house of W.TOWN.houses) items.push({ kind: 'house', o: house });
    for (const tree of W.TOWN.trees) items.push({ kind: 'tree', o: tree });
    for (const boat of W.TOWN.boats) items.push({ kind: 'boat', o: boat });
    for (const t of W.TOWN.turbines) items.push({ kind: 'turbine', o: t });
    items.forEach((it) => { it.dist = Math.hypot(it.o.x - cam.x, it.o.z - cam.z); });
    items.filter((it) => it.dist < 3300).sort((a, b) => b.dist - a.dist)
      .forEach((it) => {
        const o = it.o;
        if (it.kind === 'house') {
          const wall = o.warm > 0.5 ? '#e8d8c0' : '#d9c6ae';
          drawBox(ctx, cam, o.x, o.y, o.z, o.w, o.hgt, o.d, o.rot,
            { roof: o.warm > 0.66 ? '#8c3b34' : '#5d4a68', wall, side: '#b7a58c' });
          // Pitched roof prism with a ridge, so the town reads as houses.
          {
            const cos = Math.cos(o.rot), sin = Math.sin(o.rot);
            const pt = (lx, ly, lz) => ({ x: o.x + lx * cos - lz * sin,
              y: o.y + ly, z: o.z + lx * sin + lz * cos });
            const eave = o.hgt, ridge = o.hgt + o.d * 0.34;
            const roofColour = o.warm > 0.66 ? '#9c4438' : '#6a5578';
            fillPoly(ctx, cam, [pt(-o.w / 2 - 1, eave, -o.d / 2 - 1),
              pt(o.w / 2 + 1, eave, -o.d / 2 - 1), pt(o.w / 2 + 1, ridge, 0),
              pt(-o.w / 2 - 1, ridge, 0)], roofColour);
            fillPoly(ctx, cam, [pt(-o.w / 2 - 1, eave, o.d / 2 + 1),
              pt(o.w / 2 + 1, eave, o.d / 2 + 1), pt(o.w / 2 + 1, ridge, 0),
              pt(-o.w / 2 - 1, ridge, 0)], shade([140, 70, 60], 0.72));
          }
          // One or two lit windows per house — the town is waking up.
          const win = project(cam, { x: o.x, y: o.y + o.hgt * 0.55, z: o.z });
          if (win && it.dist < 1900) {
            ctx.fillStyle = 'rgba(255,196,92,0.95)';
            const s = clamp(win.scale * 2.4, 1.2, 5);
            ctx.fillRect(win.x - s / 2, win.y - s / 2, s, s * 1.3);
          }
        } else if (it.kind === 'tree') {
          const base = project(cam, { x: o.x, y: o.y, z: o.z });
          const top = project(cam, { x: o.x, y: o.y + 15 * o.s, z: o.z });
          if (!base || !top) return;
          const wdt = clamp(base.scale * 5.5 * o.s, 1, 26);
          ctx.fillStyle = o.tone > 0.5 ? '#245c38' : '#2f6e42';
          ctx.beginPath();
          ctx.moveTo(top.x, top.y);
          ctx.lineTo(base.x - wdt, base.y); ctx.lineTo(base.x + wdt, base.y);
          ctx.closePath(); ctx.fill();
        } else if (it.kind === 'boat') {
          drawBox(ctx, cam, o.x, 0.5, o.z, 16, 3.4, 5, o.rot,
            { roof: '#f0e6d4', wall: o.hue > 0.5 ? '#a33f35' : '#2e5f7a', side: '#23455c' });
          drawLine3d(ctx, cam, { x: o.x, y: 3, z: o.z }, { x: o.x, y: 17, z: o.z },
            'rgba(240,230,210,0.9)', 1.6);
        } else {
          drawLine3d(ctx, cam, { x: o.x, y: o.y, z: o.z },
            { x: o.x, y: o.y + 52, z: o.z }, '#e8e4da', 3);
          const hub = project(cam, { x: o.x, y: o.y + 52, z: o.z });
          if (hub) {
            ctx.strokeStyle = 'rgba(248,246,240,0.95)'; ctx.lineWidth = 2.4;
            for (let b = 0; b < 3; b++) {
              const a = time * 1.7 + b * Math.PI * 2 / 3;
              const r = clamp(hub.scale * 24, 2, 60);
              ctx.beginPath(); ctx.moveTo(hub.x, hub.y);
              ctx.lineTo(hub.x + Math.cos(a) * r, hub.y + Math.sin(a) * r); ctx.stroke();
            }
          }
        }
      });
    // Lighthouse with a slow dawn beam, and the Emberfield control tower.
    const lh = W.TOWN.lighthouse;
    for (let i = 0; i < 5; i++) {
      drawBox(ctx, cam, lh.x, lh.y + i * 9, lh.z, 11 - i, 9, 11 - i, 0,
        { roof: '#333', wall: i % 2 ? '#c8433a' : '#f2ead8', side: i % 2 ? '#9c322c' : '#cfc2a8' });
    }
    const lamp = project(cam, { x: lh.x, y: lh.y + 49, z: lh.z });
    if (lamp) {
      const beamA = time * 0.45;
      ctx.fillStyle = 'rgba(255,240,180,0.20)';
      ctx.beginPath(); ctx.moveTo(lamp.x, lamp.y);
      ctx.lineTo(lamp.x + Math.cos(beamA) * 330, lamp.y + Math.sin(beamA) * 46 - 26);
      ctx.lineTo(lamp.x + Math.cos(beamA) * 330, lamp.y + Math.sin(beamA) * 46 + 26);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff2b0';
      ctx.beginPath(); ctx.arc(lamp.x, lamp.y, clamp(lamp.scale * 3, 2, 8), 0, 7); ctx.fill();
    }
    const tw = W.TOWN.tower;
    drawBox(ctx, cam, tw.x, tw.y, tw.z, 13, 30, 13, 0.2,
      { roof: '#2c3e50', wall: '#e6dcc8', side: '#b9ab90' });
    drawBox(ctx, cam, tw.x, tw.y + 30, tw.z, 18, 8, 18, 0.2,
      { roof: '#1d2a38', wall: '#7fd4e8', side: '#4d8ea6' });
  }

  function drawRunway(ctx, cam, time) {
    const r = W.RUNWAY, y = r.elev + 0.6;
    const x0 = r.cx - r.length / 2, x1 = r.cx + r.length / 2;
    const z0 = r.cz - r.width / 2, z1 = r.cz + r.width / 2;
    fillPoly(ctx, cam, [{ x: x0 - 26, y: y - 0.3, z: z0 - 20 }, { x: x1 + 26, y: y - 0.3, z: z0 - 20 },
      { x: x1 + 26, y: y - 0.3, z: z1 + 20 }, { x: x0 - 26, y: y - 0.3, z: z1 + 20 }], '#6d7a52');
    fillPoly(ctx, cam, [{ x: x0, y, z: z0 }, { x: x1, y, z: z0 },
      { x: x1, y, z: z1 }, { x: x0, y, z: z1 }], '#2e3440');
    // Centreline dashes, threshold piano keys and edge lights.
    for (let x = x0 + 30; x < x1 - 20; x += 46) {
      fillPoly(ctx, cam, [{ x, y: y + 0.15, z: r.cz - 1.1 }, { x: x + 24, y: y + 0.15, z: r.cz - 1.1 },
        { x: x + 24, y: y + 0.15, z: r.cz + 1.1 }, { x, y: y + 0.15, z: r.cz + 1.1 }], '#f5f2e6');
    }
    for (const endX of [x0 + 8, x1 - 34]) {
      for (let i = 0; i < 6; i++) {
        const z = z0 + 5 + i * (r.width - 10) / 5;
        fillPoly(ctx, cam, [{ x: endX, y: y + 0.15, z: z - 1.6 }, { x: endX + 26, y: y + 0.15, z: z - 1.6 },
          { x: endX + 26, y: y + 0.15, z: z + 1.6 }, { x: endX, y: y + 0.15, z: z + 1.6 }], '#f5f2e6');
      }
    }
    for (let x = x0; x <= x1; x += 52) {
      for (const z of [z0 - 3, z1 + 3]) {
        const p = project(cam, { x, y: y + 1.2, z });
        if (!p) continue;
        ctx.fillStyle = Math.sin(time * 2 + x) > 0 ? '#ffd76a' : '#ffb84d';
        ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 1.1, 1, 4.5), 0, 7); ctx.fill();
      }
    }
    // PAPI glidepath lights beside the 09 threshold: two white, two red.
    for (let i = 0; i < 4; i++) {
      const p = project(cam, { x: x0 + 90, y: y + 1.4, z: z0 - 12 - i * 7 });
      if (!p) continue;
      ctx.fillStyle = i < 2 ? '#ffffff' : '#ff4040';
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 1.5, 1.4, 6), 0, 7); ctx.fill();
    }
    const num = project(cam, { x: x0 + 66, y: y + 0.4, z: r.cz });
    if (num && num.z < 1500) {
      ctx.save(); ctx.translate(num.x, num.y);
      ctx.fillStyle = 'rgba(245,242,230,0.92)';
      ctx.font = '700 ' + clamp(num.scale * 17, 8, 44) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.fillText('09', 0, 0); ctx.restore();
    }
  }

  function drawRings(ctx, cam, state, time) {
    const rings = W.RINGS.slice(0, state.ringsTotal);
    const sorted = rings.map((ring, i) => ({ ring, i,
      dist: Math.hypot(ring.x - cam.x, ring.z - cam.z) }))
      .sort((a, b) => b.dist - a.dist);
    for (const { ring, i } of sorted) {
      const done = i < state.ring, next = i === state.ring;
      const colour = done ? 'rgba(90,230,140,' : next ? 'rgba(255,196,64,' : 'rgba(110,220,255,';
      // Beacon pillar so the next objective reads from across the coast.
      if (next) {
        drawLine3d(ctx, cam, { x: ring.x, y: ring.y - ring.r, z: ring.z },
          { x: ring.x, y: ring.y + 260, z: ring.z }, 'rgba(255,205,90,0.35)', 5);
      }
      const right = { x: Math.cos(ring.heading), z: Math.sin(ring.heading) };
      const segs = 36;
      for (let s = 0; s < segs; s++) {
        const a0 = s / segs * Math.PI * 2, a1 = (s + 1) / segs * Math.PI * 2;
        const pulse = next ? 1 + Math.sin(time * 3.2 + a0 * 2) * 0.03 : 1;
        const p0 = { x: ring.x + right.x * Math.cos(a0) * ring.r * pulse,
          y: ring.y + Math.sin(a0) * ring.r * pulse,
          z: ring.z + right.z * Math.cos(a0) * ring.r * pulse };
        const p1 = { x: ring.x + right.x * Math.cos(a1) * ring.r * pulse,
          y: ring.y + Math.sin(a1) * ring.r * pulse,
          z: ring.z + right.z * Math.cos(a1) * ring.r * pulse };
        const pa = project(cam, p0), pb = project(cam, p1);
        if (!pa || !pb) continue;
        const wdt = clamp(pa.scale * (next ? 2.6 : 1.7), 1.4, 15);
        ctx.strokeStyle = colour + (next ? '0.28)' : '0.16)');
        ctx.lineWidth = wdt * 2.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
        ctx.strokeStyle = colour + (done ? '0.55)' : '0.97)');
        ctx.lineWidth = wdt;
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      }
      // Chevrons on the next ring point the way through.
      if (next) {
        const c = project(cam, ring);
        if (c && c.z > 60) {
          ctx.fillStyle = 'rgba(255,220,130,0.95)';
          ctx.font = '700 ' + clamp(c.scale * 13, 11, 30) + 'px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('▼ ' + (i + 1), c.x, c.y - clamp(c.scale * ring.r, 16, 190) - 10);
        }
      }
    }
  }

  function drawClouds(ctx, cam, time) {
    const sorted = W.CLOUDS.map((c) => ({ c,
      dist: Math.hypot(c.x - cam.x, c.z - cam.z) })).sort((a, b) => b.dist - a.dist);
    for (const { c } of sorted) {
      const drift = Math.sin(time * 0.02 + c.seed) * 30;
      const centre = project(cam, { x: c.x + drift, y: c.y, z: c.z });
      if (!centre || centre.z < 120) continue;
      const rng = W.makeRng(Math.floor(c.seed * 1000));
      for (let i = 0; i < c.puffs; i++) {
        const ox = (rng() - 0.5) * c.s * 1.7, oy = (rng() - 0.5) * c.s * 0.34;
        const p = project(cam, { x: c.x + drift + ox, y: c.y + oy, z: c.z + (rng() - 0.5) * 40 });
        if (!p) continue;
        const rx = clamp(p.scale * c.s * (0.34 + rng() * 0.3), 4, 260);
        const grad = ctx.createRadialGradient(p.x, p.y - rx * 0.24, rx * 0.1,
          p.x, p.y, rx);
        grad.addColorStop(0, 'rgba(255,224,205,0.88)');
        grad.addColorStop(0.62, 'rgba(244,178,175,0.55)');
        grad.addColorStop(1, 'rgba(220,150,180,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, rx, rx * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // The chase-view aircraft: a little red-and-cream bush plane, banked with
  // the flight model, propeller blurred, nav lights blinking.
  function drawAircraft(ctx, cam, state, time) {
    if (cam.mode === 'cockpit') return;
    const cx = cam.width / 2, cy = cam.height * 0.60 - state.pitch * 90;
    const s = Math.min(cam.width, cam.height) / 720;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.roll * 0.82);
    ctx.scale(s, s);
    // Soft shadow of the airframe on the dawn haze.
    ctx.fillStyle = 'rgba(20,16,40,0.20)';
    ctx.beginPath(); ctx.ellipse(6, 64, 150, 20, 0, 0, Math.PI * 2); ctx.fill();
    // Tailplane and fin, nearest the chase camera so they read largest:
    // this is a rear view, the nose points away into the sunrise.
    ctx.fillStyle = '#a33327';
    ctx.beginPath();
    ctx.moveTo(-86, 38); ctx.lineTo(86, 38); ctx.lineTo(68, 56); ctx.lineTo(-68, 56);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f6ead2';
    ctx.fillRect(-86, 38, 18, 13); ctx.fillRect(68, 38, 18, 13);
    ctx.fillStyle = '#c8433a';
    ctx.beginPath();
    ctx.moveTo(-9, 52); ctx.lineTo(-3, -8); ctx.lineTo(7, -14); ctx.lineTo(11, 52);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f6ead2';
    ctx.beginPath();
    ctx.moveTo(-4, 18); ctx.lineTo(-1, -8); ctx.lineTo(5, -11); ctx.lineTo(7, 18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffc440';
    ctx.beginPath(); ctx.arc(2, 30, 5, 0, Math.PI * 2); ctx.fill();
    // Main wing with cream tips and aileron shading.
    const wing = ctx.createLinearGradient(-190, 0, 190, 0);
    wing.addColorStop(0, '#8c2b21'); wing.addColorStop(0.5, '#d94f3d');
    wing.addColorStop(1, '#8c2b21');
    ctx.fillStyle = wing;
    ctx.beginPath();
    ctx.moveTo(-196, 4); ctx.lineTo(-52, -14); ctx.lineTo(52, -14); ctx.lineTo(196, 4);
    ctx.lineTo(188, 20); ctx.lineTo(50, 8); ctx.lineTo(-50, 8); ctx.lineTo(-188, 20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f6ead2';
    ctx.fillRect(-196, 3, 26, 15); ctx.fillRect(170, 3, 26, 15);
    ctx.strokeStyle = 'rgba(70,20,16,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-150, 2); ctx.lineTo(-150, 17);
    ctx.moveTo(150, 2); ctx.lineTo(150, 17); ctx.stroke();
    // Fuselage, spine stripe and canopy glass catching the sunrise.
    const body = ctx.createLinearGradient(0, -52, 0, 44);
    body.addColorStop(0, '#e85a44'); body.addColorStop(0.55, '#c8433a');
    body.addColorStop(1, '#7e281e');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0, -62);
    ctx.bezierCurveTo(15, -48, 22, -16, 20, 18);
    ctx.bezierCurveTo(18, 40, 12, 54, 0, 56);
    ctx.bezierCurveTo(-12, 54, -18, 40, -20, 18);
    ctx.bezierCurveTo(-22, -16, -15, -48, 0, -62);
    ctx.fill();
    // Cream cheatline sweeping back along each flank.
    ctx.strokeStyle = '#f6ead2'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-13, -38); ctx.quadraticCurveTo(-19, 4, -13, 42); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(13, -38); ctx.quadraticCurveTo(19, 4, 13, 42); ctx.stroke();
    const glass = ctx.createLinearGradient(-16, -46, 16, -8);
    glass.addColorStop(0, '#ffe9b8'); glass.addColorStop(0.45, '#7fd4e8');
    glass.addColorStop(1, '#1d4a63');
    ctx.fillStyle = glass;
    ctx.beginPath(); ctx.ellipse(0, -34, 11, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(-3, -39, 4.5, 8, -0.35, Math.PI * 0.9, Math.PI * 1.7); ctx.stroke();
    // Wheels when the gear is down.
    if (state.gear) {
      ctx.strokeStyle = '#2b2b30'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-18, 22); ctx.lineTo(-34, 52);
      ctx.moveTo(18, 22); ctx.lineTo(34, 52); ctx.stroke();
      ctx.fillStyle = '#1c1c20';
      ctx.beginPath(); ctx.ellipse(-37, 58, 10, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(37, 58, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#cfd4d8';
      ctx.beginPath(); ctx.arc(-37, 58, 4, 0, 7); ctx.arc(37, 58, 4, 0, 7); ctx.fill();
    }
    // Propeller blur disc ahead of the nose and blinking nav lights.
    ctx.fillStyle = 'rgba(240,240,235,' + (0.10 + state.throttle * 0.13).toFixed(2) + ')';
    ctx.beginPath(); ctx.ellipse(0, -60, 52, 9, 0, 0, Math.PI * 2); ctx.fill();
    const blink = Math.sin(time * 5.2) > 0.55;
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath(); ctx.arc(-194, 11, blink ? 6 : 3.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#35e065';
    ctx.beginPath(); ctx.arc(194, 11, blink ? 6 : 3.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath(); ctx.arc(0, 44, blink ? 5 : 3, 0, 7); ctx.fill();
    ctx.restore();
  }

  function drawParticles(ctx, cam, particles) {
    for (const p of particles) {
      const s = project(cam, p);
      if (!s) continue;
      ctx.globalAlpha = clamp(p.life, 0, 1) * 0.85;
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(s.x, s.y, clamp(s.scale * p.size, 1, 26), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Full frame. Returns the camera so HUD can place the objective marker.
  function drawScene(ctx, width, height, state, opts) {
    const cam = makeCamera(state, opts.mode, width, height);
    drawSky(ctx, cam, opts.time);
    drawSea(ctx, cam, opts.time);
    drawTerrain(ctx, cam);
    drawRunway(ctx, cam, opts.time);
    drawTown(ctx, cam, opts.time);
    drawRings(ctx, cam, state, opts.time);
    drawClouds(ctx, cam, opts.time);
    drawParticles(ctx, cam, opts.particles || []);
    drawAircraft(ctx, cam, state, opts.time);
    return cam;
  }

  global.CinderRender = { drawScene, makeCamera, project, PALETTE };
})(typeof window !== 'undefined' ? window : globalThis);
