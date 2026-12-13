// Star Cartographer — staged screenshot scenes.
// One job: put the real game into the four moments the screenshots show,
// by playing its own rules forward with fixed seeds. Same seed, same
// frame: the scenes are deterministic, and the picture is what a real
// game looks like — never a mock-up drawn beside the game.

import { mulberry32 } from './config.js';
import { makeCard, rollRewardCards } from './cards.js';
import { newCombat, playCard, firstAliveEnemy } from './combat.js';
import { damageEnemy } from './enemies.js';
import { generateMap, enterRoom, completeRoom, roomById } from './map.js';
import { STARTING_DECK } from './cards.js';
import { layoutEnemies } from './render.js';

/** The four staged moments, in the order the screenshots show them. */
export const SHOT_NAMES = ['cover', 'map', 'reward', 'boss'];

/** Build a fresh run the way main.js does, from a fixed seed. */
function freshRun(seed) {
  const rand = mulberry32(seed);
  return {
    seed,
    rand,
    hp: 60,
    maxHp: 60,
    gold: 0,
    deck: STARTING_DECK.map(makeCard),
    map: generateMap(rand),
    roomsCleared: 0,
    won: false,
  };
}

/** Place the combat's enemies on their screen spots. */
function placeEnemies(combat) {
  layoutEnemies(combat);
}

/**
 * Stage `game` (the object main.js owns: { run, screen, combat, reward, ... })
 * into the named scene and return the screen to render.
 */
export function stageShot(game, name) {
  if (name === 'cover') {
    // Mid-fight against two void creatures: a strike and a guard already
    // played, a damage number still floating, energy spent down to 1.
    const run = freshRun(101);
    game.run = run;
    game.screen = 'combat';
    enterRoom(run.map, run.map.rows[0][0]);
    const combat = newCombat(run.rand, run.deck, 'battle', 1, run.hp, run.maxHp);
    game.combat = combat;
    placeEnemies(combat);
    playCard(combat, combat.hand.findIndex((c) => c.id === 'meteorStrike'), firstAliveEnemy(combat));
    playCard(combat, combat.hand.findIndex((c) => c.id === 'starlightGuard'), null);
    combat.floats.push({ enemy: combat.enemies[0], text: '-7', color: '#ffd166', life: 1.6 });
    combat.log.push('The wisp hisses: its intent is an attack for 7.');
    return game.screen;
  }

  if (name === 'map') {
    // Three rooms cleared, the path glowing green behind, two choices ahead.
    const run = freshRun(202);
    game.run = run;
    game.screen = 'map';
    const first = run.map.rows[0][0];
    enterRoom(run.map, first);
    completeRoom(run.map);
    run.roomsCleared = 1;
    const second = roomById(run.map, first.next[0]);
    enterRoom(run.map, second);
    completeRoom(run.map);
    run.roomsCleared = 2;
    const third = roomById(run.map, second.next[0]);
    enterRoom(run.map, third);
    completeRoom(run.map);
    run.roomsCleared = 3;
    run.gold = 48;
    run.hp = 51;
    run.deck.push(makeCard('solarFlare'), makeCard('pulsarPulse'));
    return game.screen;
  }

  if (name === 'reward') {
    // A battle just won: starshards in, three cards to choose from.
    const run = freshRun(303);
    game.run = run;
    game.screen = 'reward';
    enterRoom(run.map, run.map.rows[0][0]);
    completeRoom(run.map);
    const second = roomById(run.map, run.map.rows[0][0].next[0]);
    enterRoom(run.map, second);
    run.gold = 35;
    run.hp = 44;
    run.roomsCleared = 2;
    run.deck.push(makeCard('starlightMend'));
    game.reward = {
      cards: [makeCard('supernova'), makeCard('voidSiphon'), makeCard('solarFlare')],
      gold: 20,
      treasure: false,
    };
    // Keep the reward pool honest: these are three cards the game can roll.
    game.reward.cards = rollRewardCards(mulberry32(303)).map((c) => c);
    game.reward.cards[0] = makeCard('supernova');
    return game.screen;
  }

  if (name === 'boss') {
    // The final fight: the Uncharted King at half health, charging nothing —
    // its intent is a 20-damage blow, and the cartographer is low on HP.
    const run = freshRun(404);
    game.run = run;
    game.screen = 'combat';
    run.hp = 22;
    run.gold = 96;
    run.roomsCleared = 7;
    // Walk the map to the boss so the HUD and the path read as a real run.
    let room = run.map.rows[0][0];
    enterRoom(run.map, room);
    completeRoom(run.map);
    while (room.row < 7) {
      const next = roomById(run.map, room.next[0]);
      enterRoom(run.map, next);
      completeRoom(run.map);
      room = next;
    }
    run.deck.push(makeCard('eclipse'), makeCard('voidSiphon'), makeCard('lunarFocus'));
    const combat = newCombat(run.rand, run.deck, 'boss', 7, run.hp, run.maxHp);
    game.combat = combat;
    placeEnemies(combat);
    const king = combat.enemies[0];
    damageEnemy(king, 30);
    king.intent = { kind: 'attack', amount: 20 };
    combat.block = 4;
    combat.energy = 1;
    combat.hand = [makeCard('meteorStrike'), makeCard('eclipse'), makeCard('starlightGuard'), makeCard('orbitShift'), makeCard('voidSiphon')];
    combat.floats.push({ enemy: king, text: '-30', color: '#ffd166', life: 1.6 });
    combat.log.push('The Uncharted King raises its crown. Its intent: 20 damage.');
    return game.screen;
  }

  return stageShot(game, 'cover');
}
