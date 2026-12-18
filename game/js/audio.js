// audio.js — tiny WebAudio synth: card flips, clashes, wins. No audio files.

let ctx = null;
let muted = false;

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, { type = 'sine', dur = 0.16, gain = 0.14, at = 0, slide = 0 } = {}) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  const t0 = ac.currentTime + at;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.12, gain = 0.1, at = 0, freq = 1800 } = {}) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  const t0 = ac.currentTime + at;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  deal() { noiseBurst({ dur: 0.09, gain: 0.07, freq: 2600 }); },
  pick() { tone(660, { type: 'triangle', dur: 0.09, gain: 0.1 }); },
  flip() { noiseBurst({ dur: 0.14, gain: 0.12, freq: 1500 }); tone(420, { type: 'triangle', dur: 0.12, gain: 0.07, slide: 260 }); },
  clash() { tone(140, { type: 'square', dur: 0.2, gain: 0.1, slide: -70 }); noiseBurst({ dur: 0.18, gain: 0.13, freq: 700 }); },
  hurt() { tone(220, { type: 'sawtooth', dur: 0.24, gain: 0.09, slide: -120 }); },
  shield() { tone(880, { type: 'triangle', dur: 0.18, gain: 0.1 }); tone(1320, { type: 'triangle', dur: 0.22, gain: 0.07, at: 0.06 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, { type: 'sine', dur: 0.22, gain: 0.09, at: i * 0.09 })); },
  star() { tone(1568, { type: 'sine', dur: 0.3, gain: 0.1 }); tone(2093, { type: 'sine', dur: 0.34, gain: 0.07, at: 0.08 }); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.34, gain: 0.12, at: i * 0.13 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.4, gain: 0.11, at: i * 0.17 })); },
};
