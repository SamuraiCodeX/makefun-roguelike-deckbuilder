// Star Cartographer — the game shell.
// One job: own the game state, run the screens, answer clicks and keys,
// and drive the render loop. The rules live in combat.js / map.js /
// cards.js / enemies.js; the pixels live in render.js.

import { CANVAS_WIDTH, CANVAS_HEIGHT, PLAYER_MAX_HP, mulberry32, clamp } from './config.js';
import { STARTING_DECK, makeCard, rollRewardCards, cardStats } from './cards.js';
import { generateMap, enterRoom, completeRoom, roomsCleared } from './map.js';
import { newCombat, playCard, endTurn, firstAliveEnemy } from './combat.js';
import {
  drawBackground, drawHud, drawEnergyAndEndTurn, drawHand, drawPiles,
  drawFloats, drawTitle, drawMap, drawReward, drawRest,
  drawEnd, drawHelp, drawEnemy, layoutEnemies,
} from './render.js';
import { canvasPoint, inside, makePointer, keyName } from './input.js';
import { stageShot, SHOT_NAMES } from './shots.js';
import {
  ensureAudio, toggleMute, soundPlayCard, soundHit, soundBlock,
  soundTurn, soundWin, soundLose, soundClick,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

/** The whole game, in one object. */
const game = {
  screen: 'title', // title | map | combat | reward | rest | end
  run: null,
  combat: null,
  reward: null,
  time: 0,
  help: false,
  hover: { card: -1, enemy: -1, end: false, room: null, rewardCard: -1, skip: false, heal: false, upgrade: false },
  ui: { cardRects: [], enemyRects: [], endRect: null, roomRects: [], rewardCardRects: [], skipRect: null, healRect: null, upgradeRect: null },
  logLines: [],
};

/** Start a brand-new run from a fresh seed. */
export function newRun(seed) {
  const rand = mulberry32(seed);
  return {
    seed,
    rand,
    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    gold: 0,
    deck: STARTING_DECK.map(makeCard),
    map: generateMap(rand),
    roomsCleared: 0,
    won: false,
  };
}

/** Begin a run and show the star map. */
function startRun() {
  game.run = newRun((Date.now() % 2147483647) || 7);
  game.combat = null;
  game.reward = null;
  game.screen = 'map';
  game.logLines = ['The run begins. Choose your first room.'];
  announce('Run started. Choose a room on the star map.');
}

/** Announce a line for screen readers. */
function announce(line) {
  if (statusEl) statusEl.textContent = line;
}

/** Push a line to the combat log (kept short). */
function log(line) {
  game.logLines.push(line);
  if (game.logLines.length > 5) game.logLines.shift();
  announce(line);
}

/** Enter a map room and open its encounter. */
function enterMapRoom(room) {
  const run = game.run;
  if (!enterRoom(run.map, room)) return;
  soundClick();
  if (room.type === 'battle' || room.type === 'elite' || room.type === 'boss') {
    game.combat = newCombat(run.rand, run.deck, room.type, room.row, run.hp, run.maxHp);
    layoutEnemies(game.combat);
    game.screen = 'combat';
    game.logLines = [`Floor ${room.row + 1}: ${room.type === 'boss' ? 'the Boss' : room.type === 'elite' ? 'an Elite' : 'a battle'} begins.`];
    announce(game.logLines[0]);
  } else if (room.type === 'rest') {
    game.screen = 'rest';
    announce('A quiet clearing. Rest or sharpen a card.');
  } else if (room.type === 'treasure') {
    run.gold += 40;
    game.reward = { cards: rollRewardCards(run.rand), gold: 40, treasure: true };
    game.screen = 'reward';
    announce('Treasure! Forty starshards, and a card to take.');
  }
}

/** A combat was won: pay out, then offer a card — or end the run at the boss. */
function onCombatWon() {
  const run = game.run;
  const combat = game.combat;
  run.hp = combat.hp;
  completeRoom(run.map);
  run.roomsCleared = roomsCleared(run.map);
  const room = run.map.current;
  if (room.type === 'boss') {
    run.won = true;
    game.screen = 'end';
    soundWin();
    announce('Victory! The sky is mapped.');
    return;
  }
  const gold = room.type === 'elite' ? 35 : 20;
  run.gold += gold;
  game.reward = { cards: rollRewardCards(run.rand), gold, treasure: false };
  game.screen = 'reward';
  soundWin();
  announce(`Victory! ${gold} starshards. Choose a card.`);
}

/** A combat was lost: the run ends. */
function onCombatLost() {
  const run = game.run;
  run.hp = 0;
  game.screen = 'end';
  soundLose();
  announce('Defeat. The map fades.');
}

/** Take a reward card (or skip) and return to the map. */
function takeReward(index) {
  const run = game.run;
  if (index >= 0) {
    run.deck.push(game.reward.cards[index]);
    log(`Added ${game.reward.cards[index].id} to your deck.`);
  }
  completeRoom(run.map);
  run.roomsCleared = roomsCleared(run.map);
  game.reward = null;
  game.screen = 'map';
  soundClick();
}

/** Rest: heal 18 HP. */
function restHeal() {
  const run = game.run;
  run.hp = clamp(run.hp + 18, 0, run.maxHp);
  completeRoom(run.map);
  run.roomsCleared = roomsCleared(run.map);
  game.screen = 'map';
  soundClick();
  log('You rest. +18 HP.');
}

/** Rest: upgrade one random un-upgraded card. */
function restUpgrade() {
  const run = game.run;
  const plain = run.deck.filter((c) => !c.upgraded);
  if (plain.length > 0) {
    const card = plain[Math.floor(run.rand() * plain.length)];
    card.upgraded = true;
    log(`Upgraded ${card.id}.`);
  }
  completeRoom(run.map);
  run.roomsCleared = roomsCleared(run.map);
  game.screen = 'map';
  soundClick();
}

// ---- rendering -------------------------------------------------------------

function drawCombat(time) {
  const combat = game.combat;
  const run = game.run;
  drawBackground(ctx, time);
  drawHud(ctx, run, combat);
  // Enemies.
  game.ui.enemyRects = combat.enemies.map((enemy) => {
    drawEnemy(ctx, enemy, enemy.x, enemy.y, time, game.hover.enemy === enemy);
    const r = enemy.boss ? 62 : enemy.elite ? 52 : 42;
    return { x: enemy.x - r - 12, y: enemy.y - r - 12, w: (r + 12) * 2, h: (r + 12) * 2 + 70, enemy };
  });
  // Block bubble over the player.
  if (combat.block > 0) {
    ctx.save();
    ctx.fillStyle = '#274b8f';
    ctx.beginPath();
    ctx.arc(640, 500, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7fb2ff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#cfe4ff';
    ctx.font = "bold 16px Georgia, 'Times New Roman', serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(combat.block), 640, 501);
    ctx.fillStyle = '#9fb4ff';
    ctx.font = "11px Georgia, 'Times New Roman', serif";
    ctx.fillText('BLOCK', 640, 534);
    ctx.restore();
  }
  // Combat log.
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = "13px Georgia, 'Times New Roman', serif";
  game.logLines.forEach((line, i) => {
    ctx.fillStyle = `rgba(201,212,255,${0.95 - i * 0.16})`;
    ctx.fillText(line, 24, 84 + i * 20);
  });
  ctx.restore();
  // Hand, piles, energy, end turn.
  game.ui.cardRects = drawHand(ctx, combat, game.hover.card);
  drawPiles(ctx, combat);
  drawEnergyAndEndTurn(ctx, combat, game.hover.end);
  game.ui.endRect = { x: 1150, y: 668, w: 110, h: 52 };
  drawFloats(ctx, combat, time);
}

function render(time) {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  if (game.screen === 'title') {
    drawTitle(ctx, time);
  } else if (game.screen === 'map') {
    drawBackground(ctx, time);
    drawHud(ctx, game.run, game.combat);
    game.ui.roomRects = drawMap(ctx, game.run.map, game.hover.room);
  } else if (game.screen === 'combat') {
    drawCombat(time);
  } else if (game.screen === 'reward') {
    drawBackground(ctx, time);
    drawHud(ctx, game.run, game.combat);
    const out = drawReward(ctx, game.reward, game.hover.rewardCard, game.hover.skip);
    game.ui.rewardCardRects = out.cardRects;
    game.ui.skipRect = out.skipRect;
  } else if (game.screen === 'rest') {
    drawBackground(ctx, time);
    drawHud(ctx, game.run, game.combat);
    const out = drawRest(ctx, game.run, game.hover.heal, game.hover.upgrade);
    game.ui.healRect = out.healRect;
    game.ui.upgradeRect = out.upgradeRect;
  } else if (game.screen === 'end') {
    drawEnd(ctx, game.run, game.run.won, time);
  }
  if (game.help) drawHelp(ctx);
}

// ---- input -----------------------------------------------------------------

function hoverAt(p) {
  const h = game.hover;
  h.card = -1;
  h.enemy = null;
  h.end = false;
  h.room = null;
  h.rewardCard = -1;
  h.skip = false;
  h.heal = false;
  h.upgrade = false;
  if (game.screen === 'combat' && game.combat) {
    for (const r of game.ui.cardRects) if (inside(p, r)) h.card = r.index;
    for (const r of game.ui.enemyRects) if (inside(p, r)) h.enemy = r.enemy;
    if (game.ui.endRect && inside(p, game.ui.endRect)) h.end = true;
  } else if (game.screen === 'map') {
    for (const r of game.ui.roomRects) if (inside(p, r)) h.room = r.room;
  } else if (game.screen === 'reward') {
    for (const r of game.ui.rewardCardRects) if (inside(p, r)) h.rewardCard = r.index;
    if (game.ui.skipRect && inside(p, game.ui.skipRect)) h.skip = true;
  } else if (game.screen === 'rest') {
    if (game.ui.healRect && inside(p, game.ui.healRect)) h.heal = true;
    if (game.ui.upgradeRect && inside(p, game.ui.upgradeRect)) h.upgrade = true;
  }
}

function playCardAt(index, target) {
  const combat = game.combat;
  if (!combat || combat.phase !== 'player') return;
  const card = combat.hand[index];
  if (!card) return;
  const stats = cardStats(card);
  const needsTarget = stats.effect === 'damage' || stats.effect === 'wound' || stats.effect === 'siphon';
  if (needsTarget && !target) {
    combat.selected = index;
    return;
  }
  if (playCard(combat, index, target)) {
    if (needsTarget) soundHit();
    else if (stats.effect === 'block') soundBlock();
    else soundPlayCard();
    log(combat.log[combat.log.length - 1]);
    if (combat.phase === 'won') onCombatWon();
  }
}

function onClick(event) {
  ensureAudio();
  const p = canvasPoint(canvas, event);
  if (game.help) {
    game.help = false;
    return;
  }
  if (game.screen === 'title') {
    startRun();
    return;
  }
  if (game.screen === 'end') {
    startRun();
    return;
  }
  if (game.screen === 'map') {
    for (const r of game.ui.roomRects) {
      if (inside(p, r) && r.room.available) {
        enterMapRoom(r.room);
        return;
      }
    }
    return;
  }
  if (game.screen === 'reward') {
    for (const r of game.ui.rewardCardRects) {
      if (inside(p, r)) {
        takeReward(r.index);
        return;
      }
    }
    if (game.ui.skipRect && inside(p, game.ui.skipRect)) takeReward(-1);
    return;
  }
  if (game.screen === 'rest') {
    if (game.ui.healRect && inside(p, game.ui.healRect)) restHeal();
    else if (game.ui.upgradeRect && inside(p, game.ui.upgradeRect)) restUpgrade();
    return;
  }
  if (game.screen === 'combat' && game.combat) {
    const combat = game.combat;
    if (game.ui.endRect && inside(p, game.ui.endRect)) {
      if (endTurn(combat)) {
        soundTurn();
        log(combat.log[combat.log.length - 1]);
        if (combat.phase === 'lost') onCombatLost();
      }
      return;
    }
    // Clicking an enemy: play the selected card on it.
    for (const r of game.ui.enemyRects) {
      if (inside(p, r) && !r.enemy.dead) {
        if (combat.selected >= 0) playCardAt(combat.selected, r.enemy);
        return;
      }
    }
    // Clicking a card: select it, or play it at once when it needs no target.
    for (const r of game.ui.cardRects) {
      if (inside(p, r)) {
        const stats = cardStats(combat.hand[r.index]);
        const needsTarget = stats.effect === 'damage' || stats.effect === 'wound' || stats.effect === 'siphon';
        if (needsTarget) {
          combat.selected = combat.selected === r.index ? -1 : r.index;
          soundClick();
        } else {
          playCardAt(r.index, null);
        }
        return;
      }
    }
    combat.selected = -1;
  }
}

function onKey(event) {
  const key = keyName(event);
  if (!key) return;
  if (key === 'm') {
    const muted = toggleMute();
    announce(muted ? 'Sound off.' : 'Sound on.');
    return;
  }
  if (key === 'h') {
    game.help = !game.help;
    return;
  }
  if (game.help) {
    game.help = false;
    return;
  }
  if (key === 'enter') {
    if (game.screen === 'title' || game.screen === 'end') startRun();
    return;
  }
  if (game.screen === 'end' && key === 'r') {
    startRun();
    return;
  }
  if (game.screen === 'combat' && game.combat) {
    if (key === 'e') {
      if (endTurn(game.combat)) {
        soundTurn();
        if (game.combat.phase === 'lost') onCombatLost();
      }
      return;
    }
    const n = parseInt(key, 10);
    if (n >= 1 && n <= 9) {
      const index = n - 1;
      if (index < game.combat.hand.length) {
        playCardAt(index, firstAliveEnemy(game.combat));
      }
    }
  }
}

// ---- loop ------------------------------------------------------------------

let last = 0;
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000 || 0);
  last = now;
  game.time = now;
  // Age floating numbers.
  if (game.combat) {
    for (const f of game.combat.floats) f.life -= dt / 1.1;
    game.combat.floats = game.combat.floats.filter((f) => f.life > 0);
  }
  render(now);
  requestAnimationFrame(tick);
}

canvas.addEventListener('click', onClick);
canvas.addEventListener('pointermove', (event) => hoverAt(canvasPoint(canvas, event)));
window.addEventListener('keydown', onKey);
makePointer(canvas);

// Staged screenshots: ?shot=cover|map|reward|boss stages the real game.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot && SHOT_NAMES.includes(shot)) {
  stageShot(game, shot);
  document.title = `Star Cartographer — ${shot}`;
}

// Debug hook: lets a play-test read the live state (screen, HP, hand).
window.__starCartographer = game;

requestAnimationFrame(tick);
