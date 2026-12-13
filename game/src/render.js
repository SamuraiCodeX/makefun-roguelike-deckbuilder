// Star Cartographer — everything the player sees.
// One job: draw the whole game on one canvas from the game state —
// starfield, title, map, combat (enemies, intents, hand, energy, HUD),
// reward / rest / victory screens. No game rules live here, only pixels.

import { CANVAS_WIDTH, CANVAS_HEIGHT, mulberry32 } from './config.js';
import { cardStats, cardText, CARD_DEFS } from './cards.js';
import { intentLabel } from './enemies.js';
import { ROOM_TYPES } from './map.js';

/** Fixed starfield, seeded once so every screenshot matches the game. */
const STARS = (() => {
  const rand = mulberry32(20261212);
  const stars = [];
  for (let i = 0; i < 220; i++) {
    stars.push({
      x: rand() * CANVAS_WIDTH,
      y: rand() * CANVAS_HEIGHT,
      r: 0.5 + rand() * 1.6,
      a: 0.25 + rand() * 0.65,
      tw: rand() * Math.PI * 2,
    });
  }
  return stars;
})();

/** Layout constants, shared with input.js through the exported helpers. */
export const LAYOUT = {
  handY: 590,
  cardW: 150,
  cardH: 190,
  enemyY: 300,
  mapLeft: 190,
  mapTop: 150,
  mapW: 900,
  mapH: 560,
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxW, size, color, lineH) {
  ctx.fillStyle = color;
  ctx.font = `${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineH));
  return lines.length;
}

/** Deep-space backdrop: gradient, stars, faint constellation lines. */
export function drawBackground(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  g.addColorStop(0, '#070b1e');
  g.addColorStop(0.55, '#0d1330');
  g.addColorStop(1, '#141a3d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  // A few constellation lines between bright stars.
  ctx.strokeStyle = 'rgba(150,180,255,0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < STARS.length - 1; i += 17) {
    const a = STARS[i];
    const b = STARS[i + 5];
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (const s of STARS) {
    const twinkle = 0.75 + 0.25 * Math.sin(time / 700 + s.tw);
    ctx.globalAlpha = s.a * twinkle;
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The little constellation motif on a card face. */
function drawMotif(ctx, motif, cx, cy, scale, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.4;
  const star = (x, y, r = 3) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const line = (x1, y1, x2, y2) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  switch (motif) {
    case 'meteor':
      line(-18, 12, 18, -12); star(18, -12, 4); star(-18, 12); star(0, 0); star(8, 4);
      break;
    case 'comet':
      line(-20, 14, 14, -10); star(14, -10, 4); star(-8, 2); star(2, -2); star(-20, 14);
      break;
    case 'shield':
      ctx.beginPath();
      ctx.moveTo(0, -16); ctx.lineTo(14, -8); ctx.lineTo(14, 6); ctx.quadraticCurveTo(14, 16, 0, 20);
      ctx.quadraticCurveTo(-14, 16, -14, 6); ctx.lineTo(-14, -8); ctx.closePath(); ctx.stroke();
      star(0, 0, 3);
      break;
    case 'veil':
      line(-16, -10, 0, 12); line(0, 12, 16, -10); line(-16, -10, 16, -10);
      star(-16, -10); star(0, 12); star(16, -10); star(0, -2, 2.5);
      break;
    case 'well':
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.stroke();
      star(0, 0, 3);
      break;
    case 'orbit':
      ctx.beginPath(); ctx.ellipse(0, 0, 18, 8, -0.4, 0, Math.PI * 2); ctx.stroke();
      star(0, 0, 4); star(14, -6, 2.5);
      break;
    case 'moon':
      ctx.beginPath(); ctx.arc(0, 0, 13, -0.9, Math.PI * 0.9); ctx.stroke();
      star(10, -10, 2.5); star(-12, 8, 2);
      break;
    case 'pulse':
      line(0, -16, 0, 16); line(-14, 0, 14, 0);
      star(0, -16); star(0, 16); star(-14, 0); star(14, 0); star(0, 0, 4);
      break;
    case 'blade':
      line(-14, 14, 14, -14); line(14, -14, 6, -14); line(14, -14, 14, -6);
      star(-14, 14); star(14, -14, 3.5); star(0, 0, 2.5);
      break;
    case 'flare':
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        line(Math.cos(a) * 5, Math.sin(a) * 5, Math.cos(a) * 16, Math.sin(a) * 16);
      }
      star(0, 0, 4);
      break;
    case 'mend':
      line(-12, 0, 12, 0); line(0, -12, 0, 12);
      star(-12, 0); star(12, 0); star(0, -12); star(0, 12); star(0, 0, 3);
      break;
    case 'siphon':
      ctx.beginPath(); ctx.arc(-6, -4, 8, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(8, 6, 8, 0, Math.PI * 2); ctx.stroke();
      star(-6, -4, 2.5); star(8, 6, 2.5);
      break;
    case 'eclipse':
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(5, -3, 10, 0, Math.PI * 2); ctx.fillStyle = '#0d1330'; ctx.fill();
      ctx.fillStyle = color;
      star(-11, -9, 2); star(12, 8, 2);
      break;
    default: // nova
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        line(0, 0, Math.cos(a) * 17, Math.sin(a) * 17);
        star(Math.cos(a) * 17, Math.sin(a) * 17, 2.5);
      }
      star(0, 0, 4);
  }
  ctx.restore();
}

/** One card. `selected` lifts it, `dim` greys it when unaffordable. */
export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const s = cardStats(card);
  const rarityColor = s.rarity === 'rare' ? '#ffd166' : s.rarity === 'uncommon' ? '#7fe0c3' : '#c9d4ff';
  const lift = opts.selected ? -26 : opts.hover ? -14 : 0;
  const top = y + lift;
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.45;
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#f4ecd8';
  roundRect(ctx, x, top, w, h, 10);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = rarityColor;
  ctx.lineWidth = opts.selected ? 4 : 2;
  roundRect(ctx, x + 3, top + 3, w - 6, h - 6, 8);
  ctx.stroke();
  // Cost orb.
  ctx.fillStyle = '#274b8f';
  ctx.beginPath();
  ctx.arc(x + 20, top + 20, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, String(s.cost), x + 20, top + 21, 18, '#ffd166');
  // Name (offset right so the cost orb never clips it).
  text(ctx, s.name, x + w / 2 + 9, top + 22, 13, '#1c2340', 'center', 'bold');
  // Art panel with the constellation motif.
  ctx.fillStyle = '#101736';
  roundRect(ctx, x + 10, top + 42, w - 20, 74, 6);
  ctx.fill();
  drawMotif(ctx, s.motif, x + w / 2, top + 79, 1.15, rarityColor);
  // Rarity tag.
  text(ctx, s.rarity.toUpperCase(), x + w / 2, top + 130, 10, '#6b7390');
  // Rules text.
  wrapText(ctx, cardText(card), x + w / 2, top + 152, w - 22, 12.5, '#2a2f45', 15);
  if (card.upgraded) text(ctx, 'UPGRADED', x + w / 2, top + h - 12, 10, '#b8860b');
  ctx.restore();
}

/** Place a combat's enemies on their screen spots (by count, centered). */
export function layoutEnemies(combat) {
  const n = combat.enemies.length;
  combat.enemies.forEach((enemy, i) => {
    enemy.x = n === 1 ? 640 : 470 + i * 340;
    enemy.y = 300;
  });
}

/** A void creature: glowing blob body, eyes, name plate, HP and block. */
export function drawEnemy(ctx, enemy, x, y, time, hovered) {
  const wobble = Math.sin(time / 500 + x) * 3;
  const r = enemy.boss ? 62 : enemy.elite ? 52 : 42;
  ctx.save();
  if (hovered) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y + wobble, r + 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Glow.
  const glow = ctx.createRadialGradient(x, y + wobble, r * 0.2, x, y + wobble, r * 1.7);
  glow.addColorStop(0, enemy.glow + 'aa');
  glow.addColorStop(1, enemy.glow + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y + wobble, r * 1.7, 0, Math.PI * 2);
  ctx.fill();
  // Body: a lumpy blob.
  ctx.fillStyle = enemy.color;
  ctx.beginPath();
  const bumps = enemy.boss ? 9 : 7;
  for (let i = 0; i <= bumps * 2; i++) {
    const a = (i / (bumps * 2)) * Math.PI * 2;
    const rr = r * (1 + 0.12 * Math.sin(a * bumps + time / 900));
    const px = x + Math.cos(a) * rr;
    const py = y + wobble + Math.sin(a) * rr * 0.92;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  // Belly shade.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + wobble + r * 0.45, r * 0.62, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eyes.
  const eyeY = y + wobble - r * 0.18;
  for (const ex of [-r * 0.34, r * 0.34]) {
    ctx.fillStyle = '#fff8e0';
    ctx.beginPath();
    ctx.arc(x + ex, eyeY, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14102a';
    ctx.beginPath();
    ctx.arc(x + ex, eyeY, r * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  // Vulnerable marker.
  if (enemy.vulnerable > 0) {
    text(ctx, `VULN ${enemy.vulnerable}`, x, y + wobble - r - 52, 12, '#ff9d5c');
  }
  // Strength marker.
  if (enemy.strength > 0) {
    text(ctx, `STR +${enemy.strength}`, x, y + wobble - r - 34, 12, '#ff8a5c');
  }
  // Intent bubble above the enemy.
  const label = intentLabel(enemy);
  const iy = y + wobble - r - 16;
  ctx.fillStyle = 'rgba(7,11,30,0.85)';
  roundRect(ctx, x - 52, iy - 14, 104, 28, 14);
  ctx.fill();
  ctx.strokeStyle = enemy.intent && enemy.intent.kind === 'attack' ? '#ff6b6b' : '#7fe0c3';
  ctx.lineWidth = 2;
  roundRect(ctx, x - 52, iy - 14, 104, 28, 14);
  ctx.stroke();
  text(ctx, label, x, iy + 1, 14, '#ffe9a8');
  // Name and HP bar.
  text(ctx, enemy.name, x, y + r + 24, 16, '#eef2ff');
  const barW = enemy.boss ? 150 : 110;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - barW / 2, y + r + 38, barW, 14, 7);
  ctx.fill();
  const hpFrac = enemy.hp / enemy.maxHp;
  ctx.fillStyle = hpFrac > 0.5 ? '#5dd39e' : hpFrac > 0.25 ? '#ffd166' : '#ff6b6b';
  if (hpFrac > 0) {
    roundRect(ctx, x - barW / 2 + 2, y + r + 40, (barW - 4) * hpFrac, 10, 5);
    ctx.fill();
  }
  text(ctx, `${enemy.hp} / ${enemy.maxHp}`, x, y + r + 45, 11, '#ffffff');
  if (enemy.block > 0) {
    ctx.fillStyle = '#274b8f';
    ctx.beginPath();
    ctx.arc(x + barW / 2 + 16, y + r + 45, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7fb2ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, String(enemy.block), x + barW / 2 + 16, y + r + 46, 11, '#cfe4ff');
  }
  ctx.restore();
}

/** Top HUD: HP, gold, floor, deck counts, mute hint. */
export function drawHud(ctx, run, combat) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,11,30,0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, 56);
  ctx.strokeStyle = 'rgba(150,180,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(0, 56);
  ctx.lineTo(CANVAS_WIDTH, 56);
  ctx.stroke();
  // HP.
  text(ctx, 'HP', 30, 29, 14, '#9fb4ff', 'left');
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 62, 18, 180, 20, 10);
  ctx.fill();
  const frac = run.hp / run.maxHp;
  ctx.fillStyle = frac > 0.5 ? '#5dd39e' : frac > 0.25 ? '#ffd166' : '#ff6b6b';
  if (frac > 0) {
    roundRect(ctx, 64, 20, 176 * frac, 16, 8);
    ctx.fill();
  }
  text(ctx, `${run.hp} / ${run.maxHp}`, 152, 29, 13, '#ffffff');
  if (combat && combat.frail > 0) text(ctx, `FRAIL ${combat.frail}`, 262, 29, 12, '#ff9d5c', 'left');
  // Gold, floor, deck size.
  text(ctx, `✦ ${run.gold} starshards`, 430, 29, 15, '#ffd166', 'left');
  text(ctx, `Floor ${run.map.row + 1} / ${8}`, 640, 29, 15, '#c9d4ff', 'left');
  text(ctx, `Deck: ${run.deck.length} cards`, 790, 29, 15, '#c9d4ff', 'left');
  text(ctx, 'M: mute   •   H: help', 1180, 29, 13, '#8fa0cc', 'right');
  ctx.restore();
}

/** Energy orb and the End Turn button, bottom right of combat. */
export function drawEnergyAndEndTurn(ctx, combat, hoverEnd) {
  ctx.save();
  // Energy orb.
  const ex = 1090;
  const ey = 700;
  const g = ctx.createRadialGradient(ex - 8, ey - 10, 4, ex, ey, 34);
  g.addColorStop(0, '#7fd4ff');
  g.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(ex, ey, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, String(combat.energy), ex, ey + 1, 30, '#ffffff');
  text(ctx, 'ENERGY', ex, ey + 48, 11, '#9fb4ff');
  // End Turn button.
  ctx.fillStyle = hoverEnd ? '#3b5bd6' : '#274b8f';
  roundRect(ctx, 1150, 668, 110, 52, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  roundRect(ctx, 1150, 668, 110, 52, 10);
  ctx.stroke();
  text(ctx, 'END TURN', 1205, 687, 15, '#ffffff');
  text(ctx, '[E]', 1205, 706, 11, '#cfe4ff');
  ctx.restore();
}

/** The hand of cards, fanned across the bottom. Returns each card's rect. */
export function drawHand(ctx, combat, hoverIndex) {
  const n = combat.hand.length;
  const { cardW, cardH, handY } = LAYOUT;
  const gap = 12;
  const totalW = n * cardW + (n - 1) * gap;
  const startX = (CANVAS_WIDTH - totalW) / 2;
  const rects = [];
  combat.hand.forEach((card, i) => {
    const x = startX + i * (cardW + gap);
    const stats = cardStats(card);
    const affordable = combat.energy >= stats.cost && combat.phase === 'player';
    drawCard(ctx, card, x, handY, cardW, cardH, {
      hover: hoverIndex === i,
      selected: combat.selected === i,
      dim: !affordable,
    });
    rects.push({ x, y: handY - (combat.selected === i ? 26 : hoverIndex === i ? 14 : 0), w: cardW, h: cardH, index: i });
  });
  return rects;
}

/** Draw / discard pile counts, bottom left and bottom right. */
export function drawPiles(ctx, combat) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,11,30,0.72)';
  roundRect(ctx, 16, 668, 96, 52, 10);
  ctx.fill();
  ctx.strokeStyle = '#7fb2ff';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 16, 668, 96, 52, 10);
  ctx.stroke();
  text(ctx, `DRAW ${combat.drawPile.length}`, 64, 686, 13, '#cfe4ff');
  text(ctx, `DISCARD ${combat.discardPile.length}`, 64, 706, 13, '#cfe4ff');
  ctx.restore();
}

/** Floating damage numbers, drifting up and fading. */
export function drawFloats(ctx, combat, time) {
  for (const f of combat.floats) {
    const age = 1 - f.life;
    const x = f.enemy ? f.enemy.x ?? 640 : 640;
    const y = (f.enemy ? 220 : 420) - age * 46;
    ctx.globalAlpha = Math.max(0, f.life);
    text(ctx, f.text, x, y, 26, f.color);
  }
  ctx.globalAlpha = 1;
}

/** A small button. Returns its rect for hit-testing. */
export function drawButton(ctx, label, sub, x, y, w, h, hover) {
  ctx.save();
  ctx.fillStyle = hover ? '#3b5bd6' : '#274b8f';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 - (sub ? 9 : 0), 17, '#ffffff');
  if (sub) text(ctx, sub, x + w / 2, y + h / 2 + 13, 12, '#cfe4ff');
  ctx.restore();
  return { x, y, w, h };
}

/** The title screen. */
export function drawTitle(ctx, time) {
  drawBackground(ctx, time);
  ctx.save();
  text(ctx, '★  STAR CARTOGRAPHER  ★', CANVAS_WIDTH / 2, 220, 54, '#ffe9a8');
  text(ctx, 'A roguelike deckbuilder among the cursed stars', CANVAS_WIDTH / 2, 285, 22, '#c9d4ff');
  wrapText(ctx, 'You are the last cartographer of a sky gone wrong. Chart the void, ' +
    'fight its creatures with constellations, and map your way to the Uncharted King.', CANVAS_WIDTH / 2, 350, 640, 17, '#9fb4ff', 24);
  text(ctx, 'Click or press ENTER to begin the run', CANVAS_WIDTH / 2, 470, 20, '#ffd166');
  text(ctx, 'Play cards with mouse or keys 1–5  •  E ends your turn  •  3 Energy each turn, 5 cards in hand', CANVAS_WIDTH / 2, 540, 15, '#8fa0cc');
  text(ctx, 'Every run: a branching star map, battles, elites, rest stops, treasures — and a boss at the end.', CANVAS_WIDTH / 2, 575, 15, '#8fa0cc');
  ctx.restore();
}

/** The branching star map. Returns each room's screen rect. */
export function drawMap(ctx, map, hoverId) {
  const { mapLeft, mapTop, mapW, mapH } = LAYOUT;
  const rects = [];
  // Edges first.
  for (const row of map.rows) {
    for (const room of row) {
      for (const id of room.next) {
        const to = roomByIdLocal(map, id);
        if (!to) continue;
        const x1 = mapLeft + room.x * mapW;
        const y1 = mapTop + room.y * mapH;
        const x2 = mapLeft + to.x * mapW;
        const y2 = mapTop + to.y * mapH;
        ctx.strokeStyle = room.visited ? '#5dd39e' : 'rgba(150,180,255,0.35)';
        ctx.lineWidth = room.visited ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }
  }
  // Rooms.
  for (const row of map.rows) {
    for (const room of row) {
      const x = mapLeft + room.x * mapW;
      const y = mapTop + room.y * mapH;
      const info = ROOM_TYPES[room.type];
      const isCurrent = map.current === room;
      const r = isCurrent ? 26 : 20;
      ctx.save();
      if (room.available) {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, r + 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = room.visited ? '#1f6b4a' : room.available ? info.color : '#1a2247';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = room.visited ? '#5dd39e' : info.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      if (isCurrent) {
        text(ctx, 'YOU', x + r + 10, y, 12, '#ffd166', 'left');
      }
      const label = room.type === 'boss' ? 'BOSS' : info.label.toUpperCase();
      text(ctx, label, x, y + r + 16, 11, room.available || room.visited ? '#eef2ff' : '#8fa0cc');
      ctx.restore();
      rects.push({ x: x - 26, y: y - 26, w: 52, h: 52, room });
    }
  }
  text(ctx, 'THE STAR MAP — choose your next room', CANVAS_WIDTH / 2, 96, 26, '#ffe9a8');
  text(ctx, 'Gold rings are rooms you can enter. Your path ends at the Boss.', CANVAS_WIDTH / 2, 126, 15, '#9fb4ff');
  return rects;
}

function roomByIdLocal(map, id) {
  for (const row of map.rows) {
    const found = row.find((room) => room.id === id);
    if (found) return found;
  }
  return null;
}

/** The reward screen: pick one of three cards (or skip). */
export function drawReward(ctx, reward, hoverIndex, hoverSkip) {
  text(ctx, 'THE VOID YIELDS — CHOOSE A CARD', CANVAS_WIDTH / 2, 150, 28, '#ffe9a8');
  text(ctx, `+${reward.gold} starshards   •   add one card to your deck, or skip`, CANVAS_WIDTH / 2, 190, 16, '#c9d4ff');
  const { cardW, cardH } = LAYOUT;
  const gap = 30;
  const totalW = 3 * cardW + 2 * gap;
  const startX = (CANVAS_WIDTH - totalW) / 2;
  const rects = [];
  reward.cards.forEach((card, i) => {
    const x = startX + i * (cardW + gap);
    drawCard(ctx, card, x, 300, cardW, cardH, { hover: hoverIndex === i });
    rects.push({ x, y: 300, w: cardW, h: cardH, index: i });
  });
  const skip = drawButton(ctx, 'Skip', 'keep your deck as it is', CANVAS_WIDTH / 2 - 90, 560, 180, 54, hoverSkip);
  return { cardRects: rects, skipRect: skip };
}

/** The rest stop: heal or upgrade. */
export function drawRest(ctx, run, hoverHeal, hoverUpgrade) {
  text(ctx, 'A QUIET CLEARING AMONG THE STARS', CANVAS_WIDTH / 2, 180, 28, '#ffe9a8');
  text(ctx, 'Rest a while. Mend your wounds — or sharpen one of your cards.', CANVAS_WIDTH / 2, 220, 16, '#c9d4ff');
  text(ctx, `HP ${run.hp} / ${run.maxHp}    •    Deck: ${run.deck.length} cards`, CANVAS_WIDTH / 2, 260, 16, '#c9d4ff');
  const heal = drawButton(ctx, 'Rest & Mend', 'restore 18 HP', CANVAS_WIDTH / 2 - 300, 340, 260, 70, hoverHeal);
  const up = drawButton(ctx, 'Sharpen a Card', 'upgrade a random card (+3)', CANVAS_WIDTH / 2 + 40, 340, 260, 70, hoverUpgrade);
  // Show a few deck cards so the upgrade feels concrete.
  const shown = run.deck.slice(0, 8);
  text(ctx, 'Your deck:', CANVAS_WIDTH / 2, 470, 15, '#9fb4ff');
  shown.forEach((card, i) => {
    const def = CARD_DEFS[card.id];
    text(ctx, `${def.name}${card.upgraded ? '+' : ''}`, CANVAS_WIDTH / 2, 496 + i * 20, 14, card.upgraded ? '#ffd166' : '#c9d4ff');
  });
  return { healRect: heal, upgradeRect: up };
}

/** Victory or defeat overlay, with the run's score. */
export function drawEnd(ctx, run, won, time) {
  drawBackground(ctx, time);
  ctx.save();
  ctx.fillStyle = 'rgba(7,11,30,0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  text(ctx, won ? '★ THE SKY IS MAPPED ★' : 'THE MAP FADES…', CANVAS_WIDTH / 2, 240, 44, won ? '#ffd166' : '#ff8a8a');
  text(ctx, won
    ? 'The Uncharted King is charted. Your atlas is complete, cartographer.'
    : 'The void keeps its secrets this time. Chart it again.', CANVAS_WIDTH / 2, 300, 19, '#c9d4ff');
  const score = runScore(run);
  text(ctx, `SCORE  ${score}`, CANVAS_WIDTH / 2, 380, 30, '#ffe9a8');
  text(ctx, `Rooms cleared: ${run.roomsCleared}   •   Starshards: ${run.gold}   •   HP left: ${run.hp}   •   Deck: ${run.deck.length} cards`, CANVAS_WIDTH / 2, 430, 16, '#9fb4ff');
  text(ctx, 'Press R or click to start a new run', CANVAS_WIDTH / 2, 510, 18, '#ffd166');
  ctx.restore();
}

/** The run's score: rooms, gold, remaining HP, deck size. */
export function runScore(run) {
  return run.roomsCleared * 100 + run.gold + run.hp * 5 + run.deck.length * 10;
}

/** The help overlay (H key), drawn over the current screen. */
export function drawHelp(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,11,30,0.88)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  text(ctx, 'HOW TO PLAY', CANVAS_WIDTH / 2, 180, 30, '#ffe9a8');
  const lines = [
    'Each turn you get 3 Energy and draw up to 5 cards.',
    'Click a card, then click an enemy to attack it — or click a Block / Draw card to use it.',
    'Keys 1–5 play cards (they strike the first living enemy). E ends your turn.',
    'Enemy intents float above them: ATK is the damage coming, BLK is their guard,',
    'STR makes them hit harder, Frail weakens the Block you gain, charging… means a big hit next.',
    'Clear rooms on the star map to reach the Boss. Rest heals, Treasure pays, Elites pay more.',
    'After a battle, pick one of three cards to grow your deck — or skip.',
  ];
  lines.forEach((l, i) => text(ctx, l, CANVAS_WIDTH / 2, 240 + i * 30, 16, '#c9d4ff'));
  text(ctx, 'Press H or click to close', CANVAS_WIDTH / 2, 500, 16, '#ffd166');
  ctx.restore();
}
