// Star Cartographer — the combat rules.
// One job: one fight, as pure state. Turn flow, energy, hand, block,
// enemy intents, damage, and win/lose. No DOM here, so tests can drive it.

import { ENERGY_PER_TURN, HAND_SIZE, clamp } from './config.js';
import { buildDrawPile, drawFromPile, cardStats } from './cards.js';
import { makeEnemy, chooseIntent, intentDamage, damageEnemy, healEnemy, NORMAL_POOL, ELITE_POOL, BOSS_ID } from './enemies.js';

/** Difficulty grows with the map row: +12% HP and damage per row. */
export function rowScale(row) {
  return 1 + 0.12 * row;
}

/** Pick the enemies for a room of `type` on map row `row`. */
export function enemiesForRoom(rand, type, row) {
  const scale = rowScale(row);
  if (type === 'boss') return [makeEnemy(BOSS_ID, scale, rand)];
  if (type === 'elite') return [makeEnemy(ELITE_POOL[0], scale, rand)];
  const count = rand() < 0.5 ? 1 : 2;
  const pool = NORMAL_POOL.slice();
  const ids = [];
  for (let i = 0; i < count; i++) {
    ids.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  }
  return ids.map((id) => makeEnemy(id, scale, rand));
}

/** A fresh combat state. `deck` is the player's card instances. */
export function newCombat(rand, deck, roomType, row, playerHp, playerMaxHp) {
  const combat = {
    rand,
    roomType,
    row,
    enemies: enemiesForRoom(rand, roomType, row),
    drawPile: buildDrawPile(rand, deck),
    discardPile: [],
    hand: [],
    energy: ENERGY_PER_TURN,
    maxEnergy: ENERGY_PER_TURN,
    block: 0,
    hp: playerHp,
    maxHp: playerMaxHp,
    frail: 0,
    turn: 0,
    phase: 'player', // 'player' | 'enemy' | 'won' | 'lost'
    log: [],
    floats: [], // floating damage numbers {x, y, text, color, life}
    selected: -1, // index into hand, or -1
    playedThisTurn: 0,
  };
  startPlayerTurn(combat);
  return combat;
}

/** Begin the player's turn: reset block, draw up to HAND_SIZE, refill energy. */
export function startPlayerTurn(combat) {
  combat.turn += 1;
  combat.block = 0;
  combat.energy = combat.maxEnergy;
  combat.playedThisTurn = 0;
  if (combat.frail > 0) combat.frail -= 1;
  const drawn = drawFromPile(combat.rand, combat.drawPile, combat.discardPile, HAND_SIZE);
  combat.hand.push(...drawn);
  combat.phase = 'player';
  combat.log.push(`Turn ${combat.turn}: drew ${drawn.length} card${drawn.length === 1 ? '' : 's'}.`);
}

/** Can `card` (a hand index) be played right now? */
export function canPlay(combat, handIndex) {
  if (combat.phase !== 'player') return false;
  const card = combat.hand[handIndex];
  if (!card) return false;
  return combat.energy >= cardStats(card).cost;
}

function applyEffect(combat, effect, target) {
  const s = effect;
  switch (s.effect) {
    case 'damage': {
      if (target) {
        const dealt = damageEnemy(target, s.amount);
        addFloat(combat, target, `-${dealt}`, '#ffd166');
      }
      break;
    }
    case 'block': {
      const gain = combat.frail > 0 ? Math.floor(s.amount * 0.75) : s.amount;
      combat.block += gain;
      break;
    }
    case 'draw': {
      const drawn = drawFromPile(combat.rand, combat.drawPile, combat.discardPile, s.amount);
      combat.hand.push(...drawn);
      break;
    }
    case 'energy': {
      combat.energy += s.amount;
      break;
    }
    case 'heal': {
      combat.hp = clamp(combat.hp + s.amount, 0, combat.maxHp);
      break;
    }
    case 'wound': {
      if (target) {
        const dealt = damageEnemy(target, s.amount);
        target.vulnerable = Math.max(target.vulnerable, s.turns);
        addFloat(combat, target, `-${dealt}`, '#ffd166');
      }
      break;
    }
    case 'siphon': {
      if (target) {
        const dealt = damageEnemy(target, s.amount);
        combat.hp = clamp(combat.hp + s.heal, 0, combat.maxHp);
        addFloat(combat, target, `-${dealt}`, '#ffd166');
      }
      break;
    }
    default: break;
  }
}

