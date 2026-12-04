import * as THREE from 'three';
import { allPhyla } from '../core/data';
import { lam, limb, V, mesh } from '../creatures/procedural/kit';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { textSprite } from './labels';

/** ต้นไม้แห่งชีวิต: แต่ละกิ่ง = 1 ไฟลัม เรียงตามแผนภูมิวิวัฒนาการ */
const ORDER = ['Porifera', 'Cnidaria', 'Platyhelminthes', 'Rotifera', 'Annelida', 'Mollusca', 'Nematoda', 'Arthropoda', 'Echinodermata', 'Chordata'];
export class TreeOfLife {
  group = new THREE.Group();
  private orbs: Record<string, { mats: THREE.MeshStandardMaterial[]; color: THREE.Color; label: THREE.Sprite }> = {};
  private spin: THREE.Mesh[] = [];
  constructor() {
    const bark = lam('#6B4A2E');
    // เปลือกไม้ทั้งหมด (ลำต้น ราก กิ่ง) รวมเป็น mesh เดียว = 1 draw call
    const barkGeos: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.9, 1.6, 7, 10).translate(0, 3.5, 0)];
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; barkGeos.push(limb(V(Math.cos(a) * 0.8, 1.2, Math.sin(a) * 0.8), V(Math.cos(a) * 3, 0, Math.sin(a) * 3), 0.45, 0.15, 6)); }
    ORDER.forEach((id, i) => {
      const p = allPhyla.find(x => x.id === id)!;
      const a = (i / ORDER.length) * Math.PI * 2; const h = 5 + (i % 3) * 1.6; const r = 4.2 + (i % 2) * 0.8;
      const tip = V(Math.cos(a) * r, h + 2.2, Math.sin(a) * r);
      barkGeos.push(limb(V(0, h - 0.5, 0), tip, 0.35, 0.12, 6));
      // ผลไม้ 6 ลูกของกิ่งนี้ใช้วัสดุเดียวกัน รวมเป็น mesh เดียวที่หมุนรอบปลายกิ่ง
      const m = new THREE.MeshStandardMaterial({ color: '#4b5a4a', emissive: '#000000', roughness: 0.6, flatShading: true });
      const orbGeos: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 6; k++) orbGeos.push(new THREE.IcosahedronGeometry(0.55 + (k % 3) * 0.12, 0).translate(Math.cos(k * 2.1) * 0.9, Math.sin(k * 1.7) * 0.6, Math.sin(k * 2.1) * 0.9));
      const orb = mesh(mergeGeometries(orbGeos.map(g => g.index ? g.toNonIndexed() : g))!, m); orb.position.copy(tip); orb.rotation.y = i; this.group.add(orb); this.spin.push(orb);
      const mats = [m];
      const label = textSprite(`${p.icon} ${p.th}`, { size: 0.42, bg: 'rgba(20,30,20,0.55)' }); label.position.copy(tip).add(V(0, 1.5, 0)); label.visible = false; this.group.add(label);
      this.orbs[id] = { mats, color: new THREE.Color(p.color), label };
    });
    this.group.add(mesh(mergeGeometries(barkGeos.map(g => { const n = g.index ? g.toNonIndexed() : g; if (n.attributes.uv) n.deleteAttribute('uv'); return n; }))!, bark));
  }
  set(id: string, state: 'off' | 'lit' | 'gold') {
    const o = this.orbs[id]; if (!o) return;
    const c = state === 'gold' ? new THREE.Color('#FFD54A') : state === 'lit' ? o.color : new THREE.Color('#4b5a4a');
    o.mats.forEach(m => { m.color.copy(c); m.emissive.copy(state === 'off' ? new THREE.Color(0) : c).multiplyScalar(state === 'gold' ? 0.8 : 0.5); m.metalness = state === 'gold' ? 0.6 : 0; });
    o.label.visible = state !== 'off';
  }
  update(t: number) { this.spin.forEach((c, i) => { c.rotation.y = t * 0.3 + i; }); }
}
