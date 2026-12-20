# Submission — Cinder Coast Flight

Bounty: https://make.fun/bounty/best-flight-game-20261219-1200
Deadline final: **Minggu 20 Des 2026 19:00 WIB** (2026-12-20T12:00:00Z).
Fee masuk $0 — berhenti bila diminta bayar. Last submission counts,
maks 10/hari UTC, 20 total.

## Repo usulan
- Owner: `taufanriztiananwari` · Nama: **`cinder-coast-flight`** (publik,
  dibuat baru setelah bounty dibuka 19 Des 2026 19:00 WIB — jangan pakai
  repo lama; badge rank/reward di README sudah menunjuk owner/repo ini,
  bila nama repo berubah, badge di README wajib disesuaikan).
- About → Website: `https://make.fun/bounty/best-flight-game-20261219-1200`
- About → Topics: `makefun`
- Description usulan: `Cinder Coast Flight — a dawn ring-run flight game over a volcanic archipelago. Entry for the make.fun best flight game bounty.`

## File yang di-push (dari folder ini)
`main.ts`, `vendor/makefun-game.ts`, `game/` (index.html, css/, js/),
`screenshots/` (1-cover, 2-rings, 3-cockpit, 4-landing), `README.md`,
`LICENSE`, `.gitignore`, `serve.ts`, `shots.json`, `take-shots.mjs`,
`qa-test.mjs`, `PIPELINE.md`, `05-teks-submission.md`.
JANGAN push: `kit/`, `kit.tar.gz`, `out/`, `transcripts.tar.gz`,
`dossier.json` (sudah di .gitignore).

## Teks submission (siap tempel)
Judul: `Cinder Coast Flight — Dawn Ring Run`

Deskripsi:
> Cinder Coast Flight is a complete, original flight game that plays
> offline in a desktop browser. At sunrise over a volcanic archipelago you
> fly a little red bush plane through a course of glowing rings — over the
> harbour town with its lit windows, around Gullspire, along the lava-seamed
> shoulder of Mount Cinder — then bring her home to Emberfield RWY 09.
> Throttle and turn discipline matter: banked lift turns the nose, slow
> flight stalls and drops it, a freshening crosswind and gusts push you off
> line, fuel is finite, and the landing is graded from BUTTER to a collapsed
> gear, with every crash explained. Three sorties (6, 8 and 10 rings) tighten
> the fuel and wind; dead-centre rings and quick splits pay combo bonuses,
> and landing, time and leftover fuel pay at the debrief. Chase view and a
> lit six-gauge cockpit swap with one key; the HUD carries a compass tape,
> airspeed and altitude tapes, vertical speed, fuel/hull/throttle, gear and
> flap state, an archipelago chart and an objective diamond with range.
> Everything is procedural canvas 3D — dawn sky, glittering sea, island
> mesh, lighthouse beam, turning wind turbines — with synthesized engine,
> wind and stall-horn audio. Keyboard and mouse, zero network requests,
> zero dependencies. The flight model is pure logic: an autopilot in the QA
> suite flies and butter-lands all three sorties through the real engine.

## Langkah tersisa (butuh Bapak / induk) — sebelum 19:00 WIB hari ini
1. Buat repo publik `taufanriztiananwari/cinder-coast-flight`, set About
   Website + topic `makefun` seperti di atas, push file terdaftar.
2. Bundle transkrip sesi (top-level + subagent ini) pakai CLI kit
   `makefun.mjs bundle` dengan system prompt + redaksi data pribadi, lalu
   `node cli/makefun.mjs check --kit <kit> --repo <repo> --transcripts
   transcripts.tar.gz` harus **0 FAIL** (saat ini 7 PASS / 1 FAIL
   transcripts_present / 16 SKIP / 5 at-submission).
3. Bila form/check meminta bukti kepemilikan repo: tambahkan
   `.makefun/owner.json` berisi wallet Solana akun Bapak (jangan karang
   alamatnya) lalu push ulang sebelum submit.
4. Submit via Chrome di halaman bounty: repository owner
   `taufanriztiananwari`, repo `cinder-coast-flight`, commit ter-push,
   judul + deskripsi di atas, bundle transkrip terlampir.
5. Tanda tangan Phantom **satu per satu, fee $0** — berhenti dan lapor bila
   muncul permintaan bayar/transaksi berapa pun.
