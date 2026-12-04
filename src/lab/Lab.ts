import { S } from '../core/state';
import { phylumById, animals, isTrick } from '../core/data';
import type { Animal, ToolId } from '../core/types';
import { KeyPanel, type Specimen, glossify, bindGlossary } from './KeyPanel';
import { viewer } from '../ui/Viewer';
import { openScreen, closeScreen, fmtTime, h, esc } from '../ui/hud';
import { recordClassify, classifiedCount, unclassified, backupNeeds, displayName, addXP, XP, useTool, comboMult } from '../systems/Progress';
import { sfx, speak } from '../core/audio';
import { bus } from '../core/events';

export const toSpecimen = (a: Animal): Specimen => ({ id: a.id, th: a.th, phylum: a.phylum, path: a.path, cross: a.cross, look: a.look, model: a.model, fakeName: a.fakeName, mag: a.mag });
const shuffle = <T,>(arr: T[]) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const RARITY = (a: Animal) => isTrick(a) ? '<span class="rar trick">🃏 ตัวหลอก</span>' : a.tags.includes('rare') || a.tags.includes('bonus') ? '<span class="rar rare">⭐ หายาก</span>' : '<span class="rar">ธรรมดา</span>';

export interface LabOpts { title: string; exitLabel: string; final: boolean; timeLeft: () => number | null; onExit: () => void }

/** เต็นท์แล็บ: จำแนกด้วยกุญแจเต็ม / ทางลัดนักอนุกรมวิธาน */
export class Lab {
  el: HTMLElement | null = null; private o!: LabOpts; private cur: Animal | null = null; private backup = false;
  isOpen = false;

  open(o: LabOpts) {
    this.o = o; this.isOpen = true;
    this.el = openScreen('lab', `
      <div class="lab">
        <header><b>🧪 ${o.title}</b><span class="lab-timer"></span><span class="lab-xp"></span><button class="btn exit">${o.exitLabel}</button></header>
        <aside class="tray"></aside>
        <main><div class="vhead"></div><div class="vbox"></div><div class="panel"></div></main>
        <div class="lab-zeo"><span class="zf">🤖</span><span class="zt">เลือกตัวอย่างจากถาดทางซ้ายได้เลย!</span></div>
      </div>`, 'full');
    (this.el.querySelector('.exit') as HTMLButtonElement).onclick = () => { sfx.click(); this.close(); o.onExit(); };
    viewer.mount(this.el.querySelector('.vbox')!);
    this.renderTray(); this.idle(); this.tick();
  }
  close() { if (!this.isOpen) return; this.isOpen = false; viewer.unmount(); closeScreen('lab'); this.el = null; this.cur = null; }
  tick() {
    if (!this.el) return;
    const t = this.o.timeLeft(); const e = this.el.querySelector('.lab-timer') as HTMLElement;
    e.textContent = t === null ? '' : `⏱️ ${fmtTime(t)}`; e.classList.toggle('warn', t !== null && t < 30);
    (this.el.querySelector('.lab-xp') as HTMLElement).textContent = `🏅 ${S.xp.toLocaleString()} XP ${comboMult() > 1 ? ` 🔥x${comboMult()}` : ''}`;
  }
  say(t: string) { if (!this.el) return; (this.el.querySelector('.zt') as HTMLElement).innerHTML = glossify(esc(t)); bindGlossary(this.el.querySelector('.lab-zeo')!); speak(t); }

  private renderTray() {
    if (!this.el) return;
    const tray = this.el.querySelector('.tray')!; const list = unclassified();
    const backs = this.o.final ? backupNeeds() : [];
    tray.innerHTML = `<h4>ถาดตัวอย่าง (${list.length})</h4>`;
    if (!list.length && !backs.length) tray.appendChild(h('div', 'empty', 'ไม่มีตัวอย่างรอจำแนก<br>ออกไปสแกนเพิ่มกันเถอะ!'));
    const item = (a: Animal, backup: boolean) => {
      const b = h('button', 'tray-item' + (this.cur?.id === a.id ? ' sel' : ''), `<span class="ti-name">${backup ? '🏛️ ' + a.th : displayName(a)}</span><span class="ti-sub">${backup ? 'สำรอง (คะแนนครึ่ง)' : classifiedCount(a.phylum) ? '⚡ ทางลัดได้' : 'กุญแจเต็ม'}</span>`);
      b.onclick = () => { sfx.page(); this.select(a, backup); }; tray.appendChild(b);
    };
    list.forEach(a => item(a, false));
    if (backs.length) { tray.appendChild(h('h4', '', 'ตัวอย่างสำรองจากพิพิธภัณฑ์')); backs.forEach(a => item(a, true)); }
    const done = Object.keys(S.classified).length; tray.appendChild(h('div', 'tray-foot', `จำแนกแล้ว ${done} ตัว • ตู้ไฟลัม ${S.medals.length} เหรียญ`));
  }
  private idle() {
    if (!this.el) return;
    (this.el.querySelector('.vhead') as HTMLElement).innerHTML = '';
    viewer.el.style.opacity = '0';
    (this.el.querySelector('.panel') as HTMLElement).innerHTML = `<div class="kp-empty">👈 เลือกตัวอย่าง 1 ตัวเพื่อเริ่มจำแนก<br><small>ใช้เครื่องมือได้ไม่จำกัด ไม่เสียคะแนน</small></div>`;
  }

