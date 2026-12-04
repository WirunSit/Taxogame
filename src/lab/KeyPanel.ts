import { KeyEngine } from './KeyEngine';
import { key, config, symmetryOf, larvaOf } from '../core/data';
import type { Choice, CrossType, ModelSpec, ToolId } from '../core/types';
import { keyArt, crossSVG, larvaSVG } from './svgArt';
import { viewer } from '../ui/Viewer';
import { modal, h } from '../ui/hud';
import { sfx } from '../core/audio';

export interface Specimen { id: string; th: string; phylum: string; path: string[]; cross: CrossType; look: string; model: ModelSpec; fakeName?: string | null; mag?: number }

/** คำอธิบายศัพท์ (แตะเพื่อดู) */
export const GLOSSARY: Record<string, string> = {
  'เนื้อเยื่อที่แท้จริง': 'กลุ่มเซลล์ชนิดเดียวกันที่ทำงานร่วมกัน เช่น ชั้นผิว ชั้นกล้ามเนื้อ',
  'เนื้อเยื่อแท้': 'กลุ่มเซลล์ชนิดเดียวกันที่ทำงานร่วมกัน เช่น ชั้นผิว ชั้นกล้ามเนื้อ',
  'สมมาตรรัศมี': 'ผ่าผ่านจุดกลางได้หลายแนว แต่ละแนวได้ 2 ซีกเหมือนกัน (เหมือนพิซซ่า)',
  'สมมาตรครึ่งซีก': 'ผ่าได้แนวเดียว ได้ซีกซ้าย-ขวาเหมือนกัน (เหมือนคน)',
  'ช่องลำตัวเทียม': 'ช่องว่างในตัว อยู่ระหว่างชั้นกลาง (แดง) กับลำไส้ (เหลือง)',
  'ช่องลำตัวแท้': 'ช่องว่างในตัว ที่ชั้นกลาง (แดง) ล้อมไว้ทั้งหมด',
  'ช่องลำตัว': 'ช่องว่างในตัวที่อวัยวะภายในอยู่',
  'โนโทคอร์ด': 'แท่งค้ำยันตามแนวหลัง ยืดหยุ่นได้ พบในคอร์ดาตา (อย่างน้อยตอนเป็นตัวอ่อน)',
  'เซลล์เข็มพิษ': 'เซลล์พิเศษที่หนวด ยิงเข็มพิษออกไปจับเหยื่อ',
  'ขาท่อ': 'ท่อเล็กๆ ที่ยืดหดด้วยแรงดันน้ำ ใช้เดินและยึดเกาะ',
  'แมนเทิล': 'แผ่นเนื้อเยื่อคลุมตัว ทำหน้าที่สร้างเปลือก',
  'รยางค์': 'ส่วนที่ยื่นออกจากลำตัว เช่น ขา หนวด',
  'ซีเลีย': 'ขนเล็กๆ บนผิวเซลล์ ที่โบกพัดได้',
  'ปล้อง': 'ลำตัวแบ่งเป็นส่วนๆ ซ้ำกันตามความยาว',
  'ไคทิน': 'สารแข็งที่สร้างเปลือกหุ้มตัวของแมลง กุ้ง ปู',
};
export function glossify(text: string) {
  let out = text;
  const terms = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length);
  const used = new Set<string>();
  for (const t of terms) {
    if (used.has(t) || !out.includes(t) || [...used].some(u => u.includes(t))) continue;
    out = out.replace(t, `<span class="term" data-t="${t}">${t}</span>`); used.add(t);
  }
  return out;
}
export function bindGlossary(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('.term').forEach(e => e.onclick = ev => {
    ev.stopPropagation(); document.querySelectorAll('.term-pop').forEach(x => x.remove());
    const p = h('div', 'term-pop', `<b>${e.dataset.t}</b><br>${GLOSSARY[e.dataset.t!]}`); document.body.appendChild(p);
    const r = e.getBoundingClientRect(); p.style.left = Math.min(innerWidth - 330, r.left) + 'px'; p.style.top = (r.bottom + 6) + 'px';
    setTimeout(() => addEventListener('click', () => p.remove(), { once: true }), 0);
  });
}

const TH = ['ก', 'ข'];
const TOOLS: { id: ToolId; icon: string; name: string }[] = [
  { id: 'magnifier', icon: '🔍', name: 'ขยาย' }, { id: 'symmetry', icon: '🦋', name: 'สมมาตร' },
  { id: 'crosssection', icon: '✂️', name: 'ตัดขวาง' }, { id: 'larva', icon: '🐣', name: 'ตัวอ่อน' },
];

export interface KeyPanelOpts {
  shuffle: boolean; hintButton: boolean;
  onCorrect?: () => void;
  onWrong: (node: string) => 'retry' | 'reveal' | 'next';
  onDone: (phylum: string) => void;
  onTool?: (tool: ToolId) => void;
  onHint?: () => void;
}

/** หน้าจอคำถามกุญแจ: 1 หน้าจอ = 1 คำถาม = 2 ปุ่มใหญ่ */
export class KeyPanel {
  eng = new KeyEngine(key); root: HTMLElement; private order: Choice[] = ['a', 'b']; private revealC: Choice | null = null;
  private toolState: Partial<Record<ToolId, boolean>> = {};
  locked = false;
  constructor(parent: HTMLElement, public sp: Specimen, private o: KeyPanelOpts) {
    this.root = h('div', 'kp'); parent.appendChild(this.root); this.render();
  }
  get node() { return this.eng.node; }
  get nodeId() { return this.eng.current; }
  expected(): Choice | null { return this.eng.expected(this.sp.path); }

