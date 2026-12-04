import * as THREE from 'three';
import type { Animal } from '../core/types';
import { buildModel } from './models';
import type { CModel } from './procedural/kit';
import { heightAt, waterLevelAt } from '../world/Terrain';
import { buildProp, log, rock } from '../world/props';
import { textSprite } from '../world/labels';
import { sfx } from '../core/audio';

export const SKITTISH = new Set(['flee', 'retract', 'ink']);

/** สัตว์ 1 ตัวในโลกเกม: โมเดล + พฤติกรรม + ที่ซ่อน */
export class Creature {
  root = new THREE.Group();      // ตำแหน่งบ้าน
  body = new THREE.Group();      // ส่วนที่ขยับตามพฤติกรรม
  model: CModel; home: THREE.Vector3;
  cover: THREE.Object3D | null = null; covered = false; coverPos?: THREE.Vector3;
  fledUntil = 0; lastDisturb = -999; private fleeDir = new THREE.Vector3(); private stillTime = 0;
  bang: THREE.Sprite; eyes?: THREE.Group;
  ink?: THREE.Mesh; inkT = 0;
  scanned = false; scanBeam = 0;

  constructor(public a: Animal, scene: THREE.Scene) {
    const [x, z] = a.spot!;
    const g = heightAt(x, z);
    const y = a.yAbs !== undefined ? a.yAbs : g + (a.y ?? 0);
    this.home = new THREE.Vector3(x, y, z);
    this.root.position.copy(this.home);
    this.model = buildModel(a.model);
    this.body.add(this.model.group); this.root.add(this.body);
    this.root.rotation.y = (x * 7 + z * 3) % 6.28;
    scene.add(this.root);
    if (a.prop) {
      const p = buildProp(a.prop);
      if (p) {
        const water = a.prop === 'lotus' || a.prop === 'lilypad';
        p.position.set(x, water ? (waterLevelAt(x, z) ?? g) : g, z); if (a.prop !== 'figtree') p.rotation.y = this.root.rotation.y; scene.add(p);
      }
    }
    if (a.cover) {
      this.covered = true;
      this.cover = a.cover === 'log' ? log(2.4, 0.38) : rock(0.85, x * 13 + z);
      this.cover.position.set(x, g + (a.cover === 'log' ? 0.34 : 0.3), z); this.cover.rotation.y = this.root.rotation.y + 0.3;
      this.coverPos = this.cover.position.clone();
      scene.add(this.cover);
    }
    this.bang = textSprite('!', { size: 0.9, color: '#3a2500', bg: '#FFD54A', pad: 10 });
    this.bang.position.set(x, y + this.model.size + 0.9, z); this.bang.visible = false; scene.add(this.bang);
    if (a.needsLight) {
      this.eyes = new THREE.Group();
      for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: '#FFE070' })); e.position.set(s * 0.2, 0.4, 0.15); this.eyes.add(e); }
      this.root.add(this.eyes);
    }
  }

  get pos() { return this.root.position; }

  flipCover() {
    if (!this.covered) return;
    this.covered = false; sfx.flip();
  }

  /** พร้อมให้สแกนหรือไม่ (มองเห็น ไม่หนี ไม่ถูกปิด) */
  available(t: number, ctx: { raining: boolean; light: boolean }) {
    if (this.covered && !(this.a.id === 'A3' && ctx.raining)) return false;
    if (this.a.rainOnly && !ctx.raining) return false;
    if (t < this.fledUntil) return false;
    if (this.a.needsLight && !ctx.light) return false;
    return true;
  }
  visibleNow(ctx: { raining: boolean }) { return !(this.a.rainOnly && !ctx.raining); }

  disturbed(t: number, playerPos: THREE.Vector3) {
    if (t < this.fledUntil) return;
    this.lastDisturb = t; this.fledUntil = t + 10;
    this.fleeDir.copy(this.home).sub(playerPos).setY(0).normalize();
    if (this.a.behavior === 'ink') {
      sfx.ink();
      if (!this.ink) { this.ink = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshLambertMaterial({ color: '#111', transparent: true, opacity: 0.8, depthWrite: false })); this.root.parent!.add(this.ink); }
      this.ink.position.copy(this.home).add(new THREE.Vector3(0, 0.6, 0)); this.inkT = 0; this.ink.visible = true;
    }
  }

  update(t: number, dt: number, player: THREE.Vector3, pSpeed: number, ctx: { raining: boolean; light: boolean }, active: boolean) {
    const dist = this.home.distanceTo(player);
    this.root.visible = dist < 55 && this.visibleNow(ctx); // ไกลเกินไม่ต้องวาด (ประหยัด draw call)
    // ที่ซ่อน (ขอนไม้/หิน): พลิกออกไปด้านข้าง
    if (this.cover && this.coverPos) {
      const open = !this.covered || (this.a.id === 'A3' && ctx.raining);
      const tgt = open ? this.coverPos.clone().add(new THREE.Vector3(1.6, -0.1, 0.4)) : this.coverPos;
      this.cover.position.lerp(tgt, Math.min(1, dt * 4));
      this.cover.rotation.x += ((open ? 1.4 : 0) - this.cover.rotation.x) * Math.min(1, dt * 4);
    }
    if (!this.root.visible || dist > 45) { this.bang.visible = false; return; }
    const b = this.a.behavior ?? 'idle';
    // ตกใจเมื่อเข้าใกล้เร็ว
    if (SKITTISH.has(b) && dist < 5 && pSpeed > 3 && active) this.disturbed(t, player);
    const fled = t < this.fledUntil;
    const k = fled ? Math.max(0, Math.min(1, (this.fledUntil - t) / 9)) : 0;
    this.body.position.set(0, 0, 0); this.body.visible = true;
    switch (b) {
      case 'flee': {
        const off = this.fleeDir.clone().multiplyScalar(Math.min(1, (10 - (this.fledUntil - t)) * 2) * 3.5 * (fled ? 1 : 0));
        this.root.position.copy(this.home).add(off); this.body.visible = !fled || (this.fledUntil - t) > 9.4;
        break;
      }
      case 'retract': { const rem = this.fledUntil - t; this.model.retract?.(!fled ? 1 : rem > 1.5 ? 0.03 : 1 - (rem / 1.5) * 0.97); break; }
      case 'ink': this.body.visible = !fled; break;
      case 'crawl': this.body.position.set(Math.sin(t * 0.3) * 0.15, 0, Math.cos(t * 0.3) * 0.15); this.body.rotation.y = -t * 0.3; break;
      case 'swim': { const a = t * 0.35; this.root.position.set(this.home.x + Math.cos(a) * 3, this.home.y, this.home.z + Math.sin(a) * 3); this.root.rotation.y = -a; break; }
      case 'drift': this.root.position.set(this.home.x + Math.sin(t * 0.15) * 2, this.home.y + Math.sin(t * 0.7) * 0.3, this.home.z + Math.cos(t * 0.12) * 2); break;
      case 'hover': this.root.position.set(this.home.x + Math.sin(t * 0.6) * 0.6, this.home.y + Math.sin(t * 1.3) * 0.12, this.home.z + Math.cos(t * 0.6) * 0.6); this.root.rotation.y = -t * 0.6 + Math.PI; break;
      case 'sidewalk': this.body.position.x = Math.sin(t * 0.5) * 1.5; break;
      case 'hop': { const p = (t % 4); this.body.position.y = p < 0.4 ? Math.sin(p / 0.4 * Math.PI) * 0.3 : 0; break; }
      case 'stretch': {
        // มุกตลก: ถ้ายืนนิ่งใกล้ๆ นาน ทากจะคืบเข้าหา
        if (dist < 4 && pSpeed < 0.2) this.stillTime += dt; else this.stillTime = Math.max(0, this.stillTime - dt);
        const toward = player.clone().sub(this.home).setY(0).normalize().multiplyScalar(Math.min(1.2, Math.max(0, this.stillTime - 4) * 0.2));
        this.root.position.copy(this.home).add(toward); break;
      }
    }
    if (this.eyes) { this.eyes.visible = !ctx.light && !fled; this.model.group.visible = ctx.light; }
    if (this.ink && this.ink.visible) {
      this.inkT += dt; const s = 0.5 + this.inkT * 2.5; this.ink.scale.setScalar(Math.min(3, s));
      (this.ink.material as THREE.MeshLambertMaterial).opacity = Math.max(0, 0.85 - this.inkT * 0.25); if (this.inkT > 3.4) this.ink.visible = false;
    }
    if (dist < 40) this.model.update?.(t, dt);
    // แสงสแกน
    if (this.scanBeam > 0) { this.scanBeam = Math.max(0, this.scanBeam - dt); }
    this.bang.position.set(this.root.position.x, this.root.position.y + this.model.size + 0.9 + Math.sin(t * 3) * 0.1, this.root.position.z);
    this.bang.visible = !this.scanned && dist < 6 && this.available(t, ctx);
  }
}
