// Sunset Strikers — the crowd: dots in the stands that watch the ball,
// bounce when excited, and erupt when it crosses the line.

import { PITCH, CROWD, CANVAS_W, CANVAS_H } from './config.js';

// Deterministic crowd so every load looks the same (seeded, no Math.random here).
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SHIRT_COLORS = [
  '#ff5a2a', '#2a7fff', '#ffd23e', '#f2f2f2', '#ff8fb3',
  '#7be0a3', '#c9a0ff', '#ffb347', '#8ad4ff', '#e8e8e8',
];

export function makeCrowd() {
  const rand = mulberry32(20261207);
  const fans = [];
  // Stands on all four sides: top, bottom, left, right of the pitch.
  const zones = [
    { x0: PITCH.x - 40, x1: PITCH.x + PITCH.w + 40, y0: 18, y1: PITCH.y - 34, rows: CROWD.rows }, // top
    { x0: PITCH.x - 40, x1: PITCH.x + PITCH.w + 40, y0: PITCH.y + PITCH.h + 34, y1: CANVAS_H - 14, rows: CROWD.rows }, // bottom
    { x0: 14, x1: PITCH.x - 34, y0: PITCH.y - 20, y1: PITCH.y + PITCH.h + 20, rows: 4 }, // left
    { x0: PITCH.x + PITCH.w + 34, x1: CANVAS_W - 14, y0: PITCH.y - 20, y1: PITCH.y + PITCH.h + 20, rows: 4 }, // right
  ];
  for (const z of zones) {
    const w = z.x1 - z.x0;
    const h = z.y1 - z.y0;
    const cols = Math.floor(w / 13);
    const rows = z.rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rand() < 0.12) continue; // a few empty seats
        fans.push({
          x: z.x0 + (c + 0.5) * (w / cols) + (rand() - 0.5) * 5,
          y: z.y0 + (r + 0.5) * (h / rows) + (rand() - 0.5) * 3,
          color: SHIRT_COLORS[Math.floor(rand() * SHIRT_COLORS.length)],
          phase: rand() * Math.PI * 2, // each fan bounces on their own beat
          size: 2.6 + rand() * 1.8,
        });
      }
    }
  }
  return { fans, excitement: 0, roar: 0 };
}

export function crowdExcite(crowd, amount) {
  crowd.excitement = Math.min(1, crowd.excitement + amount);
}

export function stepCrowd(crowd, dt) {
  crowd.excitement = Math.max(0, crowd.excitement - CROWD.excitementDecay * dt);
  crowd.roar += dt;
}

// How high a fan is bouncing right now (0 when calm, up to ~7px when erupting).
export function fanBounce(crowd, fan) {
  const e = crowd.excitement;
  if (e < 0.08) return 0;
  const beat = Math.sin(crowd.roar * 9 + fan.phase);
  return Math.max(0, beat) * e * 7;
}
