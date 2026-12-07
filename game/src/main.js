// Sunset Strikers — entry point: the loop, the canvas, and the debug hook
// the maker's own play-tests use (window.__game). Nothing here draws or
// decides; it only wires the modules together.

import { CANVAS_W, CANVAS_H } from './config.js';
import { createMatch, stepMatch } from './match.js';
import { render } from './render.js';
import { initInput, endFrameInput } from './input.js';
import { unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

initInput(canvas);
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

// ?scene=kickoff|pass|shot|goal stages a real, live game state for screenshots.
const scene = new URLSearchParams(window.location.search).get('scene');
const match = createMatch(scene);

let last = performance.now();

// Test hook: play-tests read state and drive the game through this handle.
window.__game = {
  match,
  state: () => match.state,
  score: () => ({ ...match.score }),
  clock: () => match.elapsed,
  ball: () => ({ x: match.ball.x, y: match.ball.y, z: match.ball.z, carrier: match.ball.carrier?.id ?? null }),
  controlled: () => match.controlled?.id ?? null,
  stamina: () => match.controlled?.stamina ?? null,
};

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  try {
    stepMatch(match, dt);
  } catch (err) {
    // Never let one bad frame kill the match: log it and keep playing.
    console.error('match step failed', err);
  }
  render(ctx, match);
  endFrameInput();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
