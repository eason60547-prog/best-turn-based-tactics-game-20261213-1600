// audio.js — every sound is synthesised with WebAudio: UI ticks, footsteps
// of the move animation, bowstrings, ember bursts, heals and phase horns.
// No audio files, and nothing plays until the player's first click.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.1, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.max(1, ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const amp = ac.createGain();
  amp.gain.value = gain;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.08); },
  moveStep() { tone(220 + Math.random() * 60, 0.05, 'sine', 0.04); },
  confirm() { tone(523, 0.09, 'triangle', 0.1); tone(784, 0.12, 'triangle', 0.1, null, 0.07); },
  cancel() { tone(330, 0.09, 'triangle', 0.07, 240); },
  sword() { noiseBurst(0.12, 0.12); tone(1400, 0.08, 'sawtooth', 0.03, 500); },
  bow() { tone(900, 0.14, 'sine', 0.07, 300); },
  ember() { noiseBurst(0.3, 0.14); tone(180, 0.3, 'sawtooth', 0.05, 60); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.07, null, i * 0.09)); },
  hurt() { tone(160, 0.16, 'square', 0.07, 90); },
  miss() { noiseBurst(0.08, 0.05); tone(1100, 0.1, 'sine', 0.04, 1600); },
  crit() { tone(1200, 0.2, 'sawtooth', 0.08, 2400); noiseBurst(0.2, 0.16, 0.02); },
  death() { tone(392, 0.4, 'triangle', 0.1, 98); },
  hornPlayer() { tone(392, 0.28, 'triangle', 0.11); tone(587, 0.36, 'triangle', 0.11, null, 0.16); },
  hornEnemy() { tone(311, 0.3, 'sawtooth', 0.06); tone(233, 0.42, 'sawtooth', 0.06, null, 0.18); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.1, null, i * 0.18)); },
};
