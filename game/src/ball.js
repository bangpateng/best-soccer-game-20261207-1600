// Sunset Strikers — the ball: position, height, velocity, and the goal line.
// The ball knows nothing about teams; match.js decides what a crossing means.

import { PITCH, GOAL_HALF, GOAL_DEPTH, CROSSBAR_Z, PHYSICS, BALL_R } from './config.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    z: 0, // height above the turf, in px
    vx: 0,
    vy: 0,
    vz: 0,
    lastTouch: null, // 'ember' | 'azure' | null — who kicked it last
    carrier: null, // the player dribbling it, or null when loose
    lastKicker: null, // the player who kicked it last (may not re-trap at once)
    kickCooldown: 0, // seconds the kicker must wait before trapping it again
    spin: 0, // visual rotation for the ball's markings
  };
}

export function resetBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.carrier = null;
  ball.lastTouch = null;
  ball.lastKicker = null;
  ball.kickCooldown = 0;
}

export function kickBall(ball, vx, vy, vz, kicker) {
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.carrier = null;
  ball.lastTouch = typeof kicker === 'string' ? kicker : kicker.team;
  // The kicker cannot trap their own kick straight back for a beat:
  // without this a pass is re-collected by the passer on the next frame.
  ball.lastKicker = typeof kicker === 'string' ? null : kicker;
  ball.kickCooldown = 0.35;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

// Step the ball one frame. dt is seconds. Carried balls are glued to their carrier.
export function stepBall(ball, dt) {
  if (ball.kickCooldown > 0) ball.kickCooldown -= dt;
  if (ball.carrier) {
    const c = ball.carrier;
    const fx = Math.cos(c.facing);
    const fy = Math.sin(c.facing);
    ball.x = c.x + fx * PHYSICS.dribbleOffset;
    ball.y = c.y + fy * PHYSICS.dribbleOffset;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.spin += dt * 6;
    return;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  // Gravity pulls a rising ball back down; it bounces on the turf.
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= PHYSICS.gravity * dt;
    if (ball.z <= 0 && ball.vz < 0) {
      ball.z = 0;
      ball.vz = -ball.vz * PHYSICS.bounce;
      if (Math.abs(ball.vz) < 40) ball.vz = 0;
    }
  } else {
    ball.z = 0;
  }

  const friction = ball.z > 2 ? PHYSICS.ballAirFriction : PHYSICS.ballGroundFriction;
  const damp = Math.exp(-friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (ball.z === 0 && ballSpeed(ball) < PHYSICS.ballRollStop) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.spin += ballSpeed(ball) * dt * 0.02;
}

// Where is the ball relative to the pitch? Used by match.js for restarts.
export function ballOutStatus(ball) {
  const inMouth =
    ball.y > PITCH.y + PITCH.h / 2 - GOAL_HALF && ball.y < PITCH.y + PITCH.h / 2 + GOAL_HALF;
  if (ball.x < PITCH.x - GOAL_DEPTH) {
    if (inMouth && ball.z < CROSSBAR_Z) return { type: 'goal', side: 'left' };
    return { type: 'behind', side: 'left' };
  }
  if (ball.x > PITCH.x + PITCH.w + GOAL_DEPTH) {
    if (inMouth && ball.z < CROSSBAR_Z) return { type: 'goal', side: 'right' };
    return { type: 'behind', side: 'right' };
  }
  if (ball.y < PITCH.y) return { type: 'sideline', side: 'top' };
  if (ball.y > PITCH.y + PITCH.h) return { type: 'sideline', side: 'bottom' };
  return { type: 'in' };
}

// Keep a loose ball inside the stadium walls (the nets and hoardings stop it).
export function clampBallToStadium(ball) {
  const minX = PITCH.x - GOAL_DEPTH - 6;
  const maxX = PITCH.x + PITCH.w + GOAL_DEPTH + 6;
  const minY = PITCH.y - 26;
  const maxY = PITCH.y + PITCH.h + 26;
  if (ball.x < minX) { ball.x = minX; ball.vx = Math.abs(ball.vx) * 0.4; }
  if (ball.x > maxX) { ball.x = maxX; ball.vx = -Math.abs(ball.vx) * 0.4; }
  if (ball.y < minY) { ball.y = minY; ball.vy = Math.abs(ball.vy) * 0.4; }
  if (ball.y > maxY) { ball.y = maxY; ball.vy = -Math.abs(ball.vy) * 0.4; }
}

export function ballRadius() {
  return BALL_R;
}
