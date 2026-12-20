# Pipeline — Cinder Coast Flight (make.fun "Make the best flight game")

Bounty: https://make.fun/bounty/best-flight-game-20261219-1200 — hadiah $100
(50 tempat berbayar: 1st $20 … 15th–50th $1), fee masuk $0 (terverifikasi
induk), dibuka 19 Des 2026 19:00 WIB, tutup final Minggu 20 Des 2026
19:00 WIB (kit: 2026-12-20T12:00:00Z), last submission counts, maks
10/hari UTC, 20 total. Kit resmi diunduh publik dari
`https://make.fun/c/best-flight-game-20261219-1200/kit` → `kit.tar.gz`
(9.151.983 byte), diekstrak ke `kit/` (tidak di-push, ada di .gitignore).

## Tahap 1 — Analyst
Syarat juri (RULES kit): game penerbangan lengkap terlihat di screenshot —
cockpit/chase view di atas terrain yang dikenali, pesawat dalam frame
dengan instrumen menyala, runway atau ring target di depan, altitude +
speed + heading di HUD. Dinilai berpasangan dari contact sheet screenshot
+ outline source: (1) kelengkapan terlihat, (2) fun/depth, (3) feel/polish,
(4) look/originality, (5) struktur source. Batas: `game/` statis tanpa
request jaringan, index.html ≤1 MiB, source text dossier ≤163.840 byte,
3–4 screenshot ≤262.144 byte/sisi panjang ≤1280/sisi pendek ≥480,
`main.ts` root Node 22 stdlib, `vendor/makefun-game.ts` utuh dari kit,
LICENSE OSI di root, README 3 badge live make.fun + tautan bounty, About
Website bounty + topic `makefun`, transkrip wajib, repo publik dibuat
setelah kompetisi dibuka. Keputusan: ring-run fajar di kepulauan vulkanik
orisinal (bukan sim kaku, bukan arcade datar) — ring emas berurutan memberi
tujuan terbaca di screenshot, landing RWY 09 memberi akhir misi yang
dinilai, fuel/angin/stall memberi keputusan, chase + cockpit memberi dua
sudut instrumen menyala.

## Tahap 2 — Architect
Dunia dan fisika murni tanpa DOM (`world.js` heightfield kepulauan
deterministik + runway + course ring + kota; `engine.js` model terbang +
aturan misi) supaya autopilot bisa menerbangkan sortie utuh di Node.
Renderer canvas 3D proyeksi sendiri (`render3d.js`, painter-sorted),
instrumen (`hud.js`: kompas, tape speed/altitude, minimap, gauge kokpit),
`input.js` keyboard+mouse, `audio.js` synth WebAudio, `shots.js` pose
screenshot deterministik, `main.js` loop + layar. File kecil satu tugas =
outline dossier terbaca juri. Aturan: 3 sortie (6/8/10 ring, fuel
100/88/76, crosswind naik), stall <27 m/s, ring 500 + centre 250 + combo,
landing dinilai butter/firm/hard atau crash dengan sebab jelas.

## Tahap 3 — Developer
Starter kit disalin: `main.ts` (komentar pembuka diganti nama game),
`vendor/makefun-game.ts` utuh tanpa diubah, `LICENSE` MIT, `serve.ts`.
Game ditulis dari nol di `game/` (10 file, 88.137 byte source): terrain
mesh kepulauan (pantai, ladang patchwork, hutan, batu, cinder berurat lava,
salju), laut berkilau matahari, langit fajar + matahari terbit + awan
puffy + bintang, kota pelabuhan 64 rumah beratap miring berjendela menyala,
340 pohon, perahu, turbin angin berputar, mercusuar ber-beam, menara
kontrol, runway 09/27 lengkap (centreline, piano keys, edge lights, PAPI),
ring bercahaya ber-beacon, pesawat bush-plane merah chase view (banking,
gear, nav light berkedip) + kokpit six-pack gauge menyala. Fisika: thrust/
drag/gravitasi, banked turn, stall nose-drop, angin silang + gust (lebih
parah dekat vulkano), fuel, gear/flaps/brake, touch-and-go, crash beralasan.
Suara synth: mesin mengikuti throttle, desis angin, chime ring, klakson
stall, thump landing, fanfare. Kontrol keyboard penuh + mouse flight +
wheel throttle.

