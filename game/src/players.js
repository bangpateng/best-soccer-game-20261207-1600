// Sunset Strikers — the players: bodies, stamina, and every ball action.
// A player is plain data; match.js owns the rules, ai.js owns the decisions.

import {
  PITCH, PLAYER_R, PHYSICS, STAMINA, FORMATION, TEAMS,
} from './config.js';
import { kickBall } from './ball.js';

let nextId = 1;

export function makePlayer(teamId, spot, skin) {
  const team = TEAMS[teamId];
  // Formation spots are given along the team's attack; mirror for the away side.
  const fx = team.attackDir === 1 ? spot.x : 1 - spot.x;
  return {
    id: nextId++,
    team: teamId,
    role: spot.role,
    num: spot.num,
    x: PITCH.x + PITCH.w * fx,
    y: PITCH.y + PITCH.h * spot.y,
    homeX: PITCH.x + PITCH.w * fx,
    homeY: PITCH.y + PITCH.h * spot.y,
    vx: 0,
    vy: 0,
    facing: team.attackDir === 1 ? 0 : Math.PI, // radians: 0 = facing right
    stamina: STAMINA.max,
    sprinting: false,
    tackleTimer: 0, // cooldown after a tackle attempt
    tackleAnim: 0, // lunge animation timer
    shotCharge: 0, // 0..1 while the human holds Space
    chargingShot: false,
    skin,
    speedMul: 1, // AI difficulty / role tweaks multiply this
    diveX: 0, // goalkeeper dive offset (visual + reach)
    diveY: 0,
    diving: 0,
  };
}

export function makeTeam(teamId) {
  const skins = TEAMS[teamId].skin;
  return FORMATION.map((spot, i) => makePlayer(teamId, spot, skins[i % skins.length]));
}

export function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function angleTo(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

// The closest outfield player of a team to a point (goalkeepers excluded unless asked).
export function nearestPlayer(players, x, y, includeGk = false) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (!includeGk && p.role === 'GK') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function nearestPlayerAny(players, x, y) {
  return nearestPlayer(players, x, y, true);
}

// Move a player toward a target point at up to `speed`, with acceleration feel.
export function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx *= Math.exp(-8 * dt);
    p.vy *= Math.exp(-8 * dt);
    return;
  }
  // Ease the velocity toward the wanted one: snappy but not teleporting.
  const k = Math.min(1, 10 * dt);
  p.vx += ((dx / d) * speed - p.vx) * k;
  p.vy += ((dy / d) * speed - p.vy) * k;
  if (Math.hypot(p.vx, p.vy) > 20) p.facing = Math.atan2(p.vy, p.vx);
}

export function applyVelocity(p, dt, driven = true) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  // Stay on the pitch (keepers may step a little behind their line).
  const margin = p.role === 'GK' ? 26 : 8;
  p.x = Math.max(PITCH.x - margin, Math.min(PITCH.x + PITCH.w + margin, p.x));
  p.y = Math.max(PITCH.y - 6, Math.min(PITCH.y + PITCH.h + 6, p.y));
  // A player with no drive input stops quickly; a driven one keeps full speed
  // (the steering code already eases velocity toward its target).
  if (!driven) {
    p.vx *= Math.exp(-8 * dt);
    p.vy *= Math.exp(-8 * dt);
  }
  if (p.tackleTimer > 0) p.tackleTimer -= dt;
  if (p.tackleAnim > 0) p.tackleAnim -= dt;
  if (p.diving > 0) p.diving -= dt;
}

// Stamina: sprinting drains it, everything else restores it. Returns true if gassed.
export function stepStamina(p, sprinting, moving, dt) {
  p.sprinting = sprinting && p.stamina > 1;
  if (p.sprinting) {
    p.stamina = Math.max(0, p.stamina - STAMINA.sprintDrain * dt);
  } else if (!moving) {
    p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.walkRegen * dt);
  } else {
    p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.jogRegen * dt);
  }
  return p.stamina < STAMINA.tiredBelow;
}

export function tiredMultiplier(p) {
  return p.stamina < STAMINA.tiredBelow ? STAMINA.tiredSpeedMul : 1;
}

export function playerSpeed(p, sprinting) {
  const base = sprinting ? PHYSICS.sprintSpeed : PHYSICS.playerSpeed;
  return base * tiredMultiplier(p) * p.speedMul;
}

// --- Ball actions -----------------------------------------------------------

// Ground pass to a team-mate. `lead` puts the ball ahead of a running receiver.
export function doPass(ball, passer, receiver, through = false) {
  const lead = through ? 0.45 : 0.12;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  const ang = angleTo(passer, { x: tx, y: ty });
  const speed = through ? PHYSICS.throughSpeed : PHYSICS.passSpeed;
  kickBall(ball, Math.cos(ang) * speed, Math.sin(ang) * speed, 0, passer);
  passer.facing = ang;
  return { type: through ? 'through' : 'pass', to: receiver };
}

// Shoot at a point (usually inside the goal mouth). power 0..1, aimY shifts the target.
export function doShoot(ball, shooter, targetX, targetY, power) {
  const p = Math.max(0.15, Math.min(1, power));
  const speed = PHYSICS.shotMinSpeed + (PHYSICS.shotMaxSpeed - PHYSICS.shotMinSpeed) * p;
  const ang = Math.atan2(targetY - shooter.y, targetX - shooter.x);
  const rise = PHYSICS.shotRise * p * p;
  kickBall(ball, Math.cos(ang) * speed, Math.sin(ang) * speed, rise, shooter);
  shooter.facing = ang;
  return { type: 'shot', power: p };
}

// Tackle: a lunge at the ball. Returns 'steal' | 'whiff' | 'cooldown'.
export function doTackle(ball, tackler, carrier) {
  if (tackler.tackleTimer > 0) return 'cooldown';
  tackler.tackleTimer = PHYSICS.tackleCooldown;
  tackler.tackleAnim = 0.28;
  const d = dist(tackler, ball);
  if (d > PHYSICS.tackleRange + 14) return 'whiff';
  if (carrier && dist(tackler, carrier) < PHYSICS.tackleRange + 10) {
    const chance = PHYSICS.stealChance * (tackler.stamina > 40 ? 1 : 0.8);
    if (Math.random() < chance) {
      ball.carrier = tackler;
      ball.lastTouch = tackler.team;
      tackler.facing = angleTo(tackler, { x: ball.x, y: ball.y });
      return 'steal';
    }
  }
  return 'whiff';
}

// Can this player pick the ball up right now? (Ball slow and close, nobody owns it.)
export function canCollect(ball, p) {
  if (ball.carrier) return false;
  if (ball.kickCooldown > 0 && ball.lastKicker === p) return false; // own kick: let it travel
  if (ball.z > 26) return false; // a ball over head height cannot be trapped
  if (Math.hypot(ball.vx, ball.vy) > 560) return false; // too hot to control
  return dist(p, ball) < PLAYER_R + 9;
}
