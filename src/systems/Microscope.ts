import { animals } from '../core/data';
import type { Animal } from '../core/types';
import { S } from '../core/state';
import { openScreen, closeScreen } from '../ui/hud';
import { sfx, speak } from '../core/audio';
import { STATIONS } from '../world/World';

interface Org { kind: string; animal?: Animal; x: number; y: number; a: number; v: number; s: number; t: number; caught?: boolean; decoyMsg?: string }
const DECOYS: Record<string, { kind: string; msg: string; n: number }[]> = {
  soil: [{ kind: 'dirt', msg: 'อันนี้เป็นเศษดิน ไม่ใช่สิ่งมีชีวิตนะ', n: 7 }, { kind: 'roothair', msg: 'อันนี้เป็นเศษรากพืช ไม่ใช่สัตว์', n: 3 }],
  roots: [{ kind: 'plantcell', msg: 'อันนี้เป็นเซลล์พืชจากราก ไม่ใช่สัตว์', n: 5 }, { kind: 'dirt', msg: 'อันนี้เป็นเศษดิน ไม่ใช่สิ่งมีชีวิตนะ', n: 4 }],
  pond: [{ kind: 'algae', msg: 'อันนี้ไม่ใช่สัตว์นะ เป็นสาหร่าย', n: 4 }, { kind: 'diatom', msg: 'อันนี้เป็นไดอะตอม (สาหร่ายเซลล์เดียว) ไม่ใช่สัตว์', n: 3 }, { kind: 'paramecium', msg: 'พารามีเซียมเป็นโพรทิสต์เซลล์เดียว ไม่ใช่สัตว์', n: 2 }],
};

