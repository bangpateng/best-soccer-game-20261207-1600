// Sunset Strikers — all sound is synthesised live with WebAudio.
// No audio files, no network: every effect below is oscillators + filtered noise.

let ctx = null;
let muted = false;
let master = null;

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// Call from the first user gesture so the browser lets audio start.
export function unlockAudio() {
  ensureCtx();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function noiseBuffer(duration) {
  const c = ensureCtx();
  if (!c) return null;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * duration), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function playNoise({ duration, filterFreq, type = 'bandpass', gain = 0.4, q = 1, when = 0 }) {
  const c = ensureCtx();
  if (!c || muted) return;
  const t = c.currentTime + when;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(duration + 0.05);
  const filter = c.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  filter.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  src.connect(filter).connect(g).connect(master);
  src.start(t);
  src.stop(t + duration + 0.05);
}

function playTone({ freq, freqEnd, duration, type = 'sine', gain = 0.3, when = 0 }) {
  const c = ensureCtx();
  if (!c || muted) return;
  const t = c.currentTime + when;
  const osc = c.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + duration);
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

// A boot hitting the ball: low thump + a little turf noise.
export function kickSound(power = 0.5) {
  playTone({ freq: 150, freqEnd: 55, duration: 0.09, type: 'sine', gain: 0.25 + power * 0.35 });
  playNoise({ duration: 0.06, filterFreq: 900, type: 'lowpass', gain: 0.12 + power * 0.15 });
}

// Referee's whistle. blasts: how many short blasts to blow.
export function whistleSound(blasts = 1) {
  for (let i = 0; i < blasts; i++) {
    const when = i * 0.28;
    playTone({ freq: 2350, freqEnd: 2150, duration: 0.22, type: 'square', gain: 0.12, when });
    playTone({ freq: 2450, freqEnd: 2250, duration: 0.22, type: 'sine', gain: 0.1, when });
  }
}

// The crowd roaring: filtered noise swelling up, then fading.
export function cheerSound(big = false) {
  const dur = big ? 2.6 : 1.4;
  playNoise({ duration: dur, filterFreq: 700, type: 'bandpass', gain: big ? 0.5 : 0.3, q: 0.7 });
  playNoise({ duration: dur * 0.8, filterFreq: 1400, type: 'bandpass', gain: big ? 0.22 : 0.12, q: 0.6, when: 0.08 });
  if (big) {
    // A few party horns in the roar.
    playTone({ freq: 392, duration: 0.5, type: 'sawtooth', gain: 0.06, when: 0.1 });
    playTone({ freq: 523, duration: 0.5, type: 'sawtooth', gain: 0.05, when: 0.25 });
  }
}

// A disappointed "oooh" when a shot flies just wide.
export function oohSound() {
  playNoise({ duration: 0.9, filterFreq: 500, type: 'bandpass', gain: 0.22, q: 2.5 });
  playTone({ freq: 320, freqEnd: 240, duration: 0.7, type: 'sine', gain: 0.08 });
}

// Short click for menu buttons.
export function clickSound() {
  playTone({ freq: 660, freqEnd: 880, duration: 0.06, type: 'triangle', gain: 0.18 });
}

// Goal horn: a warm two-note swell.
export function hornSound() {
  playTone({ freq: 196, duration: 0.9, type: 'sawtooth', gain: 0.14 });
  playTone({ freq: 262, duration: 0.9, type: 'sawtooth', gain: 0.12, when: 0.08 });
  playTone({ freq: 330, duration: 0.7, type: 'sawtooth', gain: 0.1, when: 0.18 });
}
