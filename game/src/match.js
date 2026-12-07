// Sunset Strikers — the match: states, clock, score, restarts, and the human's
// controls. This is the referee and the manager in one file.

import {
  PITCH, GOAL_HALF, MATCH_SECONDS, MATCH_MINUTES, TEAMS, PHYSICS, AI,
} from './config.js';
import { makeBall, resetBall, stepBall, ballOutStatus, clampBallToStadium, kickBall } from './ball.js';
import {
  makeTeam, dist, angleTo, nearestPlayer, nearestPlayerAny, moveToward, applyVelocity,
  stepStamina, playerSpeed, tiredMultiplier, doPass, doShoot, doTackle, canCollect,
} from './players.js';
import { stepKeeper, stepOutfieldAI, pickPassReceiver, attackGoalPoint } from './ai.js';
import { makeCrowd, crowdExcite, stepCrowd } from './crowd.js';
import * as sfx from './audio.js';
import {
  isDown, wasPressed, moveVector, sprintHeld, shootHeld, takeClick, anyPressed,
} from './input.js';

export const STATES = ['menu', 'kickoff', 'play', 'goal', 'restart', 'fulltime'];

export function createMatch(scene = null) {
  const m = {
    state: 'menu',
    stateTimer: 0,
    paused: false,
    elapsed: 0, // real seconds of play (drives the match clock)
    score: { ember: 0, azure: 0 },
    stats: {
      ember: { shots: 0, passes: 0, passesDone: 0, tackles: 0 },
      azure: { shots: 0, passes: 0, passesDone: 0, tackles: 0 },
    },
    possession: { ember: 0, azure: 0 },
    ball: makeBall(),
    ember: makeTeam('ember'),
    azure: makeTeam('azure'),
    crowd: makeCrowd(),
    controlled: null, // the Ember outfield player the human drives
    kickoffTeam: 'ember',
    restartKind: null, // 'throw' | 'corner' | 'goalkick'
    restartTeam: null,
    restartPos: null,
    goalScorer: null,
    lastGoalText: '',
    banner: null, // {text, sub, timer} drawn big on screen
    pendingPass: null, // {to, team, timer} — completed when the receiver traps it
    threatTimer: 0, // how long a fast ball has threatened a goal (keeper reaction time)
    switchCooldown: 0,
    aiTimer: 0,
    shotCharge: 0,
    muted: false,
    result: null, // 'win' | 'draw' | 'loss' at full time
  };
  m.controlled = nearestPlayer(m.ember, m.ball.x, m.ball.y);
  if (scene) applyScene(m, scene);
  return m;
}

export function matchClock(m) {
  const mins = (m.elapsed / MATCH_SECONDS) * MATCH_MINUTES;
  const mm = Math.floor(mins);
  const ss = Math.floor((mins - mm) * 60);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function setBanner(m, text, sub = '', seconds = 1.6) {
  m.banner = { text, sub, timer: seconds };
}

function lineUp(m, kickoffTeam) {
  // Everyone back to their formation spot; the kicking team's forward takes the ball.
  for (const p of [...m.ember, ...m.azure]) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.stamina = Math.min(100, p.stamina + 25); // a breather at every restart
    p.facing = p.team === 'ember' ? 0 : Math.PI;
    p.shotCharge = 0;
    p.chargingShot = false;
  }
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  resetBall(m.ball, cx, cy);
  const kickers = kickoffTeam === 'ember' ? m.ember : m.azure;
  const fw = kickers.find((p) => p.role === 'FW');
  m.ball.carrier = fw;
  m.ball.lastTouch = kickoffTeam;
  m.kickoffTeam = kickoffTeam;
  m.controlled = nearestPlayer(m.ember, cx, cy);
}

function startKickoff(m, team) {
  lineUp(m, team);
  m.state = 'kickoff';
  m.stateTimer = 1.4;
  setBanner(m, 'KICK OFF!', `${TEAMS[team].name} to start`, 1.4);
  sfx.whistleSound(1);
}

