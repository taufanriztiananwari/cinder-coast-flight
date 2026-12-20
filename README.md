# Cinder Coast Flight — dawn ring run over a volcanic archipelago

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/taufanriztiananwari/cinder-coast-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/taufanriztiananwari/cinder-coast-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

Entry for the make.fun bounty **"Make the best flight game"**:
https://make.fun/bounty/best-flight-game-20261219-1200

A complete, original flight game that runs offline in a desktop browser from
its own files — no network, no libraries, no assets. At sunrise over the
Cinder Coast archipelago you fly a little red bush plane through a course of
glowing rings — over the harbour town, around Gullspire, along the shoulder
of smoking Mount Cinder — then bring her home to **Emberfield RWY 09**.
Throttle and turn discipline matter: banked lift turns the nose, slow flight
stalls, the crosswind freshens every sortie, fuel is finite, and the landing
is graded from **BUTTER** to a collapsed gear.

## Play

Open `game/index.html` in a browser, or serve it locally:

    node serve.ts --port 8094   # then open http://localhost:8094

- **← → / A D** bank and turn, **↑ ↓ / W S** pitch (pull to climb),
  **Shift / Ctrl** or the **mouse wheel** works the throttle — or just fly
  with the **mouse**: offset from centre banks and pitches.
- **C** swaps chase view and the lit six-gauge cockpit, **G** gear,
  **F** flaps, **B** brake, **P** pause, **H** help, **M** sound, **R** restart.
- Three sorties: Harbour Circuit (6 rings), Cinder Shoulder (8 rings, more
  wind), Dusk Grand Tour (10 rings, tight fuel). Dead-centre rings and quick
  splits pay combo bonuses; landing, time and leftover fuel pay at the end.
- HUD: compass tape, airspeed and altitude tapes, vertical speed, fuel /
  hull / throttle, gear and flap state, a chart of the archipelago, and an
  objective diamond with range. Stall horn, engine note and wind are
  synthesized with WebAudio.

## Build the submission dossier

    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

Copies `game/` and `screenshots/` into `out/` and writes `dossier.json`
with the vendored make.fun library. Screenshots can be retaken with
`node serve.ts --port 8094` + `node take-shots.mjs` (headless Chromium);
the flight model is covered by `node qa-test.mjs`, whose autopilot flies
and lands all three sorties through the real engine.

## Layout

- `game/index.html` + `game/css/style.css` — page shell and overlay cards
- `game/js/world.js` — deterministic archipelago: island heightfield, runway,
  ring course, harbour town, lighthouse, clouds (pure data, no DOM)
- `game/js/engine.js` — flight model and mission rules: thrust, drag, stall,
  banked turns, wind and gusts, fuel, ring scoring, touchdown grading
- `game/js/render3d.js` — hand-rolled canvas 3D: dawn sky, sea, island mesh,
  town, rings, runway, chase-view aircraft
- `game/js/hud.js` — compass, tapes, minimap, objective marker, cockpit gauges
- `game/js/input.js`, `audio.js`, `shots.js`, `main.js` — keyboard/mouse
  controls, synthesized sound, deterministic screenshot poses, game loop
- `main.ts`, `vendor/makefun-game.ts` — dossier builder (kit starter)
- `qa-test.mjs`, `take-shots.mjs`, `shots.json` — QA and screenshot tooling