/**
 * Play the card at `handIndex` against `target` (an enemy, or null for
 * self-cards). Returns false when the play is illegal.
 */
export function playCard(combat, handIndex, target) {
  if (!canPlay(combat, handIndex)) return false;
  const card = combat.hand[handIndex];
  const stats = cardStats(card);
  const needsTarget = stats.effect === 'damage' || stats.effect === 'wound' || stats.effect === 'siphon';
  if (needsTarget && (!target || target.dead)) return false;
  combat.energy -= stats.cost;
  combat.hand.splice(handIndex, 1);
  applyEffect(combat, stats, target);
  if (stats.extra) applyEffect(combat, stats.extra, target);
  combat.discardPile.push(card);
  combat.playedThisTurn += 1;
  combat.selected = -1;
  combat.log.push(`Played ${stats.name}.`);
  if (combat.enemies.every((e) => e.dead)) {
    combat.phase = 'won';
    combat.log.push('All void creatures are mapped away. Victory!');
  }
  return true;
}

/** End the player's turn: enemies act, then a new player turn begins. */
export function endTurn(combat) {
  if (combat.phase !== 'player') return false;
  combat.phase = 'enemy';
  // Enemies act in order; each executes its intent, then rolls a new one.
  for (const enemy of combat.enemies) {
    if (enemy.dead) continue;
    const it = enemy.intent;
    if (!it) continue;
    if (it.kind === 'attack') {
      const dmg = intentDamage(enemy);
      const blocked = Math.min(combat.block, dmg);
      combat.block -= blocked;
      const taken = dmg - blocked;
      combat.hp = Math.max(0, combat.hp - taken);
      addFloat(combat, null, taken > 0 ? `-${taken}` : 'Blocked!', taken > 0 ? '#ff6b6b' : '#7fe0c3');
      combat.log.push(`${enemy.name} attacks for ${dmg}.`);
    } else if (it.kind === 'block') {
      enemy.block += it.amount;
      combat.log.push(`${enemy.name} gathers ${it.amount} Block.`);
    } else if (it.kind === 'buff') {
      enemy.strength += it.amount;
      combat.log.push(`${enemy.name} grows stronger (+${it.amount}).`);
    } else if (it.kind === 'debuff') {
      combat.frail = Math.max(combat.frail, it.turns);
      combat.log.push(`${enemy.name} dusts you: Frail for ${it.turns} turns.`);
    } else if (it.kind === 'charge') {
      enemy.charged = true;
      combat.log.push(`${enemy.name} is charging a heavy blow…`);
    }
    if (it.heal) {
      healEnemy(enemy, it.heal);
      combat.log.push(`${enemy.name} drinks starlight and heals ${it.heal}.`);
    }
    if (enemy.vulnerable > 0) enemy.vulnerable -= 1;
    if (!enemy.dead) chooseIntent(enemy, combat.rand);
  }
  // Discard the hand, then start the next turn — unless the player fell.
  combat.discardPile.push(...combat.hand.splice(0));
  if (combat.hp <= 0) {
    combat.phase = 'lost';
    combat.log.push('The map fades. The cartographer falls.');
    return true;
  }
  startPlayerTurn(combat);
  return true;
}

/** Queue a floating combat number. `enemy` null means over the player. */
export function addFloat(combat, enemy, text, color) {
  combat.floats.push({ enemy, text, color, life: 1 });
}

/** The first living enemy, for keyboard play. */
export function firstAliveEnemy(combat) {
  return combat.enemies.find((e) => !e.dead) ?? null;
}

/** How many cards are left in the draw pile. */
export function drawPileCount(combat) {
  return combat.drawPile.length;
}

/** How many cards sit in the discard pile. */
export function discardPileCount(combat) {
  return combat.discardPile.length;
}
