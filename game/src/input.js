// Star Cartographer — keyboard and mouse input.
// One job: translate browser events into canvas coordinates and key names,
// and keep the current pointer position for hover highlights. The game
// logic that answers a click lives in main.js.

import { CANVAS_WIDTH, CANVAS_HEIGHT } from './config.js';

/** Convert a pointer event to canvas coordinates (the canvas is scaled by CSS). */
export function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
  };
}

/** Is point `p` inside rect `r` ({x, y, w, h})? */
export function inside(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

/** A tiny pointer tracker: keeps the last hover position. */
export function makePointer(canvas, onMove) {
  const pointer = { x: -1, y: -1 };
  canvas.addEventListener('pointermove', (event) => {
    const p = canvasPoint(canvas, event);
    pointer.x = p.x;
    pointer.y = p.y;
    if (onMove) onMove(p);
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.x = -1;
    pointer.y = -1;
  });
  return pointer;
}

/** Normalize a key event to the game's key names. */
export function keyName(event) {
  if (event.key === 'Enter') return 'enter';
  if (event.key === 'Escape') return 'escape';
  const k = event.key.toLowerCase();
  if (k >= '1' && k <= '9') return k;
  if (['e', 'r', 'h', 'm', ' '].includes(k)) return k === ' ' ? 'space' : k;
  return null;
}
