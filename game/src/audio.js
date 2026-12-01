// Wedding Garden — sound: tiny WebAudio synth, no audio files.
// The context is created lazily on the first user gesture so nothing
// autoplays, and every call is wrapped so a missing or blocked audio
// API can never break the game.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch (e) {
    ctx = null;
  }
  return ctx;
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  try {
    if (ac.state === 'suspended') ac.resume();
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch (e) { /* sound is decoration; never fail the game */ }
}

function noiseBurst(dur, vol, when = 0, lowpass = 1200) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  try {
    if (ac.state === 'suspended') ac.resume();
    const t0 = ac.currentTime + when;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(t0);
  } catch (e) { /* sound is decoration */ }
}

export const sfx = {
  plant() { tone(220, 0.09, 'triangle', 0.16, 0, 160); noiseBurst(0.06, 0.08, 0, 900); },
  water() { noiseBurst(0.28, 0.14, 0, 1600); tone(520, 0.18, 'sine', 0.05, 0.05, 700); },
  harvest() { tone(523, 0.1, 'triangle', 0.16); tone(659, 0.1, 'triangle', 0.16, 0.07); tone(784, 0.16, 'triangle', 0.18, 0.14); },
  coin() { tone(988, 0.08, 'sine', 0.12); tone(1319, 0.14, 'sine', 0.12, 0.06); },
  error() { tone(140, 0.16, 'square', 0.08, 0, 110); },
  shoo() { noiseBurst(0.18, 0.16, 0, 2400); tone(880, 0.12, 'sine', 0.08, 0.02, 1400); },
  weed() { noiseBurst(0.1, 0.1, 0, 700); tone(180, 0.08, 'triangle', 0.1, 0, 120); },
  dayEnd() { tone(392, 0.14, 'triangle', 0.12); tone(330, 0.2, 'triangle', 0.12, 0.12); },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, i * 0.12));
    tone(1319, 0.4, 'triangle', 0.16, 0.5);
  },
  lose() { tone(330, 0.25, 'triangle', 0.12, 0, 262); tone(262, 0.4, 'triangle', 0.12, 0.2, 196); },
  click() { tone(660, 0.05, 'square', 0.06); },
};