/** มินิเกมกล้องจุลทรรศน์: ปรับโฟกัส แล้วคลิกสัตว์จุลภาค */
export function openMicroscope(station: string, onCapture: (a: Animal) => void, onClose: () => void) {
  const targets = animals.filter(a => a.station === station);
  const orgs: Org[] = [];
  const R = (a: number, b: number) => a + Math.random() * (b - a);
  const W = 560;
  targets.forEach(a => { for (let i = 0; i < 2; i++) orgs.push({ kind: a.model.type, animal: a, x: R(140, 420), y: R(140, 420), a: R(0, 6.28), v: a.model.type === 'hydra' ? 0 : R(12, 26), s: 1, t: R(0, 9) }); });
  for (const d of DECOYS[station] ?? []) for (let i = 0; i < d.n; i++) orgs.push({ kind: d.kind, x: R(80, 480), y: R(80, 480), a: R(0, 6.28), v: d.kind === 'paramecium' ? 30 : d.kind === 'dirt' || d.kind === 'plantcell' ? 0 : 6, s: R(0.7, 1.2), t: R(0, 9), decoyMsg: d.msg });
  const target = R(25, 80);
  const scr = openScreen('micro', `<div class="card micro">
    <h3>🔬 ${STATIONS[station].name}</h3>
    <div class="mc-wrap"><canvas width="${W}" height="${W}"></canvas><div class="mc-ring"></div></div>
    <div class="mc-ctl"><span>โฟกัส</span><input type="range" min="0" max="100" value="${target > 50 ? 5 : 95}" class="focus"><span class="mc-state">ภาพเบลอ — ลากแถบโฟกัส</span></div>
    <div class="mc-msg">💬 ซีโอ: ลากแถบโฟกัสจนภาพชัด แล้วคลิกสิ่งมีชีวิตที่เป็น "สัตว์"</div>
    <button class="btn close">ปิดกล้อง ✕</button></div>`, 'dim');
  const cv = scr.querySelector('canvas') as HTMLCanvasElement; const ctx = cv.getContext('2d')!;
  const slider = scr.querySelector('.focus') as HTMLInputElement; const st = scr.querySelector('.mc-state') as HTMLElement; const msg = scr.querySelector('.mc-msg') as HTMLElement;
  let blur = 10; let running = true; let last = performance.now();
  const say = (t: string) => { msg.textContent = '💬 ซีโอ: ' + t; speak(t); };
  const upd = () => { blur = Math.abs(+slider.value - target) / 5; cv.style.filter = `blur(${blur.toFixed(1)}px)`; st.textContent = blur < 1.6 ? '✅ ภาพชัดแล้ว!' : 'ภาพเบลอ — ลากแถบโฟกัส'; st.classList.toggle('ok', blur < 1.6); };
  slider.oninput = upd; upd();
  const close = () => { running = false; closeScreen('micro'); onClose(); };
  (scr.querySelector('.close') as HTMLButtonElement).onclick = close;
  cv.onclick = e => {
    const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * W / r.height;
    if (blur >= 1.6) { say('ภาพยังเบลออยู่ ปรับโฟกัสให้ชัดก่อนนะ'); sfx.wrong(); return; }
    let best: Org | null = null, bd = 50;
    for (const o of orgs) { if (o.caught) continue; const d = Math.hypot(o.x - x, o.y - y); if (d < bd) { bd = d; best = o; } }
    if (!best) return;
    if (best.decoyMsg) { say(best.decoyMsg); sfx.wrong(); return; }
    const a = best.animal!;
    if (S.scanned[a.id]) { say(`เก็บ${a.th}ไปแล้ว ลองหาตัวอื่นดูสิ`); return; }
    orgs.filter(o => o.animal === a).forEach(o => (o.caught = true));
    onCapture(a); sfx.scanDone(); say(`ได้ตัวอย่าง ${a.fakeName ?? a.th}! (ขยาย ${a.mag} เท่า)`);
    if (targets.every(t => S.scanned[t.id])) setTimeout(() => { if (running) say('เก็บครบทุกตัวที่จุดนี้แล้ว ปิดกล้องได้เลย'); }, 1500);
  };
  const draw = (now: number) => {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    ctx.fillStyle = '#e8f2e0'; ctx.fillRect(0, 0, W, W);
    const g = ctx.createRadialGradient(W / 2, W / 2, W * 0.2, W / 2, W / 2, W * 0.5); g.addColorStop(0, 'rgba(255,255,240,0)'); g.addColorStop(1, 'rgba(120,140,110,0.35)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, W);
    for (const o of orgs) {
      o.t += dt; o.a += Math.sin(o.t * 0.7) * dt * 0.6;
      o.x += Math.cos(o.a) * o.v * dt; o.y += Math.sin(o.a) * o.v * dt;
      const d = Math.hypot(o.x - W / 2, o.y - W / 2); if (d > W * 0.4) { o.a = Math.atan2(W / 2 - o.y, W / 2 - o.x) + (Math.random() - 0.5); }
      ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.a); ctx.scale(o.s, o.s); ctx.globalAlpha = o.caught ? 0.35 : 1;
      drawOrg(ctx, o.kind, o.t); ctx.restore();
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  say(targets.length ? 'ลากแถบโฟกัสจนภาพชัด แล้วคลิกสิ่งมีชีวิตที่เป็นสัตว์' : 'จุดนี้ไม่มีสัตว์ให้เก็บแล้ว');
  return close;
}

function drawOrg(c: CanvasRenderingContext2D, kind: string, t: number) {
  c.lineCap = 'round';
  switch (kind) {
    case 'nematode': {
      c.beginPath(); for (let i = 0; i <= 30; i++) { const u = i / 30; const x = (u - 0.5) * 120, y = Math.sin(u * 7 - t * 5) * 12; i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.strokeStyle = 'rgba(150,140,110,0.9)'; c.lineWidth = 9; c.stroke(); c.strokeStyle = 'rgba(245,240,220,0.95)'; c.lineWidth = 5; c.stroke();
      c.beginPath(); for (let i = 3; i <= 27; i++) { const u = i / 30; const x = (u - 0.5) * 120, y = Math.sin(u * 7 - t * 5) * 12; i > 3 ? c.lineTo(x, y) : c.moveTo(x, y); } c.strokeStyle = 'rgba(180,150,90,0.7)'; c.lineWidth = 1.5; c.stroke();
      break;
    }
    case 'hydra': {
      c.strokeStyle = '#6a9a4a'; c.lineWidth = 10; c.beginPath(); c.moveTo(-40, 0); c.quadraticCurveTo(0, Math.sin(t) * 4, 30, 0); c.stroke();
      c.lineWidth = 3; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(30, 0); const a = (i / 5 - 0.5) * 2.2; c.quadraticCurveTo(50 + Math.cos(a) * 20, Math.sin(a) * 25 + Math.sin(t * 2 + i) * 6, 50 + Math.cos(a) * 40, Math.sin(a) * 45); c.stroke(); }
      c.fillStyle = '#7aaa5a'; c.beginPath(); c.ellipse(-10, 8, 9, 5, 0.5, 0, 7); c.fill(); break;
    }
    case 'rotifer': {
      c.fillStyle = 'rgba(200,230,240,0.85)'; c.strokeStyle = '#6a8a9a'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-40, 0); c.quadraticCurveTo(-10, -22, 18, -14); c.lineTo(18, 14); c.quadraticCurveTo(-10, 22, -40, 0); c.fill(); c.stroke();
      c.fillStyle = '#c9a84a'; c.beginPath(); c.arc(-5, 0, 7, 0, 7); c.fill();
      for (const s of [-1, 1]) { c.save(); c.translate(24, s * 10); c.rotate(t * 8 * s); c.strokeStyle = '#2a6a9a'; for (let i = 0; i < 10; i++) { c.rotate(Math.PI / 5); c.beginPath(); c.moveTo(6, 0); c.lineTo(12, 0); c.stroke(); } c.beginPath(); c.arc(0, 0, 6, 0, 7); c.stroke(); c.restore(); }
      break;
    }
    case 'algae': { c.fillStyle = '#4a9a3a'; c.strokeStyle = '#2a6a2a'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(i * 14 - 35, Math.sin(i) * 3, 7, 0, 7); c.fill(); c.stroke(); } break; }
    case 'diatom': { c.fillStyle = '#d8b84a'; c.strokeStyle = '#8a6a1a'; c.beginPath(); c.ellipse(0, 0, 30, 9, 0, 0, 7); c.fill(); c.stroke(); for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(i * 6, -7); c.lineTo(i * 6, 7); c.stroke(); } break; }
    case 'paramecium': { c.fillStyle = 'rgba(220,210,240,0.9)'; c.strokeStyle = '#7a6aa0'; c.beginPath(); c.ellipse(0, 0, 28, 12, 0, 0, 7); c.fill(); c.stroke(); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28; c.beginPath(); c.moveTo(Math.cos(a) * 28, Math.sin(a) * 12); c.lineTo(Math.cos(a) * 33 + Math.sin(t * 9 + i) * 2, Math.sin(a) * 16); c.stroke(); } break; }
    case 'dirt': { c.fillStyle = '#7a5a3a'; c.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, r = 10 + ((i * 7) % 5) * 3; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); break; }
    case 'roothair': { c.strokeStyle = '#c9b48a'; c.lineWidth = 6; c.beginPath(); c.moveTo(-40, 0); c.quadraticCurveTo(0, 12, 40, -4); c.stroke(); break; }
    case 'plantcell': { c.fillStyle = '#b8d890'; c.strokeStyle = '#5a7a3a'; c.lineWidth = 3; c.fillRect(-18, -12, 36, 24); c.strokeRect(-18, -12, 36, 24); c.fillStyle = '#6a8a4a'; c.beginPath(); c.arc(4, 2, 5, 0, 7); c.fill(); break; }
  }
}