  render() {
    const n = this.eng.node, id = this.eng.current;
    this.order = this.o.shuffle && Math.random() < 0.5 ? ['b', 'a'] : ['a', 'b'];
    const confirm = id === 'K6' && !config.enableRotifera;
    const text = confirm ? n.confirm! : n.text;
    const trail = this.eng.trail.map((s, i) => `<span class="pn done">${i + 1}</span>`).join('<i></i>');
    const tool = TOOLS.find(t => t.id === (n.tool === 'microscope' ? 'magnifier' : n.tool));
    this.root.innerHTML = `
      <div class="kp-path">เส้นทาง: ${trail}${trail ? '<i></i>' : ''}<span class="pn cur">${this.eng.step + 1}</span><i class="dash"></i><span class="pn">?</span></div>
      <div class="kp-q"><div class="kp-num">ข้อ ${id.slice(1)}</div><div class="kp-text">${glossify(text)}</div></div>
      <div class="kp-opts">${this.order.map((c, i) => {
        const opt = n[c]; const label = confirm ? (c === 'a' ? 'ใช่ ' + opt.label : 'ไม่ใช่') : opt.label;
        return `<button class="opt" data-c="${c}"><div class="art">${keyArt[opt.img] ?? ''}</div><div class="olab"><b>${TH[i]}</b> ${glossify(label)}</div></button>`;
      }).join('')}</div>
      <div class="kp-tools"><span class="tl">เครื่องมือ:</span>${TOOLS.map(t => `<button class="tool ${t.id === tool?.id ? 'sugg' : ''} ${this.toolState[t.id] ? 'on' : ''}" data-tool="${t.id}">${t.icon} ${t.name}</button>`).join('')}
      ${this.o.hintButton ? `<button class="tool hint" data-hint="1">💡 ใบ้ −30</button>` : ''}</div>`;
    this.root.querySelectorAll<HTMLButtonElement>('.opt').forEach(b => b.onclick = e => { if ((e.target as HTMLElement).classList.contains('term')) return; this.choose(b.dataset.c as Choice); });
    this.root.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(b => b.onclick = () => this.tool(b.dataset.tool as ToolId));
    const hb = this.root.querySelector<HTMLButtonElement>('[data-hint]'); if (hb) hb.onclick = () => this.o.onHint?.();
    bindGlossary(this.root);
    this.revealC = null;
  }

  highlightTool() { this.root.querySelector('.tool.sugg')?.classList.add('pulse'); }
  reveal() {
    const c = this.expected(); if (!c) return; this.revealC = c;
    this.root.querySelectorAll<HTMLElement>('.opt').forEach(b => b.classList.toggle('reveal', b.dataset.c === c));
  }
  choose(c: Choice) {
    if (this.locked) return;
    const btn = this.root.querySelector<HTMLElement>(`.opt[data-c="${c}"]`)!;
    if (this.eng.check(this.sp.path, c)) {
      sfx.ting(); btn.classList.add('right'); this.locked = true; this.o.onCorrect?.();
      setTimeout(() => {
        this.locked = false; this.resetTools();
        const r = this.eng.advance(c);
        if (r.done) this.o.onDone(r.phylum!); else this.render();
      }, 450);
    } else {
      sfx.wrong(); btn.classList.add('wrong'); setTimeout(() => btn.classList.remove('wrong'), 600);
      const act = this.o.onWrong(this.eng.current);
      if (act === 'reveal') this.reveal();
    }
  }
  resetTools() { this.toolState = {}; viewer.magnify(false); viewer.topView(false); viewer.setOverlay(''); }

  tool(t: ToolId) {
    sfx.click(); this.o.onTool?.(t);
    const sp = this.sp;
    if (t === 'magnifier') {
      const on = !this.toolState.magnifier; this.toolState = { magnifier: on }; viewer.topView(false); viewer.magnify(on);
      viewer.setOverlay(on ? `<div class="vo-note">🔍 ${sp.look}${sp.mag && sp.mag > 1 ? `<small>ภาพขยาย ${sp.mag} เท่า</small>` : ''}</div>` : '');
    } else if (t === 'symmetry') {
      const on = !this.toolState.symmetry; this.toolState = { symmetry: on }; viewer.magnify(false); viewer.topView(on);
      if (!on) { viewer.setOverlay(''); } else {
        const s = symmetryOf(sp.path, sp.phylum);
        const lines = s === 'radial' ? [0, 36, 72, 108, 144].map(a => `<line x1="50" y1="2" x2="50" y2="98" transform="rotate(${a} 50 50)" />`).join('')
          : s === 'bilateral' ? `<line x1="50" y1="0" x2="50" y2="100"/>` : `<line x1="20" y1="20" x2="80" y2="80" class="x"/><line x1="80" y1="20" x2="20" y2="80" class="x"/>`;
        const note = s === 'radial' ? 'แบ่งได้หลายแนวรอบจุดกลาง = สมมาตรรัศมี' : s === 'bilateral' ? 'แบ่งได้แนวเดียว ซ้าย-ขวาเหมือนกัน = สมมาตรครึ่งซีก' : 'ไม่มีแนวสมมาตรที่แน่นอน';
        viewer.setOverlay(`<svg class="sym" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">${lines}</svg><div class="vo-note">🦋 มองจากด้านบน: ${note}</div>`);
      }
      this.render();
    } else if (t === 'crosssection') {
      modal(`<h3>✂️ ภาพตัดขวางของตัวอย่างนี้</h3><div class="svgbox">${crossSVG(sp.cross, { size: 440, feet5: sp.model.type === 'cucumber' })}</div>`);
    } else if (t === 'larva') {
      modal(`<h3>🐣 ภาพตัวอ่อน</h3><div class="svgbox">${larvaSVG(larvaOf(sp.phylum))}</div>`);
    }
    if (t === 'magnifier') this.render();
  }
}
