// Star Cartographer — the branching star map.
// One job: generate the run's map (rows of rooms, edges between them) and
// answer which rooms the player may enter next. Pure logic, no DOM.

import { MAP_ROWS, BOSS_ROW, pick, shuffled } from './config.js';

/** Room kinds and what they mean on the map. */
export const ROOM_TYPES = {
  battle: { label: 'Battle', color: '#ff8a5c' },
  elite: { label: 'Elite', color: '#c084fc' },
  rest: { label: 'Rest', color: '#7fe0c3' },
  treasure: { label: 'Treasure', color: '#ffd166' },
  boss: { label: 'Boss', color: '#ff5d5d' },
};

/** Which room kinds each row may hold (boss row is fixed). */
const ROW_KINDS = [
  ['battle'],
  ['battle'],
  ['battle', 'elite'],
  ['rest', 'treasure'],
  ['battle'],
  ['battle', 'elite'],
  ['rest'],
  ['boss'],
];

/**
 * Generate the map for a run. Each row holds 2-3 rooms (1 on the boss row);
 * every room links to 1-2 rooms on the next row, so the map always branches
 * and always reaches the boss. Positions are layout fractions (0..1).
 */
export function generateMap(rand) {
  const rows = [];
  for (let r = 0; r < MAP_ROWS; r++) {
    const kinds = ROW_KINDS[r];
    const count = r === BOSS_ROW ? 1 : 2 + Math.floor(rand() * 2);
    const row = [];
    for (let i = 0; i < count; i++) {
      row.push({
        id: `r${r}n${i}`,
        row: r,
        col: i,
        type: r === BOSS_ROW ? 'boss' : pick(rand, kinds),
        x: count === 1 ? 0.5 : 0.22 + (0.56 * i) / (count - 1) + (rand() - 0.5) * 0.06,
        y: 0.08 + (0.84 * r) / (MAP_ROWS - 1),
        next: [],
        visited: false,
        available: false,
      });
    }
    rows.push(row);
  }
  // Link every room to the next row: each room reaches at least one room
  // ahead, and every room ahead is reachable from at least one room behind.
  for (let r = 0; r < MAP_ROWS - 1; r++) {
    const from = rows[r];
    const to = rows[r + 1];
    for (const room of from) {
      const target = to[Math.floor(rand() * to.length)];
      room.next.push(target.id);
      if (rand() < 0.45 && to.length > 1) {
        const other = to[Math.floor(rand() * to.length)];
        if (other.id !== target.id) room.next.push(other.id);
      }
    }
    for (const room of to) {
      if (!from.some((f) => f.next.includes(room.id))) {
        const source = from[Math.floor(rand() * from.length)];
        source.next.push(room.id);
      }
    }
  }
  const map = { rows, current: null, row: -1 };
  // The first row is open from the start.
  for (const room of rows[0]) room.available = true;
  return map;
}

/** Look a room up by id. */
export function roomById(map, id) {
  for (const row of map.rows) {
    const found = row.find((room) => room.id === id);
    if (found) return found;
  }
  return null;
}

/**
 * Enter `room`: clear availability and open the rooms it links to on the
 * next row. Returns false when the room cannot be entered.
 */
export function enterRoom(map, room) {
  if (!room.available) return false;
  for (const row of map.rows) for (const r of row) r.available = false;
  map.current = room;
  map.row = room.row;
  for (const id of room.next) {
    const next = roomById(map, id);
    if (next) next.available = true;
  }
  return true;
}

/** Mark the room the player stands in as cleared. */
export function completeRoom(map) {
  if (map.current) map.current.visited = true;
}

/** How many rooms the run has cleared so far (visited rooms). */
export function roomsCleared(map) {
  let n = 0;
  for (const row of map.rows) for (const room of row) if (room.visited) n++;
  return n;
}

/** The room the player is standing in, or null before the first room. */
export function currentRoom(map) {
  return map.current;
}
