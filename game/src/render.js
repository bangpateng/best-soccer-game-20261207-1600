// Sunset Strikers — everything the eye sees: stadium, pitch, players, ball,
// crowd, scoreboard and screens. One canvas, no DOM HUD, so every screenshot
// shows the whole game.

import {
  CANVAS_W, CANVAS_H, PITCH, GOAL_HALF, GOAL_DEPTH, HOARDINGS, CONTROLS,
  TEAMS, PLAYER_R, BALL_R,
} from './config.js';
import { matchClock, resultLine } from './match.js';
import { fanBounce } from './crowd.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStadium(ctx, m) {
  // Golden-hour sky gradient behind the stands.
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, '#2b1a4e');
  sky.addColorStop(0.45, '#7a2d5e');
  sky.addColorStop(0.75, '#e2603a');
  sky.addColorStop(1, '#ffb347');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // The setting sun, low over the far stand.
  const sun = ctx.createRadialGradient(640, 150, 8, 640, 150, 130);
  sun.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
  sun.addColorStop(0.4, 'rgba(255, 190, 90, 0.55)');
  sun.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(480, 0, 320, 300);

  // Stands: dark tiers on all four sides.
  ctx.fillStyle = '#241a33';
  ctx.fillRect(0, 0, CANVAS_W, PITCH.y - 26);
  ctx.fillRect(0, PITCH.y + PITCH.h + 26, CANVAS_W, CANVAS_H - PITCH.y - PITCH.h - 26);
  ctx.fillRect(0, PITCH.y - 26, PITCH.x - 26, PITCH.h + 52);
  ctx.fillRect(PITCH.x + PITCH.w + 26, PITCH.y - 26, CANVAS_W - PITCH.x - PITCH.w - 26, PITCH.h + 52);

  // Hoardings between the stands and the pitch.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const boards = HOARDINGS;
  for (let i = 0; i < boards.length; i++) {
    const bx = PITCH.x + (i + 0.5) * (PITCH.w / boards.length);
    drawBoard(ctx, bx - 78, PITCH.y - 24, 156, 18, boards[i], i % 2 ? '#ffd23e' : '#fff3e0');
    drawBoard(ctx, bx - 78, PITCH.y + PITCH.h + 6, 156, 18, boards[(i + 3) % boards.length], i % 2 ? '#fff3e0' : '#ffd23e');
  }

  // The crowd, bouncing when the game excites them.
  for (const fan of m.crowd.fans) {
    const bounce = fanBounce(m.crowd, fan);
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - bounce, fan.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBoard(ctx, x, y, w, h, text, bg) {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#241a33';
  ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? '#3da33d' : '#379237';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 10, PITCH.y, PITCH.w / 10 + 1, PITCH.h);
  }
  // Subtle centre glow where the sun hits the grass.
  const glow = ctx.createRadialGradient(640, 360, 20, 640, 360, 420);
  glow.addColorStop(0, 'rgba(255, 220, 120, 0.10)');
  glow.addColorStop(1, 'rgba(255, 220, 120, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.5;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';

  // Boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, penalty spots, corner arcs.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    const cy = PITCH.y + PITCH.h / 2;
    ctx.strokeRect(Math.min(x0, x0 + dir * 132), cy - 168, 132, 336);
    ctx.strokeRect(Math.min(x0, x0 + dir * 56), cy - 96, 56, 192);
    ctx.beginPath();
    ctx.arc(x0 + dir * 96, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 96, cy, 62, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Corner arcs.
    for (const cy2 of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(x0, cy2, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, side) {
  // side: 'left' (Ember's goal) or 'right' (Azure's).
  const x0 = side === 'left' ? PITCH.x : PITCH.x + PITCH.w;
  const dir = side === 'left' ? -1 : 1;
  const cy = PITCH.y + PITCH.h / 2;
  const top = cy - GOAL_HALF;
  const bottom = cy + GOAL_HALF;
  const x1 = x0 + dir * GOAL_DEPTH;
  // Net: faint white grid.
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.fillRect(Math.min(x0, x1), top, GOAL_DEPTH, GOAL_HALF * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= GOAL_DEPTH; gx += 8) {
    ctx.beginPath();
    ctx.moveTo(x0 + dir * gx, top);
    ctx.lineTo(x0 + dir * gx, bottom);
    ctx.stroke();
  }
  for (let gy = top; gy <= bottom; gy += 10) {
    ctx.beginPath();
    ctx.moveTo(Math.min(x0, x1), gy);
    ctx.lineTo(Math.max(x0, x1), gy);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, top);
  ctx.lineTo(x1, top);
  ctx.lineTo(x1, bottom);
  ctx.lineTo(x0, bottom);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function drawPlayer(ctx, p, m) {
  const team = TEAMS[p.team];
  const isControlled = m.controlled === p;
  const isCarrier = m.ball.carrier === p;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_R * 0.85, PLAYER_R * 0.95, PLAYER_R * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tackle lunge stretches the body toward the ball.
  const lunge = p.tackleAnim > 0 ? 1 + (0.28 - p.tackleAnim) * 1.2 : 1;
  const bx = p.x + Math.cos(p.facing) * (lunge - 1) * 8;
  const by = p.y + Math.sin(p.facing) * (lunge - 1) * 8;

  // Ring under the controlled player, and a marker on the ball carrier.
  if (isControlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_R - 14);
    ctx.lineTo(p.x - 6, p.y - PLAYER_R - 24);
    ctx.lineTo(p.x + 6, p.y - PLAYER_R - 24);
    ctx.closePath();
    ctx.fill();
  }
  if (isCarrier) {
    ctx.strokeStyle = 'rgba(255,210,62,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Body: shirt circle, head, facing tick.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(bx, by, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shirtDark;
  ctx.beginPath();
  ctx.arc(bx, by + 3, PLAYER_R * 0.72, 0, Math.PI);
  ctx.fill();
  // Head.
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(bx + Math.cos(p.facing) * 3, by - 3 + Math.sin(p.facing) * 3, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), bx, by + 1);
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx + Math.cos(p.facing) * (PLAYER_R - 1), by + Math.sin(p.facing) * (PLAYER_R - 1));
  ctx.lineTo(bx + Math.cos(p.facing) * (PLAYER_R + 5), by + Math.sin(p.facing) * (PLAYER_R + 5));
  ctx.stroke();

  // Stamina bar under the controlled player; tired players show amber.
  if (isControlled) {
    const w = 34;
    const x = p.x - w / 2;
    const y = p.y + PLAYER_R + 7;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, x - 1, y - 1, w + 2, 7, 3);
    ctx.fill();
    ctx.fillStyle = p.stamina < 25 ? '#ff9f1c' : '#7be0a3';
    rr(ctx, x, y, Math.max(0, w * (p.stamina / 100)), 5, 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText('YOU', p.x, p.y + PLAYER_R + 20);
  }
}

function drawBall(ctx, ball) {
  // Shadow shrinks and fades as the ball rises.
  const h = ball.z;
  const shadowScale = Math.max(0.35, 1 - h / 320);
  ctx.fillStyle = `rgba(0,0,0,${0.3 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_R * 0.8, BALL_R * shadowScale, BALL_R * 0.45 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const bx = ball.x;
  const by = ball.y - h;
  const r = BALL_R + h * 0.012;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Rotating pentagon patches so the spin reads at speed.
  ctx.fillStyle = '#1c1c22';
  const a = ball.spin;
  for (let i = 0; i < 3; i++) {
    const ang = a + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(ang) * r * 0.45, by + Math.sin(ang) * r * 0.45, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(bx, by, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, m) {
  const w = 340;
  const h = 52;
  const x = (CANVAS_W - w) / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(20,12,36,0.88)';
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.ember.shirt;
  ctx.fillText('EMBER', x + 108, y + h / 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.azure.shirt;
  ctx.fillText('AZURE', x + w - 108, y + h / 2);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${m.score.ember} - ${m.score.azure}`, x + w / 2, y + h / 2 - 7);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(matchClock(m), x + w / 2, y + h / 2 + 15);
}

// Mini stats strip, tucked above the controls hint so it never collides
// with the hoardings: shots and completed passes, both teams.
function drawStatsStrip(ctx, m) {
  const s = m.stats;
  const text = `Shots ${s.ember.shots}-${s.azure.shots}    Passes ${s.ember.passesDone}/${s.ember.passes} - ${s.azure.passesDone}/${s.azure.passes}`;
  ctx.font = '12px system-ui, sans-serif';
  const tw = ctx.measureText(text).width + 24;
  const x = (CANVAS_W - tw) / 2;
  const y = CANVAS_H - 32;
  ctx.fillStyle = 'rgba(20,12,36,0.75)';
  rr(ctx, x, y, tw, 18, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, CANVAS_W / 2, y + 9.5);
}

function drawShotMeter(ctx, m) {
  const c = m.controlled;
  if (!c || !c.chargingShot) return;
  const w = 64;
  const h = 9;
  const x = c.x - w / 2;
  const y = c.y - PLAYER_R - 32;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  rr(ctx, x - 2, y - 2, w + 4, h + 4, 4);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#7be0a3');
  grad.addColorStop(0.6, '#ffd23e');
  grad.addColorStop(1, '#ff5a2a');
  ctx.fillStyle = grad;
  rr(ctx, x, y, Math.max(2, w * m.shotCharge), h, 3);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POWER', c.x, y - 6);
}

function drawBanner(ctx, m) {
  if (!m.banner) return;
  const b = m.banner;
  const cx = CANVAS_W / 2;
  const cy = CANVAS_H / 2 - 40;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Pop-in scale from the banner's remaining time.
  const pop = b.timer > 2.6 ? 1 + (b.timer - 2.6) * 0.4 : 1;
  ctx.translate(cx, cy);
  ctx.scale(pop, pop);
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.strokeText(b.text, 0, 0);
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(b.text, 0, 0);
  if (b.sub) {
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeText(b.sub, 0, 46);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(b.sub, 0, 46);
  }
  ctx.restore();
}

function drawControlsHint(ctx) {
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'WASD move · SHIFT sprint · X pass / tackle · C through ball · SPACE hold to shoot · Q switch · Click pass / shoot · P pause',
    CANVAS_W / 2, CANVAS_H - 10,
  );
}

