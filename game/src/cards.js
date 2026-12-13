// Star Cartographer — the card catalogue and the deck.
// One job: every card's identity (name, cost, art motif, text) and the
// pure deck operations (build, draw, discard, upgrade). No DOM here, so the
// Node test suite can import this file directly.

import { shuffled } from './config.js';

/**
 * A card definition. `effect` names what playCard does with it:
 *  damage — deal `amount` to the chosen enemy
 *  block  — gain `amount` block
 *  draw   — draw `amount` cards
 *  energy — gain `amount` energy this turn
 *  heal   — restore `amount` HP
 *  wound  — deal `amount` and apply Vulnerable for `turns` turns
 *  siphon — deal `amount`, heal `heal` HP
 * A card may carry two effects: `effect` plus `extra` (same shape).
 * `motif` picks the little constellation drawn on the card face.
 * `rarity`: common | uncommon | rare.
 */
export const CARD_DEFS = {
  meteorStrike: {
    id: 'meteorStrike', name: 'Meteor Strike', cost: 1, rarity: 'common',
    effect: 'damage', amount: 7,
    text: 'Deal 7 damage.', motif: 'meteor',
  },
  cometRush: {
    id: 'cometRush', name: 'Comet Rush', cost: 1, rarity: 'common',
    effect: 'damage', amount: 4, extra: { effect: 'draw', amount: 1 },
    text: 'Deal 4 damage. Draw 1 card.', motif: 'comet',
  },
  starlightGuard: {
    id: 'starlightGuard', name: 'Starlight Guard', cost: 1, rarity: 'common',
    effect: 'block', amount: 6,
    text: 'Gain 6 Block.', motif: 'shield',
  },
  nebulaVeil: {
    id: 'nebulaVeil', name: 'Nebula Veil', cost: 1, rarity: 'common',
    effect: 'block', amount: 5, extra: { effect: 'draw', amount: 1 },
    text: 'Gain 5 Block. Draw 1 card.', motif: 'veil',
  },
  gravityWell: {
    id: 'gravityWell', name: 'Gravity Well', cost: 1, rarity: 'common',
    effect: 'damage', amount: 5, extra: { effect: 'block', amount: 4 },
    text: 'Deal 5 damage. Gain 4 Block.', motif: 'well',
  },
  orbitShift: {
    id: 'orbitShift', name: 'Orbit Shift', cost: 0, rarity: 'common',
    effect: 'draw', amount: 2,
    text: 'Draw 2 cards.', motif: 'orbit',
  },
  lunarFocus: {
    id: 'lunarFocus', name: 'Lunar Focus', cost: 0, rarity: 'uncommon',
    effect: 'energy', amount: 1, extra: { effect: 'draw', amount: 1 },
    text: 'Gain 1 Energy. Draw 1 card.', motif: 'moon',
  },
  pulsarPulse: {
    id: 'pulsarPulse', name: 'Pulsar Pulse', cost: 1, rarity: 'uncommon',
    effect: 'wound', amount: 3, turns: 2,
    text: 'Deal 3 damage. The enemy is Vulnerable for 2 turns.', motif: 'pulse',
  },
  stardustBlade: {
    id: 'stardustBlade', name: 'Stardust Blade', cost: 1, rarity: 'uncommon',
    effect: 'damage', amount: 6, extra: { effect: 'block', amount: 3 },
    text: 'Deal 6 damage. Gain 3 Block.', motif: 'blade',
  },
  solarFlare: {
    id: 'solarFlare', name: 'Solar Flare', cost: 2, rarity: 'uncommon',
    effect: 'damage', amount: 11,
    text: 'Deal 11 damage.', motif: 'flare',
  },
  starlightMend: {
    id: 'starlightMend', name: 'Starlight Mend', cost: 1, rarity: 'uncommon',
    effect: 'heal', amount: 5,
    text: 'Restore 5 HP.', motif: 'mend',
  },
  voidSiphon: {
    id: 'voidSiphon', name: 'Void Siphon', cost: 1, rarity: 'rare',
    effect: 'siphon', amount: 6, heal: 3,
    text: 'Deal 6 damage. Restore 3 HP.', motif: 'siphon',
  },
  eclipse: {
    id: 'eclipse', name: 'Eclipse', cost: 2, rarity: 'rare',
    effect: 'damage', amount: 13, extra: { effect: 'draw', amount: 1 },
    text: 'Deal 13 damage. Draw 1 card.', motif: 'eclipse',
  },
  supernova: {
    id: 'supernova', name: 'Supernova', cost: 3, rarity: 'rare',
    effect: 'damage', amount: 18,
    text: 'Deal 18 damage.', motif: 'nova',
  },
};

