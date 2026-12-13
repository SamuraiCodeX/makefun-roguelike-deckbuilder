// Star Cartographer — tiny synthesized sounds.
// One job: short WebAudio bleeps for card plays, hits, turns and wins.
// Everything is generated in code; no audio files are shipped. Silent
// until the first user gesture creates the AudioContext.

let ctx = null;
let muted = false;

/** Create (or reuse) the audio context after a user gesture. Safe to call anytime. */
export function ensureAudio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Toggle sound on and off. Returns the new muted state. */
export function toggleMute() {
  muted = !muted;
  return muted;
}

/** Is sound currently muted? */
export function isMuted() {
  return muted;
}

/** Play one short oscillator note. */
function blip(freq, dur, type, gain, when = 0) {
  const ac = ensureAudio();
  if (!ac) return;
  try {
    const t = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

export function soundPlayCard() {
  blip(660, 0.12, 'triangle', 0.12);
  blip(990, 0.1, 'triangle', 0.08, 0.05);
}

export function soundHit() {
  blip(180, 0.15, 'sawtooth', 0.1);
  blip(90, 0.2, 'square', 0.07, 0.03);
}

export function soundBlock() {
  blip(320, 0.1, 'sine', 0.1);
}

export function soundTurn() {
  blip(440, 0.08, 'sine', 0.08);
  blip(550, 0.08, 'sine', 0.08, 0.07);
}

export function soundWin() {
  blip(523, 0.15, 'triangle', 0.1);
  blip(659, 0.15, 'triangle', 0.1, 0.12);
  blip(784, 0.25, 'triangle', 0.12, 0.24);
}

export function soundLose() {
  blip(330, 0.2, 'sawtooth', 0.08);
  blip(220, 0.3, 'sawtooth', 0.08, 0.15);
}

export function soundClick() {
  blip(880, 0.05, 'sine', 0.06);
}
