[![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/SamuraiCodeX/makefun-roguelike-deckbuilder/rank.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/SamuraiCodeX/makefun-roguelike-deckbuilder/reward.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600)

# Star Cartographer — a roguelike deckbuilder

You are the last cartographer of a sky gone wrong. Chart the void, fight its
creatures with constellations, and map your way to the Uncharted King.

A complete roguelike deckbuilder that runs entirely offline in desktop
Chrome: a 15-card starting deck, 3 energy and a 5-card hand each turn,
enemies whose intents are shown before they act, and a branching star map
of battles, elites, rest stops and treasures that ends at a boss.

## How to play

- **Mouse or keys 1–5** play cards (attack cards strike the first living
  enemy; click a card, then click an enemy, to aim). **E** ends your turn.
- Each turn you get **3 Energy** and draw up to **5 cards**. Block resets
  each turn; unspent cards go to the discard pile.
- **Enemy intents** float above each creature: ATK is the damage coming,
  BLK is their guard, STR makes them hit harder, Frail weakens the Block
  you gain, and charging… means a heavy hit next turn.
- Clear rooms on the **star map** to reach the Boss. After a battle, pick
  one of three cards to grow your deck — or skip. Rest heals 18 HP or
  upgrades a card. Treasure pays 40 starshards.
- **H** shows help, **M** toggles the synthesized sound, **R** restarts
  after a run ends.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files (vanilla JS +
canvas 2D), and `main.ts` (Node 22, stdlib only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/src/config.js` — constants and the seeded PRNG
- `game/src/cards.js` — the card catalogue, deck and draw rules
- `game/src/enemies.js` — void creatures and their intents
- `game/src/map.js` — the branching star map
- `game/src/combat.js` — turn flow, energy, hand, damage
- `game/src/render.js` — all canvas drawing
- `game/src/input.js` — mouse and keyboard
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/shots.js` — staged screenshot scenes (fixed seeds)
- `game/src/main.js` — game shell: screens, clicks, loop
- `tests/game.test.mjs` — logic tests (`node tests/game.test.mjs`)

All names, art (drawn in code) and sounds are original. MIT licensed.