function drawMenu(ctx, m) {
  ctx.fillStyle = 'rgba(16,8,32,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText('SUNSET STRIKERS', CANVAS_W / 2, 150);
  const grad = ctx.createLinearGradient(0, 110, 0, 190);
  grad.addColorStop(0, '#ffd23e');
  grad.addColorStop(1, '#ff5a2a');
  ctx.fillStyle = grad;
  ctx.fillText('SUNSET STRIKERS', CANVAS_W / 2, 150);

  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('THE GOLDEN HOUR CUP  ·  5-A-SIDE  ·  EMBER FC vs AZURE FC', CANVAS_W / 2, 205);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('Ninety minutes, squeezed into two and a half. Win the cup before the sun goes down.', CANVAS_W / 2, 235);

  // Controls card.
  const cw = 460;
  const ch = CONTROLS.length * 24 + 30;
  const cx = (CANVAS_W - cw) / 2;
  const cy = 268;
  ctx.fillStyle = 'rgba(20,12,36,0.85)';
  rr(ctx, cx, cy, cw, ch, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.stroke();
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.textAlign = 'left';
  ctx.fillText('HOW TO PLAY', cx + 20, cy + 24);
  ctx.font = '14px system-ui, sans-serif';
  CONTROLS.forEach(([key, what], i) => {
    const y = cy + 50 + i * 24;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(key, cx + 20, y);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(what, cx + 220, y);
  });

  const blink = Math.sin(performance.now() / 280) > -0.2;
  if (blink) {
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', CANVAS_W / 2, cy + ch + 42);
  }
}

function drawFullTime(ctx, m) {
  ctx.fillStyle = 'rgba(16,8,32,0.66)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText('FULL TIME', CANVAS_W / 2, 150);
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('FULL TIME', CANVAS_W / 2, 150);

  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`EMBER ${m.score.ember}  —  ${m.score.azure} AZURE`, CANVAS_W / 2, 215);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = m.result === 'win' ? '#7be0a3' : m.result === 'loss' ? '#ff8fb3' : '#ffd23e';
  ctx.fillText(resultLine(m), CANVAS_W / 2, 258);

  // Stats table.
  const s = m.stats;
  const rows = [
    ['Shots', s.ember.shots, s.azure.shots],
    ['Passes completed', s.ember.passesDone, s.azure.passesDone],
    ['Tackles won', s.ember.tackles, s.azure.tackles],
    ['Possession', `${possessionPct(m, 'ember')}%`, `${possessionPct(m, 'azure')}%`],
  ];
  const tw = 420;
  const tx = (CANVAS_W - tw) / 2;
  const ty = 300;
  ctx.fillStyle = 'rgba(20,12,36,0.85)';
  rr(ctx, tx, ty, tw, rows.length * 30 + 20, 12);
  ctx.fill();
  ctx.font = '16px system-ui, sans-serif';
  rows.forEach(([label, a, b], i) => {
    const y = ty + 30 + i * 30;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.textAlign = 'left';
    ctx.fillText(label, tx + 20, y);
    ctx.fillStyle = '#ff8a5c';
    ctx.textAlign = 'right';
    ctx.fillText(String(a), tx + tw / 2 - 10, y);
    ctx.fillStyle = '#8ab8ff';
    ctx.textAlign = 'left';
    ctx.fillText(String(b), tx + tw / 2 + 10, y);
  });

  const blink = Math.sin(performance.now() / 280) > -0.2;
  if (blink) {
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText('PRESS R OR CLICK FOR A REMATCH', CANVAS_W / 2, ty + rows.length * 30 + 52);
  }
}

function possessionPct(m, team) {
  const total = m.possession.ember + m.possession.azure;
  if (total < 1) return 50;
  return Math.round((m.possession[team] / total) * 100);
}

export function render(ctx, m) {
  drawStadium(ctx, m);
  drawPitch(ctx);
  drawGoal(ctx, 'left');
  drawGoal(ctx, 'right');

  // Depth sort: players and the ball draw in pitch order.
  const actors = [...m.ember, ...m.azure].map((p) => ({ y: p.y, draw: () => drawPlayer(ctx, p, m) }));
  actors.push({ y: m.ball.y, draw: () => drawBall(ctx, m.ball) });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();

  drawShotMeter(ctx, m);
  drawScoreboard(ctx, m);
  drawStatsStrip(ctx, m);
  drawControlsHint(ctx);
  drawBanner(ctx, m);

  if (m.state === 'menu') drawMenu(ctx, m);
  if (m.state === 'fulltime') drawFullTime(ctx, m);
}
