// Star Cartographer — logic tests. Run: node tests/game.test.mjs
// Covers the deck, combat, enemy intents and the map. No browser needed:
// the modules under test are pure logic with no DOM.

import { strict as assert } from 'node:assert';
import { mulberry32 } from '../game/src/config.js';
import { CARD_DEFS, STARTING_DECK, makeCard, cardStats, cardText, buildDrawPile, drawFromPile, rollRewardCards } from '../game/src/cards.js';
import { makeEnemy, chooseIntent, intentDamage, damageEnemy, ENEMY_DEFS } from '../game/src/enemies.js';
import { generateMap, enterRoom, completeRoom, roomById, roomsCleared } from '../game/src/map.js';
import { newCombat, playCard, endTurn, canPlay, firstAliveEnemy, rowScale } from '../game/src/combat.js';

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS ${name}`);
  } catch (err) {
    console.log(`FAIL ${name}: ${err.message}`);
    process.exitCode = 1;
  }
}

check('starting deck has 15 cards', () => {
  assert.equal(STARTING_DECK.length, 15);
  assert.equal(STARTING_DECK.filter((id) => id === 'meteorStrike').length, 5);
  assert.equal(STARTING_DECK.filter((id) => id === 'starlightGuard').length, 4);
  for (const id of STARTING_DECK) assert.ok(CARD_DEFS[id], `unknown card ${id}`);
});

check('card upgrade raises its numbers', () => {
  const card = makeCard('meteorStrike');
  assert.equal(cardStats(card).amount, 7);
  assert.equal(cardText(card), 'Deal 7 damage.');
  card.upgraded = true;
  assert.equal(cardStats(card).amount, 10);
  assert.equal(cardStats(card).name, 'Meteor Strike+');
  assert.equal(cardText(card), 'Deal 10 damage.');
});

check('draw pile reshuffles the discard when empty', () => {
  const rand = mulberry32(1);
  const pile = [];
  const discard = [makeCard('meteorStrike'), makeCard('starlightGuard')];
  const drawn = drawFromPile(rand, pile, discard, 2);
  assert.equal(drawn.length, 2);
  assert.equal(discard.length, 0);
  assert.equal(pile.length, 0);
});

check('reward roll gives three different cards', () => {
  const cards = rollRewardCards(mulberry32(9));
  assert.equal(cards.length, 3);
  assert.equal(new Set(cards.map((c) => c.id)).size, 3);
  for (const c of cards) assert.ok(CARD_DEFS[c.id]);
});

check('enemy intent is chosen and damage includes strength', () => {
  const rand = mulberry32(3);
  const enemy = makeEnemy('starEater', 1, rand);
  assert.ok(enemy.intent);
  assert.equal(enemy.maxHp, 30);
  enemy.strength = 2;
  if (enemy.intent.kind === 'attack') {
    assert.equal(intentDamage(enemy), enemy.intent.amount + 2);
  }
  const scaled = makeEnemy('voidWisp', rowScale(4), rand);
  assert.equal(scaled.maxHp, Math.round(18 * 1.48));
});

check('vulnerable raises damage by half, block absorbs first', () => {
  const enemy = makeEnemy('voidWisp', 1, mulberry32(4));
  enemy.block = 5;
  enemy.vulnerable = 1;
  const dealt = damageEnemy(enemy, 10); // 10 * 1.5 = 15, minus 5 block = 10
  assert.equal(dealt, 10);
  assert.equal(enemy.hp, 8);
  assert.equal(enemy.block, 0);
});

check('combat starts with 3 energy and a 5-card hand', () => {
  const rand = mulberry32(5);
  const combat = newCombat(rand, STARTING_DECK.map(makeCard), 'battle', 0, 60, 60);
  assert.equal(combat.energy, 3);
  assert.equal(combat.hand.length, 5);
  assert.equal(combat.phase, 'player');
  assert.ok(combat.enemies.length >= 1 && combat.enemies.length <= 2);
  for (const e of combat.enemies) assert.ok(e.intent);
});

check('playing a strike spends energy and damages the enemy', () => {
  const rand = mulberry32(6);
  const combat = newCombat(rand, STARTING_DECK.map(makeCard), 'battle', 0, 60, 60);
  const enemy = firstAliveEnemy(combat);
  const before = enemy.hp;
  const idx = combat.hand.findIndex((c) => c.id === 'meteorStrike');
  assert.ok(idx >= 0, 'hand should hold a Meteor Strike');
  assert.ok(canPlay(combat, idx));
  assert.ok(playCard(combat, idx, enemy));
  assert.equal(combat.energy, 2);
  assert.equal(enemy.hp, before - 7);
  assert.equal(combat.discardPile.length, 1);
});

check('unaffordable card cannot be played', () => {
  const rand = mulberry32(7);
  const combat = newCombat(rand, [makeCard('supernova')], 'battle', 0, 60, 60);
  // Force the supernova into the hand and drain the energy.
  combat.hand = [makeCard('supernova')];
  combat.energy = 2;
  assert.equal(canPlay(combat, 0), false);
  assert.equal(playCard(combat, 0, firstAliveEnemy(combat)), false);
});

check('ending the turn runs enemy intents and starts a new turn', () => {
  const rand = mulberry32(8);
  const combat = newCombat(rand, STARTING_DECK.map(makeCard), 'battle', 0, 60, 60);
  const hpBefore = combat.hp;
  const turnBefore = combat.turn;
  assert.ok(endTurn(combat));
  assert.equal(combat.phase, 'player');
  assert.equal(combat.turn, turnBefore + 1);
  assert.equal(combat.energy, 3);
  assert.equal(combat.hand.length, 5);
  assert.ok(combat.hp <= hpBefore, 'an attacking enemy should hurt or block');
});

check('winning a fight ends the combat as won', () => {
  const rand = mulberry32(9);
  const combat = newCombat(rand, STARTING_DECK.map(makeCard), 'battle', 0, 60, 60);
  for (const e of combat.enemies) damageEnemy(e, 999);
  // Play any card to trigger the win check.
  combat.hand = [makeCard('orbitShift')];
  combat.energy = 3;
  assert.ok(playCard(combat, 0, null));
  assert.equal(combat.phase, 'won');
});

check('map generates 8 rows, branches, and reaches the boss', () => {
  const map = generateMap(mulberry32(11));
  assert.equal(map.rows.length, 8);
  assert.equal(map.rows[7].length, 1);
  assert.equal(map.rows[7][0].type, 'boss');
  // Every room is reachable from the row above.
  for (let r = 1; r < 8; r++) {
    for (const room of map.rows[r]) {
      assert.ok(map.rows[r - 1].some((prev) => prev.next.includes(room.id)), `room ${room.id} unreachable`);
    }
  }
  // Every room links forward.
  for (let r = 0; r < 7; r++) {
    for (const room of map.rows[r]) assert.ok(room.next.length >= 1);
  }
});

check('entering rooms walks the map and opens the next row only', () => {
  const map = generateMap(mulberry32(12));
  assert.ok(map.rows[0].every((room) => room.available));
  const first = map.rows[0][0];
  assert.ok(enterRoom(map, first));
  assert.equal(map.current, first);
  assert.ok(!map.rows[0][0].available);
  const open = map.rows[1].filter((room) => room.available);
  assert.equal(open.length, first.next.length);
  assert.ok(open.length >= 1);
  const closed = map.rows[1].find((room) => !room.available);
  if (closed) assert.equal(enterRoom(map, closed), false);
  assert.ok(enterRoom(map, open[0]));
  assert.equal(map.current, open[0]);
  completeRoom(map);
  assert.equal(roomsCleared(map), 1);
  assert.ok(roomById(map, first.id));
});

check('a full simulated fight can be won or lost, never stuck', () => {
  const rand = mulberry32(13);
  const combat = newCombat(rand, STARTING_DECK.map(makeCard), 'battle', 0, 60, 60);
  let guard = 0;
  while (combat.phase === 'player' && guard < 60) {
    guard += 1;
    // Play every playable card, then end the turn.
    let played = true;
    while (played) {
      played = false;
      for (let i = 0; i < combat.hand.length; i++) {
        if (canPlay(combat, i)) {
          const stats = cardStats(combat.hand[i]);
          const needsTarget = stats.effect === 'damage' || stats.effect === 'wound' || stats.effect === 'siphon';
          if (playCard(combat, i, needsTarget ? firstAliveEnemy(combat) : null)) {
            played = true;
            break;
          }
        }
      }
    }
    if (combat.phase === 'player') endTurn(combat);
  }
  assert.ok(['won', 'lost'].includes(combat.phase), `phase is ${combat.phase} after ${guard} turns`);
  assert.ok(guard < 60, 'fight should end');
});

console.log(`\n${passed} checks passed.`);
