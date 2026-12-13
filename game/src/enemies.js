// Star Cartographer — the void creatures and their intents.
// One job: every enemy's identity, its intent table, and the pure rules for
// choosing and executing an intent. No DOM here, so tests can import it.

import { pick, clamp } from './config.js';

/**
 * An intent is what an enemy will do on its turn, shown to the player
 * before it happens so they can plan around it.
 *  attack — deal `amount` damage (plus strength)
 *  block  — gain `amount` block
 *  buff   — gain `amount` strength
 *  debuff — make the player Frail for `turns` turns
 *  charge — do nothing this turn, then a heavy attack next turn
 */
export const ENEMY_DEFS = {
  voidWisp: {
    id: 'voidWisp', name: 'Void Wisp', hp: 18, color: '#b78cff', glow: '#8a5cff',
    blurb: 'A wisp of unmapped dark, drifting between stars.',
    intents: [
      { kind: 'attack', amount: 5 },
      { kind: 'block', amount: 6 },
      { kind: 'attack', amount: 7 },
    ],
  },
  gloomMoth: {
    id: 'gloomMoth', name: 'Gloom Moth', hp: 24, color: '#7fe0c3', glow: '#2fae8c',
    blurb: 'Its wings shed dust that dulls a cartographer’s guard.',
    intents: [
      { kind: 'attack', amount: 6 },
      { kind: 'debuff', amount: 0, turns: 2 },
      { kind: 'attack', amount: 8 },
    ],
  },
  starEater: {
    id: 'starEater', name: 'Star-Eater', hp: 30, color: '#ffb347', glow: '#e07b00',
    blurb: 'It swallows whole constellations and grows louder.',
    intents: [
      { kind: 'attack', amount: 9 },
      { kind: 'buff', amount: 2 },
      { kind: 'attack', amount: 11 },
    ],
  },
  nebulaLeech: {
    id: 'nebulaLeech', name: 'Nebula Leech', hp: 28, color: '#ff7f9e', glow: '#d6336c',
    blurb: 'It drinks starlight and mends its own torn hide.',
    intents: [
      { kind: 'attack', amount: 7, heal: 5 },
      { kind: 'block', amount: 8 },
      { kind: 'attack', amount: 9 },
    ],
  },
  voidHerald: {
    id: 'voidHerald', name: 'Void Herald', hp: 46, color: '#c084fc', glow: '#7c3aed',
    blurb: 'An elite: the voice that announces the dark.',
    elite: true,
    intents: [
      { kind: 'attack', amount: 10 },
      { kind: 'buff', amount: 2 },
      { kind: 'attack', amount: 14 },
      { kind: 'block', amount: 10 },
    ],
  },
  unchartedKing: {
    id: 'unchartedKing', name: 'The Uncharted King', hp: 72, color: '#ff5d5d', glow: '#b91c1c',
    blurb: 'The boss: the blank place on every map, wearing a crown.',
    boss: true,
    intents: [
      { kind: 'attack', amount: 12 },
      { kind: 'charge' },
      { kind: 'attack', amount: 20 },
      { kind: 'debuff', amount: 0, turns: 2 },
      { kind: 'block', amount: 12 },
    ],
  },
};

/** Enemy pools by room type. */
export const NORMAL_POOL = ['voidWisp', 'gloomMoth', 'starEater', 'nebulaLeech'];
export const ELITE_POOL = ['voidHerald'];
export const BOSS_ID = 'unchartedKing';

/** A live enemy instance. `scale` grows its HP and damage with the map row. */
export function makeEnemy(id, scale, rand) {
  const def = ENEMY_DEFS[id];
  const hp = Math.round(def.hp * scale);
  const enemy = {
    id, name: def.name, color: def.color, glow: def.glow, blurb: def.blurb,
    elite: !!def.elite, boss: !!def.boss, scale,
    maxHp: hp, hp, block: 0, strength: 0, vulnerable: 0,
    intent: null, charged: false, dead: false,
  };
  chooseIntent(enemy, rand);
  return enemy;
}

/** Roll a fresh intent for `enemy`, never repeating the last one twice in a row. */
export function chooseIntent(enemy, rand) {
  const def = ENEMY_DEFS[enemy.id];
  let intent;
  if (enemy.charged) {
    // A charged enemy always unleashes its heaviest attack next.
    intent = { kind: 'attack', amount: Math.round(20 * enemy.scale) };
    enemy.charged = false;
  } else {
    do {
      intent = { ...pick(rand, def.intents) };
    } while (def.intents.length > 1 && enemy.intent && intent.kind === enemy.intent.kind && intent.amount === enemy.intent.amount);
    // Intents grow with the map row, like HP does.
    if (intent.amount) intent.amount = Math.round(intent.amount * enemy.scale);
  }
  enemy.intent = intent;
  return intent;
}

/** The damage an intent's attack would deal right now (strength included). */
export function intentDamage(enemy) {
  if (!enemy.intent || enemy.intent.kind !== 'attack') return 0;
  return enemy.intent.amount + enemy.strength;
}

/** A one-line label for the intent, shown above the enemy. */
export function intentLabel(enemy) {
  const it = enemy.intent;
  if (!it) return '';
  switch (it.kind) {
    case 'attack': return `ATK ${intentDamage(enemy)}`;
    case 'block': return `BLK ${it.amount}`;
    case 'buff': return `+${it.amount} STR`;
    case 'debuff': return `Frail ${it.turns}`;
    case 'charge': return `charging…`;
    default: return '';
  }
}

/**
 * Apply `damage` to `enemy`, block first, then HP. Vulnerable raises the
 * damage by half. Returns the HP damage actually dealt.
 */
export function damageEnemy(enemy, damage) {
  let remaining = damage;
  if (enemy.vulnerable > 0) remaining = Math.round(remaining * 1.5);
  const blocked = Math.min(enemy.block, remaining);
  enemy.block -= blocked;
  remaining -= blocked;
  enemy.hp = Math.max(0, enemy.hp - remaining);
  if (enemy.hp <= 0) enemy.dead = true;
  return remaining;
}

/** Heal `enemy` by `amount`, never above max HP. */
export function healEnemy(enemy, amount) {
  enemy.hp = clamp(enemy.hp + amount, 0, enemy.maxHp);
}
