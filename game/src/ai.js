// Sunset Strikers — the brains: team-mate support runs, opponent pressing,
// passing and shooting choices, and the goalkeepers.
// Every decision here is a small readable rule, no black boxes.

import { PITCH, GOAL_HALF, AI, PHYSICS } from './config.js';
import {
  dist, angleTo, nearestPlayer, nearestPlayerAny, moveToward, applyVelocity,
  stepStamina, playerSpeed, doPass, doShoot, doTackle, canCollect,
} from './players.js';

// Where a player stands when their team does NOT have the ball: home spot
// shifted toward the ball, so the team stays compact and goal-side.
export function supportSpot(p, ball, team) {
  const dir = team.attackDir;
  const pull = 0.22;
  const hx = p.homeX + (ball.x - (PITCH.x + PITCH.w / 2)) * pull * 0.35;
  const hy = p.homeY + (ball.y - (PITCH.y + PITCH.h / 2)) * pull;
  // Defenders stay goal-side of the ball; forwards push up a touch.
  const goalX = team.goalX;
  const bias = p.role === 'FW' ? 60 * dir : p.role === 'DF' ? -40 * dir : 0;
  const sx = Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.w - 20, hx + bias));
  const sy = Math.max(PITCH.y + 20, Math.min(PITCH.y + PITCH.h - 20, hy));
  return { x: sx, y: sy };
}

// Pick the best pass receiver: ahead of the passer, open, and in a good lane.
export function pickPassReceiver(passer, mates) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === passer || m.role === 'GK') continue;
    const d = dist(passer, m);
    if (d < 30 || d > 620) continue;
    const ang = angleTo(passer, m);
    // Forward progress matters most; a sideways ball is fine, a backwards one is a last resort.
    const forward = Math.cos(ang) * passerTeamDir(passer);
    const openness = 1; // kept simple: the press check happens at the call site
    const score = forward * 2.2 + (1 - d / 620) * 0.8 + openness * 0.3 + Math.random() * 0.2;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

function passerTeamDir(p) {
  return p.team === 'ember' ? 1 : -1;
}

// The goal mouth this team is attacking, as a point (with a little aim jitter).
export function attackGoalPoint(team, jitter = 0) {
  const gx = team.attackDir === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  const spread = GOAL_HALF - 18;
  return { x: gx, y: cy + (Math.random() * 2 - 1) * spread * jitter + (Math.random() * 2 - 1) * 6 };
}

export function goalDistance(p, team) {
  const g = attackGoalPoint(team, 0);
  return dist(p, g);
}

// --- Goalkeeper ------------------------------------------------------------
// Stands a little off the line, shuffles with the ball, dives at fast shots.
export function stepKeeper(gk, ball, team, dt) {
  const cy = PITCH.y + PITCH.h / 2;
  const lineX = team.goalX + (team.attackDir === 1 ? AI.gkLineOffset : -AI.gkLineOffset);
  // Track the ball's height across the pitch, but loosely: a keeper who
  // shadows every move leaves no corner to aim at.
  const trackY = cy + (ball.y - cy) * 0.22;
  const tx = lineX;
  const ty = Math.max(cy - GOAL_HALF - 30, Math.min(cy + GOAL_HALF + 30, trackY));

  const incoming = ball.vx * -team.attackDir > 260 && Math.abs(ball.x - team.goalX) < 420 && ball.z < 80;
  if (incoming && gk.diving <= 0) {
    // Dive at a shot that is actually off-centre; a central ball is held by
    // staying set. The guess is imperfect, so a corner can still beat them.
    const t = Math.abs((team.goalX - ball.x) / (ball.vx || 1));
    const crossY = ball.y + ball.vy * t;
    if (Math.abs(crossY - cy) > 25) {
      const guess = crossY + (Math.random() * 2 - 1) * 18;
      gk.diving = 0.55;
      gk.diveX = (team.goalX - gk.x) * 0.4;
      gk.diveY = Math.max(-GOAL_HALF - 20, Math.min(GOAL_HALF + 20, guess - cy)) * 0.9;
    }
  }
  if (gk.diving > 0) {
    gk.x += gk.diveX * dt * 2.0;
    gk.y += gk.diveY * dt * 2.0;
    gk.facing = Math.atan2(gk.diveY, gk.diveX || 1);
  } else {
    moveToward(gk, tx, ty, PHYSICS.playerSpeed * 0.9, dt);
  }
  applyVelocity(gk, dt);
  stepStamina(gk, false, Math.hypot(gk.vx, gk.vy) > 20, dt);
}

