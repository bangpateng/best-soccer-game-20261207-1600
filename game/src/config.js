// Sunset Strikers — shared constants for the whole game.
// One file, one job: every number the other modules agree on lives here.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The pitch, in canvas pixels. Goals sit on the left and right edges.
export const PITCH = { x: 118, y: 96, w: 1044, h: 528 };
export const GOAL_HALF = 72; // half the goal-mouth height
export const GOAL_DEPTH = 30;
export const CROSSBAR_Z = 62; // a ball higher than this when it crosses the line is over the bar

// A full match lasts this many real seconds; the clock shows 90 match-minutes.
export const MATCH_SECONDS = 150;
export const MATCH_MINUTES = 90;

// Teams. Ember (the player) attacks to the right; Azure attacks to the left.
export const TEAMS = {
  ember: {
    id: 'ember',
    name: 'EMBER FC',
    short: 'EMB',
    shirt: '#ff5a2a',
    shirtDark: '#c73a12',
    shorts: '#fff3e0',
    socks: '#ff5a2a',
    skin: ['#f2c89b', '#c98d5f', '#8a5a33', '#f6d7b0'],
    attackDir: 1,
    goalX: PITCH.x, // the goal Ember defends
  },
  azure: {
    id: 'azure',
    name: 'AZURE FC',
    short: 'AZU',
    shirt: '#2a7fff',
    shirtDark: '#1559c7',
    shorts: '#eaf3ff',
    socks: '#2a7fff',
    skin: ['#f2c89b', '#c98d5f', '#8a5a33', '#f6d7b0'],
    attackDir: -1,
    goalX: PITCH.x + PITCH.w, // the goal Azure defends
  },
};

// Kickoff / formation spots, as fractions of the pitch (x along attack, y across).
// Each team lines up mirrored around the centre spot.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5, num: 1 },
  { role: 'DF', x: 0.24, y: 0.26, num: 2 },
  { role: 'DF', x: 0.24, y: 0.74, num: 3 },
  { role: 'MF', x: 0.47, y: 0.5, num: 8 },
  { role: 'FW', x: 0.66, y: 0.5, num: 9 },
];

export const PLAYER_R = 13;
export const BALL_R = 7;

export const PHYSICS = {
  playerSpeed: 172, // px/s, jogging
  sprintSpeed: 238, // px/s, holding sprint
  accel: 1500, // px/s^2
  ballGroundFriction: 0.55, // velocity decay per second on the ground
  ballAirFriction: 0.08,
  ballRollStop: 12, // below this speed the ball stops dead
  gravity: 980, // px/s^2 on the ball's height
  bounce: 0.42, // height velocity kept after a bounce
  passSpeed: 330,
  throughSpeed: 430,
  shotMinSpeed: 430,
  shotMaxSpeed: 760,
  shotRise: 300, // max upward velocity of a full-power shot
  dribbleOffset: 21, // ball sits this far ahead of its carrier
  tackleRange: 30,
  tackleCooldown: 1.1,
  stealChance: 0.62,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 22, // per second while sprinting
  jogRegen: 13, // per second while not sprinting
  walkRegen: 20, // per second while standing still
  tiredBelow: 25, // below this the player is gassed
  tiredSpeedMul: 0.78,
  tiredShotMul: 0.8,
};

export const AI = {
  pressRadius: 330, // an opponent this close to the carrier starts pressing
  shootRange: 330, // shoot when closer than this to the goal
  shootMinAngle: 0.35, // need a reasonable angle to the goal mouth
  passUnderPressure: 150, // pass when a presser is this close
  reaction: 0.12, // seconds between AI decisions
  gkLineOffset: 26, // how far off the line the keeper stands
  gkDiveSpeed: 420,
};

export const CROWD = {
  rows: 5,
  excitementDecay: 0.12, // per second
  goalExcitement: 1,
  shotExcitement: 0.55,
};

// Original hoardings around the pitch (our own slogans, no real brands).
export const HOARDINGS = [
  'SUNSET COLA',
  'EMBER ENERGY',
  'GOLDEN HOUR CUP',
  'STRIKER SOAP',
  'MAKEFUN CUP',
  'ORANGE PEEL FC',
];

export const CONTROLS = [
  ['W A S D / Arrows', 'Move'],
  ['SHIFT', 'Sprint (uses stamina)'],
  ['X', 'Pass / Tackle'],
  ['C', 'Through ball'],
  ['SPACE (hold)', 'Charge shot, release to shoot'],
  ['Q / TAB', 'Switch player'],
  ['Mouse click', 'Pass to a team-mate / shoot at a spot'],
  ['P', 'Pause'],
  ['M', 'Mute'],
  ['R', 'Restart (at full time)'],
];
