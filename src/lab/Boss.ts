import { S } from '../core/state';
import { mysteries, modeCfg, phylumById } from '../core/data';
import type { Mystery } from '../core/types';
import { KeyPanel } from './KeyPanel';
import { viewer } from '../ui/Viewer';
import { openScreen, closeScreen, fmtTime } from '../ui/hud';
import { addXP, XP } from '../systems/Progress';
import { sfx, speak } from '../core/audio';

/** สุ่มสัตว์ปริศนา (ไม่ซ้ำไฟลัม) ต่อผู้เล่น */
export function pickBoss(): string[] {
  const pool = [...mysteries]; for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const seen = new Set<string>(); const out: string[] = [];
  for (const m of pool) { if (seen.has(m.phylum)) continue; seen.add(m.phylum); out.push(m.id); if (out.length >= modeCfg().bossCount) break; }
  return out;
}

/** Boss: กู้ป้ายชื่อตู้พิพิธภัณฑ์ — กุญแจเต็มแต่ไม่มีคำใบ้ */
export class Boss {
  el: HTMLElement | null = null; isOpen = false; private onFinish!: () => void; private timeLeft!: () => number;
  open(timeLeft: () => number, onFinish: () => void) {
    this.isOpen = true; this.onFinish = onFinish; this.timeLeft = timeLeft;
    if (!S.boss.order.length) S.boss.order = pickBoss();
    this.el = openScreen('boss', `<div class="lab boss">
      <header><b>👾 กู้ระบบพิพิธภัณฑ์</b><span class="lab-timer"></span><span class="boss-prog"></span></header>
      <main><div class="vhead"></div><div class="vbox"></div><div class="panel"></div></main>
      <div class="lab-zeo"><span class="zf">⚠️</span><span class="zt">ระบบล่ม! ซีโอช่วยไม่ได้ ใช้กุญแจด้วยตัวเองนะ (ใช้เครื่องมือได้)</span></div></div>`, 'full');
    viewer.mount(this.el.querySelector('.vbox')!);
    speak('ระบบล่ม! กู้ป้ายชื่อตู้ด้วยกุญแจจำแนก');
    this.next();
  }
  tick() {
    if (!this.el) return; const t = this.timeLeft(); const e = this.el.querySelector('.lab-timer') as HTMLElement;
    e.textContent = `⏱️ ${fmtTime(t)}`; e.classList.toggle('warn', t < 30);
  }
  private next() {
    if (!this.el) return;
    const i = S.boss.items.length;
    if (i >= S.boss.order.length) return this.finish();
    const m = mysteries.find(x => x.id === S.boss.order[i]) as Mystery;
    (this.el.querySelector('.boss-prog') as HTMLElement).innerHTML = S.boss.order.map((_, k) => `<span class="bp ${k < i ? 'done' : k === i ? 'cur' : ''}">${k + 1}</span>`).join('');
    (this.el.querySelector('.vhead') as HTMLElement).innerHTML = `ตู้ที่ ${i + 1}: <b>${m.th}</b> <small>(${m.en})</small>`;
    viewer.show(m.model);
    const panel = this.el.querySelector('.panel') as HTMLElement; panel.innerHTML = '';
    const kp = new KeyPanel(panel, { ...m, mag: 1 }, {
      shuffle: true, hintButton: false,
      onWrong: (node) => { this.record(m, false, node); return 'next'; },
      onDone: () => this.record(m, true),
    });
  }
  private record(m: Mystery, correct: boolean, node?: string) {
    S.boss.items.push({ id: m.id, correct, errorNode: node });
    if (correct) addXP(XP.boss, `กู้ป้ายตู้ ${m.th}`);
    const panel = this.el!.querySelector('.panel') as HTMLElement;
    panel.innerHTML = `<div class="kp-empty">${correct ? '✅ ป้ายชื่อตู้กลับมาแล้ว!' : '📝 บันทึกคำตอบแล้ว ไปตู้ต่อไป'}</div>`;
    correct ? sfx.scanDone() : sfx.click();
    setTimeout(() => this.next(), 900);
  }
  /** หมดเวลา: ตู้ที่เหลือนับว่าผิด */
  timeout() {
    while (S.boss.items.length < S.boss.order.length) S.boss.items.push({ id: S.boss.order[S.boss.items.length], correct: false, errorNode: 'TIME' });
    this.finish();
  }
  private finish() {
    if (!this.isOpen) return;
    this.isOpen = false; S.boss.done = true;
    if (S.boss.items.length && S.boss.items.every(i => i.correct)) addXP(XP.bossAll, 'กู้ระบบครบทุกตู้!');
    viewer.unmount(); closeScreen('boss'); this.el = null; this.onFinish();
  }
}
export const boss = new Boss();
export const bossPhylum = (id: string) => phylumById[mysteries.find(m => m.id === id)!.phylum];
