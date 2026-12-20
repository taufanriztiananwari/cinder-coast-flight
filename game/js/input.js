// input.js — keyboard and mouse flight controls for Cinder Coast Flight.
// Arrows / WASD steer, Shift-Ctrl or wheel work the throttle, mouse position
// can fly the plane too; C camera, G gear, F flaps, B brake, P pause, H help.
(function (global) {
  'use strict';
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false, wheel: 0 };
  let onAction = () => {};

  function attach(canvas, actionHandler) {
    onAction = actionHandler;
    global.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        event.preventDefault();
      }
      if (!event.repeat) {
        if (key === 'c') onAction('camera');
        else if (key === 'g') onAction('gear');
        else if (key === 'f') onAction('flaps');
        else if (key === 'p' || key === 'escape') onAction('pause');
        else if (key === 'h') onAction('help');
        else if (key === 'm') onAction('mute');
        else if (key === 'r') onAction('restart');
        else if (key === 'enter') onAction('confirm');
        else if (key >= '1' && key <= '3') onAction('level' + key);
      }
      keys.add(key);
    });
    global.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
    global.addEventListener('blur', () => keys.clear());
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      mouse.active = true;
    });
    canvas.addEventListener('mouseleave', () => { mouse.active = false; });
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      mouse.wheel += event.deltaY < 0 ? 0.09 : -0.09;
    }, { passive: false });
    canvas.addEventListener('mousedown', () => onAction('canvasClick'));
  }

  // Merge keyboard and mouse into one flight input for the engine.
  function readInput() {
    let pitch = 0, roll = 0, throttleDelta = 0;
    if (keys.has('arrowup') || keys.has('w')) pitch -= 1;    // push: nose down
    if (keys.has('arrowdown') || keys.has('s')) pitch += 1;  // pull: nose up
    if (keys.has('arrowleft') || keys.has('a') || keys.has('q')) roll -= 1;
    if (keys.has('arrowright') || keys.has('d') || keys.has('e')) roll += 1;
    if (keys.has('shift')) throttleDelta += 0.55;
    if (keys.has('control')) throttleDelta -= 0.55;
    if (keys.has('pageup')) throttleDelta += 0.55;
    if (keys.has('pagedown')) throttleDelta -= 0.55;
    if (mouse.active && pitch === 0 && roll === 0) {
      // Mouse flight: offset from centre banks and pitches gently.
      const dead = 0.08;
      if (Math.abs(mouse.x) > dead) roll = Math.max(-1, Math.min(1, mouse.x * 1.5));
      if (Math.abs(mouse.y) > dead) pitch = Math.max(-1, Math.min(1, -mouse.y * 1.25));
    }
    throttleDelta += mouse.wheel * 4;
    mouse.wheel = 0;
    return { pitch, roll, throttleDelta,
      brake: keys.has('b') || keys.has(' ') };
  }

  global.CinderInput = { attach, readInput };
})(typeof window !== 'undefined' ? window : globalThis);