export function startMatch(m) {
  m.score = { ember: 0, azure: 0 };
  m.elapsed = 0;
  m.possession = { ember: 0, azure: 0 };
  m.stats = {
    ember: { shots: 0, passes: 0, passesDone: 0, tackles: 0 },
    azure: { shots: 0, passes: 0, passesDone: 0, tackles: 0 },
  };
  startKickoff(m, 'ember');
}

// --- Human passing ----------------------------------------------------------
function humanPassTarget(m, through) {
  const c = m.controlled;
  const mv = moveVector();
  const dir = mv.x !== 0 || mv.y !== 0 ? Math.atan2(mv.y, mv.x) : c.facing;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of m.ember) {
    if (mate === c || mate.role === 'GK') continue;
    const d = dist(c, mate);
    if (d < 25 || d > 660) continue;
    const ang = angleTo(c, mate);
    const align = Math.cos(ang - dir);
    if (align < -0.1) continue;
    const forward = Math.cos(ang); // Ember attacks to the right
    const score = align * 2.2 + forward * 1.1 + (1 - d / 660) * 0.5;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

// --- Restarts ----------------------------------------------------------------
function awardRestart(m, kind, team, x, y) {
  m.state = 'restart';
  m.stateTimer = 1.1;
  m.restartKind = kind;
  m.restartTeam = team;
  m.restartPos = { x, y };
  const takers = team === 'ember' ? m.ember : m.azure;
  const taker = kind === 'goalkick'
    ? takers.find((p) => p.role === 'GK')
    : nearestPlayerAny(takers, x, y);
  // Place the ball, put the taker on it, push everyone else off the spot.
  resetBall(m.ball, x, y);
  taker.x = kind === 'goalkick' ? x + (team === 'ember' ? 30 : -30) : x;
  taker.y = y;
  taker.vx = 0;
  taker.vy = 0;
  for (const p of [...m.ember, ...m.azure]) {
    if (p === taker) continue;
    const d = dist(p, { x, y });
    if (d < 80) {
      const a = angleTo({ x, y }, p);
      p.x = x + Math.cos(a) * 80;
      p.y = y + Math.sin(a) * 80;
    }
  }
  m.ball.carrier = taker;
  m.ball.lastTouch = team;
  m.controlled = team === 'ember' ? taker : nearestPlayer(m.ember, x, y);
  const label = kind === 'throw' ? 'THROW-IN' : kind === 'corner' ? 'CORNER' : 'GOAL KICK';
  setBanner(m, label, TEAMS[team].name, 1.1);
}

function handleBallOut(m) {
  const out = ballOutStatus(m.ball);
  if (out.type === 'in') return;
  if (out.type === 'goal') {
    const scorer = out.side === 'left' ? 'azure' : 'ember'; // left goal belongs to Ember
    m.score[scorer]++;
    m.goalScorer = scorer;
    m.state = 'goal';
    m.stateTimer = 3.2;
    m.lastGoalText = scorer === 'ember' ? 'GOOOAL! EMBER SCORE!' : 'GOAL — AZURE SCORE';
    setBanner(m, 'GOOOAL!', `${TEAMS[scorer].name} find the net`, 3.0);
    crowdExcite(m.crowd, 1);
    sfx.cheerSound(true);
    sfx.hornSound();
    sfx.whistleSound(1);
    m.ball.carrier = null;
    return;
  }
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  const last = m.ball.lastTouch || 'ember';
  if (out.type === 'sideline') {
    const x = Math.max(PITCH.x + 10, Math.min(PITCH.x + PITCH.w - 10, m.ball.x));
    const y = out.side === 'top' ? PITCH.y + 4 : PITCH.y + PITCH.h - 4;
    awardRestart(m, 'throw', last === 'ember' ? 'azure' : 'ember', x, y);
  } else {
    // Behind the goal line, outside the mouth.
    const attacking = out.side === 'left' ? 'azure' : 'ember';
    const defending = out.side === 'left' ? 'ember' : 'azure';
    if (last === attacking) {
      // Attacker touched it last: goal kick for the defenders.
      const gx = defending === 'ember' ? PITCH.x + 90 : PITCH.x + PITCH.w - 90;
      awardRestart(m, 'goalkick', defending, gx, cy);
    } else {
      // Defender touched it last: corner for the attackers.
      const gx = attacking === 'ember' ? PITCH.x + PITCH.w - 14 : PITCH.x + 14;
      const gy = m.ball.y < cy ? PITCH.y + 14 : PITCH.y + PITCH.h - 14;
      awardRestart(m, 'corner', attacking, gx, gy);
    }
  }
}

// --- Goalkeeper saves & blocks ----------------------------------------------
function trySaves(m) {
  const b = m.ball;
  if (b.carrier || b.z > 55) return;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed < 300) return;
  // A keeper needs a beat to react: a shot from point-blank range beats them.
  if (m.threatTimer < 0.12) return;
  for (const gk of [m.ember[0], m.azure[0]]) {
    const d = dist(gk, b);
    if (d < 26) {
      // Parry it away from goal, up in the air.
      const away = gk.team === 'ember' ? 1 : -1;
      b.vx = away * (140 + Math.random() * 120) + (Math.random() - 0.5) * 160;
      b.vy = (Math.random() - 0.5) * 320;
      b.vz = 150 + Math.random() * 120;
      b.lastTouch = gk.team;
      crowdExcite(m.crowd, 0.45);
      sfx.oohSound();
      return;
    }
  }
  // An outfield body in the way takes the pace off a shot.
  for (const p of [...m.ember, ...m.azure]) {
    if (p.role === 'GK') continue;
    if (dist(p, b) < 17) {
      b.vx *= -0.25;
      b.vy *= -0.25;
      b.vz = Math.max(b.vz, 60);
      b.lastTouch = p.team;
      sfx.kickSound(0.3);
      return;
    }
  }
}

