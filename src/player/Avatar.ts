import * as THREE from 'three';
import { lam, std, mesh, limb, V } from '../creatures/procedural/kit';

export const LOOKS = [
  { name: 'ชุดเขียวป่า', shirt: '#4F8A3A', pants: '#5A4A32', hat: '#C9A65A', hair: '#2A1A10', skin: '#E0B48A' },
  { name: 'ชุดฟ้าทะเล', shirt: '#2F7DB5', pants: '#2A3A5A', hat: '#E8E0C8', hair: '#3A2410', skin: '#C9956A' },
  { name: 'ชุดส้มสำรวจ', shirt: '#E8803A', pants: '#4A4A4A', hat: '#5A7A3A', hair: '#1A1A1A', skin: '#F0C8A0', long: true },
  { name: 'ชุดม่วงนักวิจัย', shirt: '#7A5AB5', pants: '#3A3A4A', hat: '#D8B04A', hair: '#4A2A1A', skin: '#D8A57A', long: true },
];

/** ตัวละครผู้เล่น (นักสำรวจรุ่นเยาว์) พร้อมท่าเดิน/ว่าย */
export class Avatar {
  group = new THREE.Group(); body = new THREE.Group();
  private legL: THREE.Group; private legR: THREE.Group; private armL: THREE.Group; private armR: THREE.Group;
  hat: THREE.Group;
  constructor(look: number) {
    const L = LOOKS[look] ?? LOOKS[0];
    this.group.add(this.body);
    const mkLimb = (x: number, y: number, len: number, r: number, color: string) => { const g = new THREE.Group(); g.position.set(x, y, 0); g.add(mesh(limb(V(0, 0, 0), V(0, -len, 0), r, r * 0.85), lam(color))); this.body.add(g); return g; };
    this.legL = mkLimb(0.11, 0.85, 0.82, 0.09, L.pants); this.legR = mkLimb(-0.11, 0.85, 0.82, 0.09, L.pants);
    for (const lg of [this.legL, this.legR]) { const b = mesh(new THREE.BoxGeometry(0.15, 0.1, 0.26), lam('#3A2A1A')); b.position.set(0, -0.82, 0.05); lg.add(b); }
    const torso = mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.62, 10), lam(L.shirt)); torso.position.y = 1.15; this.body.add(torso);
    const pack = mesh(new THREE.BoxGeometry(0.36, 0.45, 0.2), lam('#8A5A2A')); pack.position.set(0, 1.18, -0.24); this.body.add(pack);
    const tank = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.45, 8), std('#E8E8E8', 0.3, 0.6)); tank.position.set(0.12, 1.2, -0.38); this.body.add(tank);
    this.armL = mkLimb(0.28, 1.42, 0.55, 0.065, L.shirt); this.armR = mkLimb(-0.28, 1.42, 0.55, 0.065, L.shirt);
    const scanner = mesh(new THREE.BoxGeometry(0.12, 0.08, 0.22), std('#2AA8C8', 0.3, 0.5)); scanner.position.set(0, -0.55, 0.08); this.armR.add(scanner);
    const head = mesh(new THREE.SphereGeometry(0.2, 14, 10), lam(L.skin)); head.position.y = 1.68; this.body.add(head);
    const hair = mesh(new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), lam(L.hair)); hair.position.y = 1.7; hair.rotation.x = -0.3; this.body.add(hair);
    if ((L as any).long) { const pt = mesh(new THREE.CapsuleGeometry(0.07, 0.25, 3, 6), lam(L.hair)); pt.position.set(0, 1.55, -0.2); this.body.add(pt); }
    for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.028, 6, 4), lam('#222'), false); e.position.set(s * 0.075, 1.7, 0.18); this.body.add(e); }
    this.hat = new THREE.Group(); this.hat.position.y = 1.82;
    this.hat.add(mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 16), lam(L.hat)));
    const top = mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.16, 14), lam(L.hat)); top.position.y = 0.09; this.hat.add(top);
    const band = mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.04, 14), lam('#5A3A1A')); band.position.y = 0.03; this.hat.add(band);
    this.body.add(this.hat);
  }
  setGold() { this.hat.traverse(o => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = std('#FFD54A', 0.25, 0.8); }); }
  animate(t: number, speed: number, swimming: boolean, crouch: boolean) {
    const k = Math.min(1, speed / 5);
    if (swimming) {
      this.body.rotation.x = Math.PI / 2 * 0.85 * Math.max(0.3, k); this.body.position.y = 0.6;
      const s = Math.sin(t * 6) * 0.5;
      this.legL.rotation.x = s; this.legR.rotation.x = -s; this.armL.rotation.x = -2.6 + Math.sin(t * 3) * 0.4; this.armR.rotation.x = -2.6 - Math.sin(t * 3) * 0.4;
      return;
    }
    this.body.rotation.x = crouch ? 0.25 : 0; this.body.position.y = crouch ? -0.25 : 0;
    const s = Math.sin(t * (crouch ? 6 : 10)) * 0.7 * k;
    this.legL.rotation.x = s; this.legR.rotation.x = -s; this.armL.rotation.x = -s * 0.8; this.armR.rotation.x = s * 0.8 - (k < 0.1 ? 0.3 : 0);
  }
}

/** โดรนผู้ช่วย "ซีโอ" */
export class Zeo {
  group = new THREE.Group(); private ring: THREE.Mesh; private eye: THREE.Mesh; light: THREE.PointLight;
  constructor() {
    const body = mesh(new THREE.SphereGeometry(0.28, 16, 12), std('#F2F6F8', 0.25, 0.3)); body.scale.y = 0.75; this.group.add(body);
    this.eye = mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({ color: '#30E0F0' })); this.eye.position.set(0, 0.02, 0.22); this.eye.scale.z = 0.5; this.group.add(this.eye);
    this.ring = mesh(new THREE.TorusGeometry(0.38, 0.035, 6, 24), std('#2AA8C8', 0.3, 0.5)); this.ring.rotation.x = Math.PI / 2; this.group.add(this.ring);
    for (const s of [-1, 1]) { const p = mesh(new THREE.BoxGeometry(0.3, 0.01, 0.06), lam('#444')); p.position.set(s * 0.38, 0.06, 0); this.group.add(p); }
    this.light = new THREE.PointLight('#7ff0ff', 0.6, 4); this.group.add(this.light);
  }
  update(t: number, dt: number, target: THREE.Vector3, face: number, alert: boolean) {
    const want = new THREE.Vector3(target.x + Math.cos(face + 2.3) * 1.1, target.y + 2.1 + 0.15 * Math.sin(t * 2), target.z + Math.sin(face + 2.3) * 1.1);
    this.group.position.lerp(want, Math.min(1, dt * 3));
    this.group.rotation.y = -face + Math.PI / 2;
    this.ring.rotation.z = t * 4;
    (this.eye.material as THREE.MeshBasicMaterial).color.set(alert ? '#FFD54A' : '#30E0F0');
  }
}
