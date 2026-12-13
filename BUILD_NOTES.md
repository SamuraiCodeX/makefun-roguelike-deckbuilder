# Star Cartographer — Build Notes

Entry for make.fun bounty **"Make the best roguelike deckbuilder game"**
($100, slug `best-roguelike-deckbuilder-game-20261212-1600`).
Built in-session on 2026-12-13 ~00:05–00:15 UTC (07:05–07:15 WIB), after the
bounty opened (2026-12-12 16:00 UTC). Repo: `makefun-roguelike-deckbuilder`
(local folder only — no GitHub repo created here, no submission made).

## What was built

**Star Cartographer** — an original roguelike deckbuilder (vanilla JS +
canvas 2D, no libraries, no network). A cartographer maps a cursed sky;
cards are constellations, enemies are void creatures, all art drawn in code
and all sounds synthesized with WebAudio.

- `game/src/config.js` — constants, seeded PRNG (mulberry32)
- `game/src/cards.js` — 14-card catalogue, deck, draw/discard, upgrades
- `game/src/enemies.js` — 6 void creatures (incl. elite Void Herald, boss
  The Uncharted King), visible intents (ATK / BLK / STR / Frail / charging)
- `game/src/map.js` — branching 8-row star map, battles / elites / rest /
  treasure, ending at the boss
- `game/src/combat.js` — turns, 3 energy, 5-card hand, block, Vulnerable,
  Frail, strength, floating damage numbers
- `game/src/render.js` — all canvas drawing (HUD, enemies, cards, map)
- `game/src/input.js` — mouse + keyboard (1–5 play, E end turn, H help, M mute)
- `game/src/audio.js` — synthesized bleeps, no audio files
- `game/src/shots.js` — 4 staged screenshot scenes via `?shot=` (fixed seeds,
  reached by playing the game's own rules)
- `game/src/main.js` — game shell: screens, clicks, loop
- `main.ts` — Node 22 stdlib-only, copies game/ + screenshots/ to /output
  and writes dossier.json with the kit's vendored `vendor/makefun-game.ts`
  (copied verbatim, sha256 matches kit.json)
- `serve.ts`, `README.md` (3 make.fun badges), `LICENSE` (MIT),
  `.makefun/owner.json` (wallet `2BYN2LDLfwztto2s9Aia7y8LSXpFHsnPKdAMrAzqtc2f`)

Game rules: 15-card starting deck, 60 HP, 3 energy/turn, 5-card hand.
After a battle pick 1 of 3 cards (or skip); elites pay 35 starshards,
treasure 40; rest heals 18 HP or upgrades a card (+3). Boss win = run
victory with a score (rooms×100 + gold + HP×5 + deck×10).

## Verification results

- **Logic tests** — `node tests/game.test.mjs`: **14/14 PASS** (deck,
  upgrades, reshuffle, rewards, intents, vulnerable/block math, combat
  start, playing cards, unaffordable card, end turn, win detection, map
  generation/reachability, room walking, full simulated fight to win/lose).
- **Determinism** — `main.ts` run twice with `MAKEFUN_OUTPUT_DIR=out` /
  `out2`: `diff -r` **identical byte for byte**, including dossier.json
  (435,966 bytes, under the 1.5 MiB cap).
- **Screenshots** — 4 JPEGs, all 1280×800, all under 256 KiB:
  `1-cover.jpg` 65,161 B (mid-combat, 2 enemies with intents, hand, energy
  orb, block, END TURN), `2-map.jpg` 74,121 B (branching map, path taken,
  available rooms ringed), `3-reward.jpg` 60,267 B (pick-1-of-3 cards),
  `4-boss.jpg` 70,982 B (boss fight, ATK 20 intent, low HP). Real renders
  of the game's own code in headless Chromium, never edited.
- **No network references** — `grep -E "https?://" game/` finds none.
- **Browser smoke test** — Playwright drove the real game: title → map →
  room click → combat (5 cards, 3 energy) → key `1` plays a card
  (hand 4, energy 2) → `E` ends turn (turn 2, hand 5, energy 3).
  **Zero page errors.**
- `game/` total 71,611 bytes, 12 files — far under the gate caps.

## Problems encountered and fixes

1. **Headless Chrome fails directly** (`Hatch WebGL domain policy is required
   for browser startup`) and the sandboxed Chromium cannot reach host
   loopback (`ERR_CONNECTION_REFUSED` on 127.0.0.1). Solved: Playwright
   (cached in `~/.npm/_npx/.../playwright-core`) with
   `executablePath: /opt/hatch/bin/hatch-chromium-sandbox` loading the game
   over `file://` with `--allow-file-access-from-files`. Screenshots are
   still real renders of the game's code in a browser.
2. **Bug found by the browser, not the tests**: `shots.js` imported
   `damageEnemy` from `combat.js`, which does not export it (it lives in
   `enemies.js`). Fixed the import.
3. **Card names clipped by the cost orb** ("Starlight Guard" → "tarlight
   Guard") in the first screenshots. Fixed by offsetting/smaller name font.
4. **"Floor 0 / 8" in staged shots** (map row was -1). Staging now walks
   real rooms so the HUD reads Floor 1/8, 2/8, 8/8.
5. **Floating damage numbers faded before the screenshot** (taken at
   1.2 s, float life ~0.8 s). Staged floats now live 1.6 s.
6. **"YOU" label overlapped the room label above it** on the map. Moved
   to the right of the node.
7. **Intent damage did not scale with map row** (only HP did). `chooseIntent`
   now scales attack/block/buff amounts by the row factor.
8. `@napi-rs/canvas` is **not** installed and was not needed — Chrome
   rendering worked via Playwright (see 1). Nothing was installed from the
   network.

## Still to do (for the parent agent)

- Create the GitHub repo `SamuraiCodeX/makefun-roguelike-deckbuilder`,
  push this folder, set the repo About (website on make.fun + topic
  `makefun`), bundle transcripts, run `makefun check`, and submit before
  the round-2 cutoff (11:00 WIB, 2026-12-13). Nothing was submitted from
  this session and no GitHub repo was created.