// --- The human ---------------------------------------------------------------
function stepHuman(m, dt) {
  const c = m.controlled;
  if (!c) return;
  const mv = moveVector();
  const moving = mv.x !== 0 || mv.y !== 0;
  const wantSprint = sprintHeld() && moving;
  const hasBall = m.ball.carrier === c;

  // Movement.
  const speed = playerSpeed(c, wantSprint);
  const k = Math.min(1, 12 * dt);
  c.vx += (mv.x * speed - c.vx) * k;
  c.vy += (mv.y * speed - c.vy) * k;
  if (moving) c.facing = Math.atan2(mv.y, mv.x);
  applyVelocity(c, dt, moving);
  stepStamina(c, wantSprint, moving, dt);

  // Switching: Q / Tab cycles to the next-nearest team-mate to the ball.
  if (wasPressed('KeyQ') || wasPressed('Tab')) {
    const mates = m.ember.filter((p) => p.role !== 'GK' && p !== c)
      .sort((a, b) => dist(a, m.ball) - dist(b, m.ball));
    if (mates.length) m.controlled = mates[0];
    return;
  }

  // Mouse: click a team-mate to pass to them, or a spot to shoot at.
  const click = takeClick();
  if (click && m.state === 'play') {
    if (hasBall) {
      const mate = m.ember.find((p) => p !== c && p.role !== 'GK' && dist(p, click) < 34);
      if (mate) {
        doPass(m.ball, c, mate, false);
        m.stats.ember.passes++;
        m.pendingPass = { to: mate, team: 'ember', timer: 1.6 };
        sfx.kickSound(0.4);
      } else {
        const d = dist(c, click);
        const power = 0.35 + Math.min(0.65, d / 800);
        doShoot(m.ball, c, click.x, click.y, power);
        m.stats.ember.shots++;
        crowdExcite(m.crowd, 0.3);
        sfx.kickSound(power);
      }
    } else {
      // Click one of our own to take control of them.
      const mate = m.ember.find((p) => p.role !== 'GK' && dist(p, click) < 30);
      if (mate) m.controlled = mate;
    }
  }

  if (hasBall) {
    // Ground pass.
    if (wasPressed('KeyX')) {
      const recv = humanPassTarget(m, false);
      if (recv) {
        doPass(m.ball, c, recv, false);
        m.stats.ember.passes++;
        m.pendingPass = { to: recv, team: 'ember', timer: 1.6 };
        sfx.kickSound(0.4);
      }
    }
    // Through ball: ahead of a runner.
    if (wasPressed('KeyC')) {
      const recv = humanPassTarget(m, true);
      if (recv) {
        doPass(m.ball, c, recv, true);
        m.stats.ember.passes++;
        m.pendingPass = { to: recv, team: 'ember', timer: 1.8 };
        sfx.kickSound(0.55);
      }
    }
    // Shooting: hold Space to charge, release to shoot.
    if (shootHeld()) {
      c.chargingShot = true;
      m.shotCharge = Math.min(1, m.shotCharge + dt / 0.55);
    } else if (c.chargingShot) {
      c.chargingShot = false;
      const goal = attackGoalPoint(TEAMS.ember, 0.5);
      const aimY = goal.y + (mv.y !== 0 ? mv.y * 46 : 0); // steer the shot up/down
      doShoot(m.ball, c, goal.x, aimY, 0.25 + m.shotCharge * 0.75);
      m.stats.ember.shots++;
      crowdExcite(m.crowd, 0.35);
      sfx.kickSound(m.shotCharge);
      m.shotCharge = 0;
    }
  } else {
    // Defending: X lunges for the ball.
    if (wasPressed('KeyX') && m.ball.carrier && m.ball.carrier.team === 'azure') {
      const result = doTackle(m.ball, c, m.ball.carrier);
      if (result === 'steal') {
        m.stats.ember.tackles++;
        sfx.kickSound(0.5);
      }
    }
  }
}