  private select(a: Animal, backup: boolean) {
    if (!this.el) return;
    this.cur = a; this.backup = backup; viewer.el.style.opacity = '1';
    viewer.show(a.model); this.renderTray();
    (this.el.querySelector('.vhead') as HTMLElement).innerHTML = `ตัวอย่าง: <b>${backup ? '🏛️ ' + a.th : displayName(a)}</b> ${RARITY(a)}`;
    if (!backup && classifiedCount(a.phylum) > 0) this.fastTrack(a); else this.fullKey(a, false);
  }

  /** ตัวที่ 2+ ของไฟลัมเดิม: เลือกตู้ 1 ใน 3 + บอกเหตุผล */
  private fastTrack(a: Animal) {
    const panel = this.el!.querySelector('.panel') as HTMLElement; const p = phylumById[a.phylum];
    const opts = shuffle([a.phylum, ...p.confusers]);
    panel.innerHTML = `<div class="ft"><div class="kp-q"><div class="kp-num">⚡ ทางลัดนักอนุกรมวิธาน</div><div class="kp-text">เธอคิดว่าตัวนี้อยู่ไฟลัมไหน?</div></div>
      <div class="ft-opts">${opts.map(id => { const q = phylumById[id]; return `<button class="opt cab" data-p="${id}" style="--c:${q.color}"><div class="ci">${q.icon}</div><div class="olab"><b>${q.th}</b><br><small>${q.id}</small></div></button>`; }).join('')}</div>
      <div class="ft-note">ตอบถูก + บอกเหตุผลถูก = 450 XP • ไม่แน่ใจ? <button class="link full">ใช้กุญแจเต็มแทน</button></div></div>`;
    this.say('ตัวนี้เคยเจอไฟลัมเดียวกันแล้ว ลองเดาเลยไหม?');
    (panel.querySelector('.full') as HTMLButtonElement).onclick = () => this.fullKey(a, false);
    panel.querySelectorAll<HTMLButtonElement>('.cab').forEach(b => b.onclick = () => {
      if (b.dataset.p === a.phylum) { sfx.ting(); this.reason(a); }
      else { sfx.wrong(); b.classList.add('wrong'); this.say('ยังไม่ใช่นะ ลองใช้กุญแจเต็มทีละข้อดู'); setTimeout(() => this.fullKey(a, true), 1100); }
    });
  }
  private reason(a: Animal) {
    const panel = this.el!.querySelector('.panel') as HTMLElement; const p = phylumById[a.phylum];
    const right = p.traits[Math.floor(Math.random() * p.traits.length)];
    const wrongs = p.confusers.map(id => { const t = phylumById[id].traits.filter(x => !p.traits.includes(x)); return t[Math.floor(Math.random() * t.length)]; });
    const opts = shuffle([right, ...wrongs]);
    panel.innerHTML = `<div class="ft"><div class="kp-q"><div class="kp-num">ถูกต้อง! ${p.icon} ${p.th}</div><div class="kp-text">เพราะอะไร? เลือกลักษณะที่บอกว่าเป็น${p.th}</div></div>
      <div class="ft-reasons">${opts.map((t, i) => `<button class="opt reason" data-i="${i}"><div class="olab">${glossify(t)}</div></button>`).join('')}</div></div>`;
    bindGlossary(panel);
    panel.querySelectorAll<HTMLButtonElement>('.reason').forEach(b => b.onclick = e => {
      if ((e.target as HTMLElement).classList.contains('term')) return;
      const ok = opts[+b.dataset.i!] === right; ok ? sfx.ting() : sfx.wrong();
      b.classList.add(ok ? 'right' : 'wrong');
      if (!ok) panel.querySelectorAll<HTMLElement>('.reason').forEach(x => { if (opts[+x.dataset.i!] === right) x.classList.add('reveal'); });
      this.say(ok ? 'เยี่ยม! ใช้หลักฐานได้ถูกต้อง' : `เหตุผลที่ถูกคือ "${right}"`);
      setTimeout(() => this.card(a, { method: 'fast', wrongs: ok ? 0 : 1, first: ok, reasonOk: ok }), ok ? 700 : 1800);
    });
  }

