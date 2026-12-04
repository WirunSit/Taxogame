import { settings } from './settings';

/** คีย์บอร์ด เมาส์ และจอสัมผัส รวมไว้ที่เดียว */
export class Input {
  keys = new Set<string>();
  pressed = new Set<string>();      // กดในเฟรมนี้
  moveX = 0; moveY = 0;             // จอยสติ๊ก
  lookDX = 0; lookDY = 0; wheel = 0;
  touchKeys = new Set<string>();
  enabled = true;
  private dragging = false; private lx = 0; private ly = 0;

  constructor(private canvas: HTMLCanvasElement) {
    addEventListener('keydown', e => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.code === 'Tab') e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') return;
      this.dragging = true; this.lx = e.clientX; this.ly = e.clientY; canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (!this.dragging || e.pointerType === 'touch') return;
      this.lookDX += (e.clientX - this.lx) * settings.sens; this.lookDY += (e.clientY - this.ly) * settings.sens;
      this.lx = e.clientX; this.ly = e.clientY;
    });
    canvas.addEventListener('pointerup', () => { this.dragging = false; });
    canvas.addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    this.setupTouch();
  }

  down(code: string) { return this.enabled && (this.keys.has(code) || this.touchKeys.has(code)); }
  hit(code: string) { return this.enabled && this.pressed.has(code); }
  endFrame() { this.pressed.clear(); this.lookDX = 0; this.lookDY = 0; this.wheel = 0; }

  axis(): { x: number; y: number; slow: boolean; run: boolean } {
    let x = this.moveX, y = this.moveY;
    if (this.down('KeyW') || this.down('ArrowUp')) y += 1;
    if (this.down('KeyS') || this.down('ArrowDown')) y -= 1;
    if (this.down('KeyA') || this.down('ArrowLeft')) x -= 1;
    if (this.down('KeyD') || this.down('ArrowRight')) x += 1;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    if (!this.enabled) { x = 0; y = 0; }
    return { x, y, slow: this.down('KeyC'), run: this.down('ShiftLeft') || this.down('ShiftRight') };
  }

  private setupTouch() {
    const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    const root = document.getElementById('touch')!;
    if (!isTouch) { root.remove(); return; }
    root.classList.add('on');
    const stick = root.querySelector('.stick') as HTMLElement, knob = root.querySelector('.knob') as HTMLElement;
    let sid: number | null = null, cx = 0, cy = 0;
    stick.addEventListener('pointerdown', e => { sid = e.pointerId; const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; stick.setPointerCapture(e.pointerId); move(e); });
    const move = (e: PointerEvent) => {
      if (e.pointerId !== sid) return;
      let dx = (e.clientX - cx) / 50, dy = (e.clientY - cy) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      this.moveX = dx; this.moveY = -dy; knob.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
    };
    stick.addEventListener('pointermove', move);
    const end = (e: PointerEvent) => { if (e.pointerId !== sid) return; sid = null; this.moveX = this.moveY = 0; knob.style.transform = ''; };
    stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    // ลากที่จอส่วนอื่นเพื่อหมุนกล้อง
    let lid: number | null = null, lx = 0, ly = 0;
    this.canvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || lid !== null) return; lid = e.pointerId; lx = e.clientX; ly = e.clientY; });
    this.canvas.addEventListener('pointermove', e => { if (e.pointerId !== lid) return; this.lookDX += (e.clientX - lx) * 1.4 * settings.sens; this.lookDY += (e.clientY - ly) * 1.4 * settings.sens; lx = e.clientX; ly = e.clientY; });
    const lend = (e: PointerEvent) => { if (e.pointerId === lid) lid = null; };
    this.canvas.addEventListener('pointerup', lend); this.canvas.addEventListener('pointercancel', lend);
    root.querySelectorAll<HTMLElement>('[data-key]').forEach(b => {
      const code = b.dataset.key!;
      b.addEventListener('pointerdown', e => { e.preventDefault(); this.touchKeys.add(code); this.pressed.add(code); b.classList.add('down'); });
      const up = () => { this.touchKeys.delete(code); b.classList.remove('down'); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
    });
  }
}