// Auto-switch the human's player when the ball moves away from them.
// Measure against the ball's owner, not the ball's raw position: for one
// frame after a carrier change the ball still sits where its old owner had
// it, and measuring that spot would switch control for no reason.
function autoSwitch(m, dt) {
  m.switchCooldown -= dt;
  if (m.switchCooldown > 0 || !m.controlled) return;
  const ball = m.ball;
  const bx = ball.carrier ? ball.carrier.x : ball.x;
  const by = ball.carrier ? ball.carrier.y : ball.y;
  const dNow = dist(m.controlled, { x: bx, y: by });
  const best = nearestPlayer(m.ember, bx, by);
  if (best && best !== m.controlled && dist(best, { x: bx, y: by }) < dNow - 45) {
    m.controlled = best;
    m.switchCooldown = 0.4;
  }
}

// --- Main step ----------------------------------------------------------------
export function stepMatch(m, dt) {
  // Global keys work in every state.
  if (wasPressed('KeyM')) {
    m.muted = sfx.toggleMute();
  }
  if (wasPressed('KeyP') && (m.state === 'play' || m.state === 'kickoff' || m.state === 'goal' || m.state === 'restart')) {
    m.paused = !m.paused;
    if (m.paused) setBanner(m, 'PAUSED', 'Press P to resume', 999);
    else m.banner = null;
  }
  if (m.paused) return;

  if (m.banner && m.banner.timer < 900) {
    m.banner.timer -= dt;
    if (m.banner.timer <= 0) m.banner = null;
  }
  stepCrowd(m.crowd, dt);

  switch (m.state) {
    case 'menu': {
      // Idle attract mode: the ball sits at centre, the crowd murmurs.
      if (wasPressed('Enter') || wasPressed('Space')) {
        sfx.unlockAudio();
        sfx.clickSound();
        startMatch(m);
      } else {
        const click = takeClick();
        if (click) {
          sfx.unlockAudio();
          sfx.clickSound();
          startMatch(m);
        }
      }
      // Gentle kickabout behind the menu: keepers shuffle, ball still.
      stepKeeper(m.ember[0], m.ball, TEAMS.ember, dt);
      stepKeeper(m.azure[0], m.ball, TEAMS.azure, dt);
      break;
    }
    case 'kickoff': {
      m.stateTimer -= dt;
      if (m.stateTimer <= 0) {
        m.state = 'play';
        m.banner = null;
      }
      break;
    }
    case 'play': {
      m.elapsed += dt;
      m.aiTimer -= dt;
      const decide = m.aiTimer <= 0;
      if (decide) m.aiTimer = AI.reaction;

      stepHuman(m, dt);
      autoSwitch(m, dt);

      // AI: everyone except the human's player.
      for (const p of m.azure) {
        if (p.role === 'GK') stepKeeper(p, m.ball, TEAMS.azure, dt);
        else stepOutfieldAI(p, m.ball, m.azure, m.ember, m.ball.carrier, TEAMS.azure, null, dt, decide);
      }
      for (const p of m.ember) {
        if (p === m.controlled) continue;
        if (p.role === 'GK') stepKeeper(p, m.ball, TEAMS.ember, dt);
        else stepOutfieldAI(p, m.ball, m.ember, m.azure, m.ball.carrier, TEAMS.ember, m.controlled, dt, decide);
      }

      // Loose-ball pickups.
      if (!m.ball.carrier) {
        const all = [...m.ember, ...m.azure].sort((a, b) => dist(a, m.ball) - dist(b, m.ball));
        for (const p of all) {
          if (canCollect(m.ball, p)) {
            m.ball.carrier = p;
            m.ball.lastTouch = p.team;
            if (m.pendingPass && m.pendingPass.to === p) {
              m.stats[m.pendingPass.team].passesDone++;
              m.pendingPass = null;
            }
            break;
          }
        }
      }
      if (m.pendingPass) {
        m.pendingPass.timer -= dt;
        if (m.pendingPass.timer <= 0) m.pendingPass = null;
      }

      // Possession clock.
      if (m.ball.carrier) m.possession[m.ball.carrier.team] += dt;

      stepBall(m.ball, dt);
      clampBallToStadium(m.ball);
      // How long has a fast ball been flying at a goal? The keepers react to this.
      const towardGoal = !m.ball.carrier && Math.hypot(m.ball.vx, m.ball.vy) > 300
        && ((m.ball.vx > 0 && m.ball.x > PITCH.x + PITCH.w - 520)
          || (m.ball.vx < 0 && m.ball.x < PITCH.x + 520));
      m.threatTimer = towardGoal ? m.threatTimer + dt : 0;
      trySaves(m);
      handleBallOut(m);

      if (m.elapsed >= MATCH_SECONDS && m.state === 'play') {
        m.state = 'fulltime';
        m.result = m.score.ember > m.score.azure ? 'win' : m.score.ember < m.score.azure ? 'loss' : 'draw';
        setBanner(m, 'FULL TIME', resultLine(m), 999);
        sfx.whistleSound(3);
        crowdExcite(m.crowd, 0.8);
      }
      break;
    }
    case 'goal': {
      m.stateTimer -= dt;
      // The scorers celebrate: a little jump toward the corner flag.
      stepBall(m.ball, dt);
      if (m.stateTimer <= 0) {
        startKickoff(m, m.goalScorer === 'ember' ? 'azure' : 'ember');
      }
      break;
    }
    case 'restart': {
      m.stateTimer -= dt;
      if (m.stateTimer <= 0) {
        m.state = 'play';
        m.banner = null;
      }
      break;
    }
    case 'fulltime': {
      if (wasPressed('KeyR') || wasPressed('Enter')) {
        sfx.clickSound();
        startMatch(m);
      } else {
        const click = takeClick();
        if (click) {
          sfx.clickSound();
          startMatch(m);
        }
      }
      break;
    }
  }
}

