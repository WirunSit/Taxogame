import { settings } from './settings';

/** เสียงเอฟเฟกต์สังเคราะห์ด้วย WebAudio — ไม่ต้องโหลดไฟล์เสียง */
let ctx: AudioContext | null = null;
let master: GainNode;
function ac(): AudioContext | null {
  if (!settings.sound) return null;
  if (!ctx) {
    try { ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.25, delay = 0, slideTo?: number) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur: number, vol: number, freq = 1200, q = 0.7) {
  const c = ac(); if (!c) return;
  const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
  const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(); s.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain(); g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start();
}

export const sfx = {
  click() { tone(880, 0.06, 'triangle', 0.12); },
  ting() { tone(1318, 0.18, 'sine', 0.22); tone(1976, 0.25, 'sine', 0.12, 0.06); },
  wrong() { tone(220, 0.22, 'triangle', 0.2, 0, 160); },
  scanTick(p: number) { tone(500 + p * 700, 0.05, 'sine', 0.06); },
  scanDone() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, i * 0.07)); },
  medal() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, 'sine', 0.18, i * 0.09)); },
  combo() { tone(660, 0.1, 'square', 0.08); tone(990, 0.16, 'square', 0.08, 0.08); },
  splash() { noise(0.5, 0.35, 700, 0.6); },
  bubble() { tone(300, 0.12, 'sine', 0.12, 0, 900); },
  flip() { noise(0.25, 0.25, 300, 0.8); },
  warn() { tone(740, 0.15, 'square', 0.08); tone(740, 0.15, 'square', 0.08, 0.25); },
  ink() { noise(0.4, 0.3, 200, 1); },
  page() { noise(0.12, 0.15, 2500, 1.5); },
};

let rainNode: { src: AudioBufferSourceNode; g: GainNode } | null = null;
export function setRain(on: boolean) {
  const c = ac();
  if (!c) return;
  if (on && !rainNode) {
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 900;
    const g = c.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.09, c.currentTime + 2);
    src.connect(f); f.connect(g); g.connect(master); src.start();
    rainNode = { src, g };
  } else if (!on && rainNode) {
    const r = rainNode; rainNode = null;
    r.g.gain.linearRampToValueAtTime(0, c.currentTime + 1.5);
    setTimeout(() => r.src.stop(), 1700);
  }
}

let thaiVoice: SpeechSynthesisVoice | null = null;
function pickVoice() { thaiVoice = speechSynthesis.getVoices().find(v => v.lang.startsWith('th')) || null; }
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
export function speak(text: string) {
  if (!settings.tts || !('speechSynthesis' in window) || !thaiVoice) return;
  const clean = text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/[“”"]/g, '');
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(clean); u.voice = thaiVoice; u.lang = 'th-TH'; u.rate = 1.05;
  speechSynthesis.speak(u);
}
