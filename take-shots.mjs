// take-shots.mjs — captures the four real screenshots from the running game.
// Usage: node serve.ts --port 8094 (in another shell) then: node take-shots.mjs
// Drives headless Chromium via playwright-core against the local dev server,
// waits for window.__shotReady, saves 1280x720 JPEGs under the 256 KiB gate,
// fails on any console error or external request, then smoke-flies the game.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

const require = createRequire('/home/hatch/workspace/qa5-gullrock/node_modules/playwright-core/package.json');
const { chromium } = require('playwright-core');

const shots = JSON.parse(readFileSync(new URL('./shots.json', import.meta.url), 'utf8'));
const base = 'http://localhost:8094/index.html';
const MAX_BYTES = 262144;
let problems = 0;

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('console', (msg) => {
  if (msg.type() === 'error') { console.log('console error:', msg.text()); problems++; }
});
page.on('pageerror', (err) => { console.log('page error:', String(err)); problems++; });
page.on('request', (req) => {
  if (!req.url().startsWith('http://localhost:8094/') && !req.url().startsWith('data:')) {
    console.log('EXTERNAL REQUEST:', req.url()); problems++;
  }
});
for (const shot of shots) {
  await page.goto(base + shot.query, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  let quality = 88;
  let buf = await page.screenshot({ type: 'jpeg', quality });
  while (buf.length > MAX_BYTES && quality > 58) {
    quality -= 5;
    buf = await page.screenshot({ type: 'jpeg', quality });
  }
  writeFileSync(new URL('./screenshots/' + shot.name, import.meta.url), buf);
  console.log(shot.name, buf.length, 'bytes', 'quality', quality);
  if (buf.length > MAX_BYTES) problems++;
}

// Smoke-fly for real: take off, bank, pitch, throttle, swap to cockpit,
// pause and resume, and confirm the sortie is still airborne and sane.
await page.goto(base, { waitUntil: 'load' });
await page.waitForTimeout(600);
await page.click('#start-btn');
await page.waitForTimeout(400);
const before = await page.evaluate(() => ({
  screen: window.__cinder.screen, x: window.__cinder.state.x,
  speed: window.__cinder.state.speed }));
await page.keyboard.down('ArrowRight');
await page.waitForTimeout(1100);
await page.keyboard.up('ArrowRight');
await page.keyboard.down('ArrowDown');
await page.waitForTimeout(700);
await page.keyboard.up('ArrowDown');
await page.keyboard.down('Shift');
await page.waitForTimeout(600);
await page.keyboard.up('Shift');
await page.keyboard.press('c'); // cockpit
await page.waitForTimeout(500);
await page.keyboard.press('g'); // gear up
await page.keyboard.press('p'); // pause
await page.waitForTimeout(300);
const paused = await page.evaluate(() => window.__cinder.screen);
await page.keyboard.press('p'); // resume
await page.waitForTimeout(900);
const after = await page.evaluate(() => ({
  screen: window.__cinder.screen, x: window.__cinder.state.x,
  y: window.__cinder.state.y, speed: window.__cinder.state.speed,
  heading: window.__cinder.state.heading, gear: window.__cinder.state.gear }));
console.log('smoke: start', JSON.stringify(before), '| paused:', paused,
  '| after flying', JSON.stringify(after));
if (before.screen !== 'flying' || paused !== 'paused') problems++;
if (after.screen !== 'flying' || after.speed < 25 || after.gear !== false) problems++;
if (Math.abs(after.x - before.x) < 60) problems++;

await browser.close();
console.log(problems ? `done with ${problems} problem(s)` : 'done, 0 problems');
process.exit(problems ? 1 : 0);
