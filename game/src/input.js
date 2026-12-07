// Sunset Strikers — keyboard + mouse state, with edge-triggered presses.
// The game reads this module; nothing here knows about soccer.

const keysDown = new Set();
const keysPressed = new Set(); // consumed once per frame by the game loop
let mouseX = 0;
let mouseY = 0;
let mouseClicked = null; // {x, y} of the last click, consumed once per frame

const MOVE_KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
};

export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) keysPressed.add(e.code);
    keysDown.add(e.code);
  });
  window.addEventListener('keyup', (e) => keysDown.delete(e.code));
  window.addEventListener('blur', () => keysDown.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseClicked = {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
      button: e.button,
    };
  });
}

export function isDown(code) {
  return keysDown.has(code);
}

export function wasPressed(code) {
  return keysPressed.has(code);
}

export function anyPressed(codes) {
  return codes.some((c) => keysPressed.has(c));
}

// Normalised move vector from WASD / arrows. {x, y} each in [-1, 1].
export function moveVector() {
  let x = 0;
  let y = 0;
  if (MOVE_KEYS.left.some((c) => keysDown.has(c))) x -= 1;
  if (MOVE_KEYS.right.some((c) => keysDown.has(c))) x += 1;
  if (MOVE_KEYS.up.some((c) => keysDown.has(c))) y -= 1;
  if (MOVE_KEYS.down.some((c) => keysDown.has(c))) y += 1;
  if (x !== 0 && y !== 0) {
    const inv = 1 / Math.hypot(x, y);
    x *= inv;
    y *= inv;
  }
  return { x, y };
}

export function sprintHeld() {
  return keysDown.has('ShiftLeft') || keysDown.has('ShiftRight');
}

export function shootHeld() {
  return keysDown.has('Space');
}

export function mousePos() {
  return { x: mouseX, y: mouseY };
}

export function takeClick() {
  const c = mouseClicked;
  mouseClicked = null;
  return c;
}

// Call at the end of each frame: presses only live for one frame.
export function endFrameInput() {
  keysPressed.clear();
  mouseClicked = null;
}