## Tahap 4 — QA Auditor
`node qa-test.mjs`: **23 pass / 0 fail**.
- Unit: bench runway rata di elevasi lapangan, Mount Cinder 335 m, laut di
  bawah nol, kota 64 rumah/340 pohon/perahu/46 awan, semua ring bebas
  terrain, cruise membakar fuel, stall menjatuhkan hidung, banking memutar
  heading, fuel habis = glide + peringatan, ring dead-centre 750 poin.
- Matriks touchdown 7 kasus: butter/firm benar; gear-up, melintang runway,
  overspeed, slammed, ditching semua ditolak dengan sebab.
- **Autopilot menerbangkan dan mendaratkan ketiga sortie utuh** lewat
  engine asli: Sortie 1 landed 6/6 ring, skor 6.875, 3:04, fuel 69%,
  BUTTER; Sortie 2 landed 8/8, skor 9.426, 3:36, fuel 52%, BUTTER;
  Sortie 3 landed 10/10, skor 10.433, 5:14, fuel 22%, BUTTER.
  (QA menemukan dan memperbaiki: bakar fuel awal terlalu boros — habis
  ~67 detik; falloff pulau terlalu landai — kepulauan menyatu jadi daratan;
  perahu di area yang ternyata darat.)
- Determinisme: input identik → sortie identik byte-for-byte di angka.
- Scan statis: 0 URL/fetch/WebSocket/@import di `game/`; source text
  88.137 byte < cap 163.840.
- Browser smoke (Playwright headless, `take-shots.mjs`): 4 screenshot
  1280×720 (138.121 / 122.176 / 123.448 / 108.041 byte, semua <262.144),
  0 console error, 0 request keluar localhost; terbang sungguhan: take off
  → bank → pitch → throttle → kokpit → gear up → pause → resume, tetap
  airborne sehat. Keempat screenshot diperiksa visual satu per satu dan
  diperbaiki dua putaran (kompas kosong di heading non-kelipatan 5,
  pesawat terbaca dari depan, runway kokpit terlalu jauh, panel kemenangan
  menutupi pesawat, tombol sudut menutupi minimap).
- Dossier: `MAKEFUN_OUTPUT_DIR=out node main.ts` sukses dua kali,
  `out/dossier.json` 747.199 byte (<1.572.864), **byte-identik antar-run**
  (cmp bersih, sha256 8b390783…).

## Tahap 5 — Submission Specialist
Kit check resmi dijalankan lokal (tanpa login/submit):
`node kit/best-flight-game-20261219-1200-kit/cli/makefun.mjs check
--kit kit/best-flight-game-20261219-1200-kit --repo . --worktree`
→ **7 passed, 1 failed, 16 skipped, 5 checked at submission**.
Satu-satunya FAIL = `transcripts_present` (bundle transkrip belum dibuat —
memang langkah induk setelah subagent selesai, agar sesi ini ikut).
PASS termasuk competition_open, license_osi, entrypoint, screenshot_caps,
dossier_size, entry_vendor. SKIP repo_readme karena belum ada remote;
README sudah memuat 3 badge persis format RULES untuk repo usulan
`taufanriztiananwari/cinder-coast-flight` + tautan bounty. 5 "at
submission" = repo publik/milik/dibuat-setelah-dibuka/commit ter-push/
bukan duplikat. Tidak ada login/join/bayar/submit/wallet/repo yang dibuat.
Sisa langkah ada di `05-teks-submission.md` — tenggat hari ini 19:00 WIB.
