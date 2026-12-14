// audio.js — every sound is synthesised with WebAudio: water, the reel's
// click, the splash of a landed fish. No audio files, nothing to download.
// The context is created on the first user gesture, as browsers require.

let ctx = null;
let muted = false;
let master = null;

export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startLakeBed();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export const isMuted = () => muted;

// A slow wash of filtered noise: the lake breathing against the jetty.
function startLakeBed() {
  const seconds = 4;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.96 + white * 0.04;
    data[i] = last * 2.4;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(gain.gain);
  source.connect(filter).connect(gain).connect(master);
  source.start();
  lfo.start();
}

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, freq, vol, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  source.connect(filter).connect(gain).connect(master);
  source.start(t0);
}

export const sfx = {
  castWhoosh: () => noiseBurst(0.35, 900, 0.12),
  plop: () => { tone(420, 0.16, 'sine', 0.22, 140); noiseBurst(0.12, 700, 0.1); },
  nibble: () => tone(880, 0.07, 'triangle', 0.08),
  bite: () => { tone(1240, 0.12, 'triangle', 0.2); tone(1560, 0.16, 'triangle', 0.2, null, 0.09); },
  reelClick: () => noiseBurst(0.03, 2600, 0.05),
  splash: () => { noiseBurst(0.4, 600, 0.22); tone(300, 0.3, 'sine', 0.12, 90); },
  snap: () => { noiseBurst(0.08, 3400, 0.25); tone(180, 0.25, 'sawtooth', 0.08, 70, 0.03); },
  coin: () => { tone(1320, 0.09, 'square', 0.06); tone(1760, 0.18, 'square', 0.06, null, 0.07); },
  catchJingle: (rarity) => {
    const base = 523 + rarity * 40;
    [0, 4, 7, 12].forEach((step, i) =>
      tone(base * Math.pow(2, step / 12), 0.32, 'triangle', 0.16, null, i * 0.09));
  },
  escape: () => tone(392, 0.4, 'triangle', 0.14, 196),
  uiClick: () => tone(660, 0.05, 'triangle', 0.07),
};