export const CARD_IDS = Object.keys(CARD_DEFS);

/** The starting deck: 15 cards, mostly strikes and guards. */
export const STARTING_DECK = [
  'meteorStrike', 'meteorStrike', 'meteorStrike', 'meteorStrike', 'meteorStrike',
  'starlightGuard', 'starlightGuard', 'starlightGuard', 'starlightGuard',
  'cometRush', 'cometRush',
  'nebulaVeil', 'nebulaVeil',
  'orbitShift',
  'gravityWell',
];

/** A live card instance: a definition plus its upgrade flag. */
export function makeCard(id) {
  return { id, upgraded: false };
}

/** The numbers a card actually uses, with its upgrade bonus applied. */
export function cardStats(card) {
  const def = CARD_DEFS[card.id];
  const up = card.upgraded;
  const bonus = (n) => (up ? n + 3 : n);
  const stats = { ...def, amount: def.amount === undefined ? undefined : bonus(def.amount) };
  if (def.extra && def.extra.amount !== undefined) {
    stats.extra = { ...def.extra, amount: bonus(def.extra.amount) };
  }
  if (def.heal !== undefined) stats.heal = up ? def.heal + 2 : def.heal;
  if (up) stats.name = `${def.name}+`;
  return stats;
}

/** The description line shown on the card, with upgraded numbers. */
export function cardText(card) {
  const s = cardStats(card);
  const n = (v) => (v === undefined ? '' : String(v));
  switch (s.effect) {
    case 'damage': return `Deal ${n(s.amount)} damage.${s.extra ? ` Draw ${n(s.extra.amount)} card.` : ''}`;
    case 'block': return `Gain ${n(s.amount)} Block.${s.extra ? ` Draw ${n(s.extra.amount)} card.` : ''}`;
    case 'draw': return `Draw ${n(s.amount)} cards.`;
    case 'energy': return `Gain ${n(s.amount)} Energy. Draw ${n(s.extra.amount)} card.`;
    case 'heal': return `Restore ${n(s.amount)} HP.`;
    case 'wound': return `Deal ${n(s.amount)} damage. Vulnerable ${n(s.turns)} turns.`;
    case 'siphon': return `Deal ${n(s.amount)} damage. Restore ${n(s.heal)} HP.`;
    default: return s.text;
  }
}

/** A fresh shuffled draw pile from a list of card instances. */
export function buildDrawPile(rand, deck) {
  return shuffled(rand, deck.map((c) => ({ ...c })));
}

/**
 * Draw up to `count` cards from `pile`, reshuffling `discard` into it when
 * it runs dry. Returns the drawn cards; mutates both piles in place.
 */
export function drawFromPile(rand, pile, discard, count) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (pile.length === 0) {
      if (discard.length === 0) break;
      pile.push(...shuffled(rand, discard.splice(0)));
    }
    drawn.push(pile.pop());
  }
  return drawn;
}

/** Three different reward cards, weighted toward commons. */
export function rollRewardCards(rand) {
  const pool = [];
  for (const id of CARD_IDS) {
    const def = CARD_DEFS[id];
    const weight = def.rarity === 'common' ? 5 : def.rarity === 'uncommon' ? 3 : 1;
    for (let i = 0; i < weight; i++) pool.push(id);
  }
  const chosen = [];
  while (chosen.length < 3 && pool.length > 0) {
    const id = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    if (!chosen.includes(id)) chosen.push(id);
  }
  return chosen.map(makeCard);
}