export function resultLine(m) {
  if (m.score.ember > m.score.azure) return 'EMBER WIN THE GOLDEN HOUR CUP!';
  if (m.score.ember < m.score.azure) return 'AZURE TAKE IT — REMATCH?';
  return 'ALL SQUARE AT THE SUNSET';
}

// --- Screenshot staging -------------------------------------------------------
// Deterministic setups for the maker's own screenshots. The game still runs
// live from each setup; these only place the pieces, never fake a frame.
function applyScene(m, scene) {
  if (scene === 'kickoff') {
    startMatch(m);
    m.state = 'kickoff';
    m.stateTimer = 1.1;
    m.banner = { text: 'KICK OFF!', sub: 'EMBER FC to start', timer: 1.1 };
    return;
  }
  if (scene === 'pass') {
    startMatch(m);
    m.state = 'play';
    m.banner = null; // the kickoff banner from startMatch does not belong here
    m.elapsed = 34.5; // 20:42 on the clock
    const mf = m.ember.find((p) => p.role === 'MF');
    const fw = m.ember.find((p) => p.role === 'FW');
    const df = m.azure.find((p) => p.role === 'DF');
    mf.x = 560; mf.y = 330; mf.facing = 0;
    fw.x = 830; fw.y = 300;
    df.x = 610; df.y = 360;
    m.ball.carrier = mf;
    m.ball.x = mf.x + 21; m.ball.y = mf.y;
    m.controlled = mf;
    // A pass already in the air toward the forward. Pass the passer as the
    // kicker so the kick-cooldown keeps them from trapping it straight back.
    kickBall(m.ball, 330, -40, 0, mf);
    m.pendingPass = { to: fw, team: 'ember', timer: 1.6 };
    m.stats.ember.passes = 6;
    m.stats.ember.passesDone = 5;
    return;
  }
  if (scene === 'shot') {
    startMatch(m);
    m.state = 'play';
    m.banner = null; // the kickoff banner from startMatch does not belong here
    m.elapsed = 78.2; // 46:58 on the clock
    const fw = m.ember.find((p) => p.role === 'FW');
    fw.x = 1010; fw.y = 330; fw.facing = 0;
    const gk = m.azure[0];
    gk.x = PITCH.x + PITCH.w - 26; gk.y = 360; gk.diving = 0.5; gk.diveY = -46;
    resetBall(m.ball, 1030, 328);
    // A rising shot, paced so it is still visibly in flight (not yet a goal)
    // when the maker's screenshot lands a moment later. Pass the shooter as
    // the kicker so the kick-cooldown keeps them from trapping it back.
    kickBall(m.ball, 480, 20, 180, fw);
    m.ball.lastTouch = 'ember';
    m.stats.ember.shots = 4;
    m.stats.azure.shots = 2;
    crowdExcite(m.crowd, 0.55);
    return;
  }
  if (scene === 'goal') {
    startMatch(m);
    m.state = 'goal';
    m.stateTimer = 2.1;
    m.elapsed = 96.4; // 57:50 on the clock
    m.score.ember = 1;
    m.goalScorer = 'ember';
    m.banner = { text: 'GOOOAL!', sub: 'EMBER FC find the net', timer: 2.1 };
    crowdExcite(m.crowd, 1);
    m.stats.ember.shots = 5;
    m.stats.ember.passes = 14;
    m.stats.ember.passesDone = 12;
    // Scorers run toward the corner; the keeper is beaten on the turf.
    const fw = m.ember.find((p) => p.role === 'FW');
    fw.x = 1080; fw.y = 250;
    const mf = m.ember.find((p) => p.role === 'MF');
    mf.x = 1030; mf.y = 300;
    const gk = m.azure[0];
    gk.x = PITCH.x + PITCH.w - 20; gk.y = 430; gk.diving = 0.4; gk.diveY = 60;
    resetBall(m.ball, PITCH.x + PITCH.w - 6, 360);
    return;
  }
}