// --- One AI-controlled outfield player -------------------------------------
// `hasBall` is true when this player's team owns the ball; `carrier` is the ball owner.
export function stepOutfieldAI(p, ball, mates, foes, carrier, team, controlled, dt, decide) {
  if (p === controlled) return; // the human drives this one
  const myBall = carrier && carrier.team === p.team;
  const iAmCarrier = carrier === p;

  if (iAmCarrier) {
    // With the ball: dribble at goal, pass if pressed, shoot in range.
    const goal = attackGoalPoint(team, 0.4);
    const dGoal = dist(p, goal);
    const presser = nearestPlayer(foes, p.x, p.y);
    const pressed = presser && dist(presser, p) < AI.passUnderPressure;

    if (decide) {
      if (dGoal < AI.shootRange && Math.abs(angleTo(p, goal)) < 1.1) {
        const power = 0.55 + Math.min(0.45, (AI.shootRange - dGoal) / AI.shootRange * 0.5);
        doShoot(ball, p, goal.x, goal.y, power);
        return { type: 'shot', power };
      }
      if (pressed) {
        const recv = pickPassReceiver(p, mates);
        if (recv) {
          doPass(ball, p, recv, Math.random() < 0.3);
          return { type: 'pass', to: recv };
        }
      }
      // Occasionally pick a team-mate out even without pressure: keep the ball moving.
      if (Math.random() < 0.012) {
        const recv = pickPassReceiver(p, mates);
        if (recv) {
          doPass(ball, p, recv, false);
          return { type: 'pass', to: recv };
        }
      }
    }
    // Dribble toward goal, steering around the nearest presser.
    let tx = goal.x;
    let ty = goal.y;
    if (presser && dist(presser, p) < 90) {
      const away = angleTo(presser, p);
      tx = p.x + Math.cos(away) * 120;
      ty = p.y + Math.sin(away) * 120;
    }
    moveToward(p, tx, ty, playerSpeed(p, false) * 0.92, dt);
  } else if (myBall) {
    // My team has it: run into space — spread out, and push up.
    const spot = supportSpot(p, ball, team);
    const push = team.attackDir * 70;
    moveToward(p, spot.x + push, spot.y, playerSpeed(p, false) * 0.85, dt);
  } else {
    // Defending: the closest outfield player presses the carrier, the rest cover.
    const closest = nearestPlayer(mates.filter((m) => m.role !== 'GK' && m !== controlled), ball.x, ball.y);
    if (closest === p && carrier) {
      moveToward(p, carrier.x, carrier.y, playerSpeed(p, true) * 0.97, dt);
      // Tackle when close enough.
      if (dist(p, carrier) < PHYSICS.tackleRange + 6) {
        doTackle(ball, p, carrier);
      }
    } else {
      // Goal-side cover: between the ball and our goal.
      const goalX = team.goalX;
      const cx = ball.x + (goalX - ball.x) * 0.3;
      const cy = ball.y + (PITCH.y + PITCH.h / 2 - ball.y) * 0.25;
      moveToward(p, cx, cy, playerSpeed(p, false) * 0.8, dt);
    }
  }

  applyVelocity(p, dt);
  const moving = Math.hypot(p.vx, p.vy) > 20;
  stepStamina(p, false, moving, dt);

  // Pick up a loose ball we run into.
  if (!ball.carrier && canCollect(ball, p)) {
    ball.carrier = p;
    ball.lastTouch = p.team;
  }
  return null;
}
