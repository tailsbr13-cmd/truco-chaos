// Áudio 100% sintetizado (WebAudio): trilha em loop e efeitos. Sem arquivos externos.
import { S } from './storage.js';
let ctx = null, master, musicBus, sfxBus, noiseBuf, musicTimer = null, musicMode = null, step = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  master = ctx.createDynamicsCompressor(); master.connect(ctx.destination);
  musicBus = ctx.createGain(); sfxBus = ctx.createGain(); musicBus.connect(master); sfxBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setVolumes();
}
export function setVolumes() { if (!ctx) return; musicBus.gain.value = S.settings.music * 0.5; sfxBus.gain.value = S.settings.sfx; }
export function mute(on) { if (master) master.disconnect(), on || master.connect(ctx.destination); }

function osc(type, f, t, dur, gain, bus = sfxBus, f2 = null) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
function noise(t, dur, gain, type = 'lowpass', f = 1000, f2 = null, bus = sfxBus) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t);
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(bus); s.start(t); s.stop(t + dur + 0.05);
}

export function sfx(name) {
  if (!ctx) return; const t = ctx.currentTime;
  switch (name) {
    case 'click': osc('square', 880, t, 0.06, 0.12); break;
    case 'select': osc('square', 660, t, 0.05, 0.1); osc('square', 990, t + 0.05, 0.08, 0.1); break;
    case 'card': noise(t, 0.12, 0.5, 'bandpass', 2500); break;
    case 'whoosh': noise(t, 0.3, 0.6, 'bandpass', 400, 4000); break;
    case 'slam': osc('sine', 110, t, 0.5, 0.9, sfxBus, 40); noise(t, 0.25, 0.8, 'lowpass', 1200); noise(t, 0.05, 0.4, 'highpass', 3000); break;
    case 'bigslam': osc('sine', 90, t, 1.2, 1.0, sfxBus, 30); noise(t, 0.9, 1.0, 'lowpass', 900, 200); noise(t, 0.08, 0.6, 'highpass', 2500); break;
    case 'truco': [0, 4, 7, 12].forEach((n, i) => osc('sawtooth', 220 * 2 ** (n / 12), t, 0.6, 0.12)); osc('sine', 70, t, 0.6, 0.8, sfxBus, 40); noise(t, 0.3, 0.5, 'lowpass', 2000); break;
    case 'shing': [2637, 3520, 4186].forEach(f => osc('sine', f, t, 0.9, 0.08)); noise(t, 0.08, 0.2, 'highpass', 6000); break;
    case 'shield': osc('sine', 520, t, 0.8, 0.2, sfxBus, 1040); osc('triangle', 780, t + 0.05, 0.7, 0.12, sfxBus, 1560); break;
    case 'coins': for (let i = 0; i < 8; i++) osc('square', 1800 + Math.random() * 1600, t + i * 0.05, 0.12, 0.05); break;
    case 'slash': noise(t, 0.18, 0.7, 'bandpass', 6000, 800); osc('sawtooth', 1200, t, 0.15, 0.08, sfxBus, 300); break;
    case 'chaos': osc('sawtooth', 80, t, 0.7, 0.3, sfxBus, 300); noise(t, 0.6, 0.6, 'bandpass', 300, 3000); break;
    case 'zap': for (let i = 0; i < 6; i++) noise(t + i * 0.04, 0.04, 0.5, 'highpass', 3000); osc('square', 60, t, 0.4, 0.3, sfxBus, 30); break;
    case 'win': [0, 4, 7, 12, 16].forEach((n, i) => osc('square', 523 * 2 ** (n / 12), t + i * 0.09, 0.35, 0.1)); break;
    case 'lose': [7, 4, 0, -5].forEach((n, i) => osc('triangle', 392 * 2 ** (n / 12), t + i * 0.16, 0.4, 0.15)); break;
    case 'point': osc('square', 1320, t, 0.08, 0.1); osc('square', 1760, t + 0.08, 0.12, 0.1); break;
    case 'whistle': osc('sine', 2200, t, 1.0, 0.2, sfxBus, 380); break;
    case 'bonk': osc('sine', 520, t, 0.25, 0.6, sfxBus, 240); noise(t, 0.15, 0.4, 'lowpass', 700); break;
    case 'explosion': osc('sine', 80, t, 3.0, 1.0, sfxBus, 25); noise(t, 3.0, 1.2, 'lowpass', 1600, 120); noise(t, 0.12, 0.8, 'highpass', 2000); for (let i = 0; i < 30; i++) noise(t + Math.random() * 2.2, 0.03, 0.3, 'highpass', 2500); break;
    case 'heart': osc('sine', 70, t, 0.2, 0.7, sfxBus, 40); osc('sine', 65, t + 0.22, 0.2, 0.5, sfxBus, 40); break;
    case 'riser': noise(t, 1.6, 0.4, 'bandpass', 300, 5000); osc('sawtooth', 200, t, 1.6, 0.06, sfxBus, 1400); break;
  }
}
export function vibrate(ms) { if (S.settings.vibrate && navigator.vibrate) try { navigator.vibrate(ms); } catch { } }

// ---------- trilha: sequenciador simples ----------
const SCALE = { title: [50, 53, 57, 60, 62], match: [50, 53, 55, 57, 60], tense: [50, 51, 55, 56, 58] };
const PROG = { title: [50, 46, 43, 45], match: [50, 46, 48, 45], tense: [50, 51, 50, 49] };
const nf = m => 440 * 2 ** ((m - 69) / 12);
export function music(mode) {
  if (!ctx) { musicMode = mode; return; }
  if (musicMode === mode && musicTimer) return;
  stopMusic(); musicMode = mode; if (!mode) return;
  const bpm = mode === 'title' ? 128 : mode === 'tense' ? 150 : 140; const st = 60 / bpm / 4; let next = ctx.currentTime + 0.1; step = 0;
  musicTimer = setInterval(() => {
    while (next < ctx.currentTime + 0.25) {
      const bar = Math.floor(step / 16) % 4, s16 = step % 16, root = PROG[mode][bar];
      if (s16 % 4 === 0) { osc('sine', 60, next, 0.25, 0.5, musicBus, 35); noise(next, 0.05, 0.25, 'lowpass', 400, null, musicBus); }
      if (s16 % 8 === 4) noise(next, 0.12, 0.35, 'bandpass', 1800, null, musicBus);
      if (s16 % 2 === 1) noise(next, 0.03, 0.08, 'highpass', 7000, null, musicBus);
      if (s16 % 2 === 0) osc('sawtooth', nf(root - 12), next, st * 1.8, 0.10, musicBus);
      const sc = SCALE[mode]; if ([0, 3, 6, 10, 12, 14].includes(s16)) osc('square', nf(sc[(s16 + bar * 2) % sc.length] + 12), next, st * 1.5, 0.035, musicBus);
      if (s16 === 0) [0, 3, 7].forEach(n => osc('triangle', nf(root + n), next, st * 15, 0.035, musicBus));
      next += st; step++;
    }
  }, 60);
}
export function stopMusic() { if (musicTimer) clearInterval(musicTimer); musicTimer = null; }
export function resumeMusic() { const m = musicMode; musicMode = null; music(m); }
