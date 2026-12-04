import type { Choice, KeyData, KeyNode } from '../core/types';

export interface AdvanceResult { done: boolean; phylum?: string; node?: string }

/** เดินกุญแจจาก key.json ทีละโหนด — ไม่รู้จักสัตว์ตัวไหนเป็นพิเศษ */
export class KeyEngine {
  current: string;
  trail: string[] = [];
  constructor(private data: KeyData) { this.current = data.start; }

  get node(): KeyNode { return this.data.nodes[this.current]; }
  get step(): number { return this.trail.length; }

  /** ตรวจคำตอบกับเส้นทางเฉลยของสัตว์ (เช่น ["K1:b","K2:a","K3:b"]) */
  check(animalPath: string[], choice: Choice): boolean {
    return animalPath[this.trail.length] === `${this.current}:${choice}`;
  }
  /** คำตอบที่ถูกของโหนดปัจจุบันสำหรับสัตว์ตัวนี้ */
  expected(animalPath: string[]): Choice | null {
    const s = animalPath[this.trail.length];
    if (!s) return null;
    const [n, c] = s.split(':');
    return n === this.current ? (c as Choice) : null;
  }
  advance(choice: Choice): AdvanceResult {
    const next = this.node[choice].next;
    this.trail.push(`${this.current}:${choice}`);
    if (next.startsWith('PHYLUM:')) return { done: true, phylum: next.slice(7) };
    this.current = next;
    return { done: false, node: next };
  }
  reset() { this.current = this.data.start; this.trail = []; }

  /** เดินตาม path ทั้งเส้น แล้วคืนชื่อไฟลัมปลายทาง (ใช้ในเทสต์และตรวจข้อมูล) */
  walk(path: string[]): string | null {
    this.reset();
    for (const step of path) {
      const [n, c] = step.split(':');
      if (n !== this.current || (c !== 'a' && c !== 'b')) return null;
      const r = this.advance(c);
      if (r.done) return r.phylum!;
    }
    return null;
  }
  /** จำนวนโหนดทั้งหมดในเส้นทางที่นำไปสู่ไฟลัม (ไว้วาดแถบเส้นทาง) */
  static pathNodes(path: string[]): string[] { return path.map(p => p.split(':')[0]); }
}