  private fullKey(a: Animal, ftWrong: boolean) {
    const panel = this.el!.querySelector('.panel') as HTMLElement; panel.innerHTML = '';
    const per: Record<string, number> = {}; let total = 0, revealed = false;
    const sp = toSpecimen(a);
    const kp = new KeyPanel(panel, sp, {
      shuffle: false, hintButton: true,
      onWrong: (node) => {
        total++; const n = per[node] = (per[node] ?? 0) + 1;
        return this.hintLevel(kp, a, n, () => { revealed = true; });
      },
      onHint: () => {
        const node = kp.nodeId; S.hintsUsed++; addXP(XP.hint, 'ขอคำใบ้จากซีโอ');
        const n = per[node] = (per[node] ?? 0) + 1;
        const act = this.hintLevel(kp, a, n, () => { revealed = true; }); if (act === 'reveal') kp.reveal();
      },
      onTool: (t: ToolId) => useTool(t, a),
      onDone: () => this.card(a, { method: this.backup ? 'backup' : 'full', wrongs: total, first: total === 0 && !ftWrong, revealed }),
    });
    this.say(this.backup ? 'ตัวอย่างสำรองจากพิพิธภัณฑ์ ได้คะแนนครึ่งเดียวนะ' : 'ตอบทีละข้อ ใช้เครื่องมือหาหลักฐานก่อนตอบได้เลย');
  }
  /** Adaptive Hint: 1 = ใบ้เครื่องมือ, 2 = ไฮไลต์จุดบนตัวสัตว์, 3 = เฉลย */
  private hintLevel(kp: KeyPanel, a: Animal, n: number, onReveal: () => void): 'retry' | 'reveal' {
    const node = kp.node;
    if (n === 1) { this.say(node.hint); kp.highlightTool(); return 'retry'; }
    if (n === 2) { kp.tool(node.tool === 'crosssection' ? 'crosssection' : node.tool === 'larva' ? 'larva' : 'magnifier'); this.say(`สังเกตตรงนี้: ${a.look}`); return 'retry'; }
    const c = kp.expected(); const opt = c ? node[c] : null; onReveal();
    this.say(`คำตอบคือ "${opt?.label}" — ${a.look}`); return 'reveal';
  }

  /** การ์ดไฟลัม → วางในตู้ */
  private card(a: Animal, rec: { method: 'full' | 'fast' | 'backup'; wrongs: number; first: boolean; reasonOk?: boolean; revealed?: boolean }) {
    const panel = this.el!.querySelector('.panel') as HTMLElement; const p = phylumById[a.phylum];
    const trick = a.fakeName ? `<div class="reveal-trick">🃏 "${a.fakeName}" → ตัวจริงคือ <b>${a.th}</b> (${p.th})!</div>` : '';
    panel.innerHTML = `<div class="pcard" style="--c:${p.color}">
      <div class="pc-head">${p.icon} ${p.id.toUpperCase()} <small>(${p.th})</small></div>
      ${trick}
      <ul>${p.traits.map(t => `<li>✔ ${glossify(t)}</li>`).join('')}</ul>
      <div class="pc-fact">💡 รู้ไหม? ${p.fact}</div>
      <div class="pc-fact a">📓 ${a.th}: ${a.fact}</div>
      <button class="btn big place">วางในตู้ ${p.icon} ➜</button></div>`;
    bindGlossary(panel); sfx.medal();
    this.say(a.fakeName ? `ชื่อหลอกนะ! ${a.th} อยู่ไฟลัม ${p.th}` : `${a.th} อยู่ไฟลัม ${p.th}`);
    (this.el!.querySelector('.vhead') as HTMLElement).innerHTML = `ตัวอย่าง: <b>${a.th}</b> ${RARITY(a)}`;
    (panel.querySelector('.place') as HTMLButtonElement).onclick = () => {
      recordClassify(a, rec); sfx.scanDone(); this.cur = null; this.renderTray(); this.idle(); this.tick();
      const next = unclassified()[0];
      this.say(next ? 'เก่งมาก! เลือกตัวต่อไปได้เลย' : 'จำแนกครบทุกตัวในถาดแล้ว!');
    };
  }
}
export const lab = new Lab();
