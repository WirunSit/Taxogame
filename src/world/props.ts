import * as THREE from 'three';
import { lam, std, mesh, merge, limb, tint, V, displace, rng } from '../creatures/procedural/kit';

export const MAT = {
  bark: lam('#6B4A2E'), wood: lam('#A0703F'), plank: lam('#B98A55'), rock: lam('#8A8A80'), darkRock: lam('#5A5A58'),
  leaf: lam('#3F8A3A'), leaf2: lam('#5FA548'), canvas: lam('#E8DCC0'), canvas2: lam('#2F7D6B'), metal: std('#9AA6AE', 0.3, 0.7),
  soil: lam('#6A4A2A'), glass: new THREE.MeshPhongMaterial({ color: '#CFEFFF', transparent: true, opacity: 0.25, shininess: 100, depthWrite: false }),
};

export function rock(r = 0.6, seed = 1, mat = MAT.rock) {
  const g = new THREE.IcosahedronGeometry(r, 1); const R = rng(seed);
  displace(g, () => (R() - 0.5) * r * 0.35); g.scale(1, 0.65, 1);
  return mesh(g, mat);
}
export function log(len = 2.2, r = 0.35) {
  const g = new THREE.Group();
  const c = mesh(new THREE.CylinderGeometry(r, r * 1.1, len, 9), MAT.bark); c.rotation.z = Math.PI / 2; g.add(c);
  const end = mesh(new THREE.CircleGeometry(r * 0.95, 9), lam('#C9A06A')); end.position.x = len / 2 + 0.01; end.rotation.y = Math.PI / 2; g.add(end);
  const moss = mesh(new THREE.SphereGeometry(r * 0.7, 6, 4), lam('#5C8A2A')); moss.scale.set(1.8, 0.4, 1); moss.position.set(-0.2, r * 0.85, 0); g.add(moss);
  return g;
}

export function person(o: { shirt: string; pants?: string; skin?: string; hat?: string; hair?: string; coat?: boolean }) {
  const g = new THREE.Group(); const skin = lam(o.skin ?? '#E0B48A');
  const legs = mesh(merge([limb(V(0.1, 0.85, 0), V(0.1, 0, 0), 0.09, 0.08), limb(V(-0.1, 0.85, 0), V(-0.1, 0, 0), 0.09, 0.08)]), lam(o.pants ?? '#3A4A6A')); g.add(legs);
  const torso = mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.65, 10), lam(o.shirt)); torso.position.y = 1.15; g.add(torso);
  if (o.coat) { const coat = mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.9, 10, 1, true), lam('#F4F4F0', { side: THREE.DoubleSide })); coat.position.y = 1.02; g.add(coat); }
  const arms = mesh(merge([limb(V(0.25, 1.42, 0), V(0.32, 0.9, 0.05), 0.065, 0.055), limb(V(-0.25, 1.42, 0), V(-0.32, 0.9, 0.05), 0.065, 0.055)]), lam(o.coat ? '#F4F4F0' : o.shirt)); g.add(arms);
  const head = mesh(new THREE.SphereGeometry(0.19, 12, 10), skin); head.position.y = 1.68; g.add(head);
  if (o.hair) { const h = mesh(new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), lam(o.hair)); h.position.y = 1.7; h.rotation.x = -0.25; g.add(h); }
  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.025, 6, 4), lam('#222'), false); e.position.set(s * 0.07, 1.7, 0.17); g.add(e); }
  if (o.hat) {
    const brim = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 14), lam(o.hat)); brim.position.y = 1.8; g.add(brim);
    const top = mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.17, 12), lam(o.hat)); top.position.y = 1.9; g.add(top);
  }
  return g;
}

export function tent(color = '#2F7D6B', w = 5, d = 5, h = 3.2) {
  const g = new THREE.Group();
  const roof = mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2, h * 0.55, 4, 1, true), lam(color, { side: THREE.DoubleSide })); roof.rotation.y = Math.PI / 4; roof.position.y = h * 0.72; g.add(roof);
  const walls = mesh(new THREE.BoxGeometry(w * 0.95, h * 0.45, d * 0.95), MAT.canvas); walls.position.y = h * 0.225; g.add(walls);
  const door = mesh(new THREE.PlaneGeometry(w * 0.35, h * 0.42), lam('#3A2A1A')); door.position.set(0, h * 0.21, d * 0.476); g.add(door);
  const table = mesh(new THREE.BoxGeometry(1.2, 0.08, 0.7), MAT.wood); table.position.set(w * 0.3, 0.85, d * 0.62); g.add(table);
  g.add(microscope(V(w * 0.3, 0.89, d * 0.62)));
  const flag = mesh(new THREE.PlaneGeometry(0.8, 0.5), lam('#F2C230', { side: THREE.DoubleSide })); flag.position.set(0, h * 1.2, 0); g.add(flag);
  const pole = mesh(limb(V(0, h * 0.9, 0), V(0, h * 1.3, 0), 0.03), MAT.metal); g.add(pole);
  return g;
}
export function microscope(p: THREE.Vector3) {
  const g = new THREE.Group(); g.position.copy(p);
  const base = mesh(new THREE.BoxGeometry(0.22, 0.04, 0.28), lam('#E8E8E8')); base.position.y = 0.02; g.add(base);
  g.add(mesh(limb(V(0, 0.04, -0.1), V(0, 0.32, -0.05), 0.03), lam('#E8E8E8')));
  g.add(mesh(limb(V(0, 0.38, -0.06), V(0, 0.18, 0.05), 0.035, 0.025), lam('#333')));
  const stage = mesh(new THREE.BoxGeometry(0.16, 0.02, 0.14), lam('#222')); stage.position.set(0, 0.15, 0.03); g.add(stage);
  return g;
}

export function cabinet(color: string) {
  const g = new THREE.Group();
  const ped = mesh(new THREE.BoxGeometry(1.8, 0.9, 1.2), MAT.wood); ped.position.y = 0.45; g.add(ped);
  const glass = mesh(new THREE.BoxGeometry(1.7, 1.3, 1.1), MAT.glass); glass.position.y = 1.55; glass.castShadow = false; g.add(glass);
  const top = mesh(new THREE.BoxGeometry(1.85, 0.08, 1.25), lam(color)); top.position.y = 2.24; g.add(top);
  const band = mesh(new THREE.BoxGeometry(1.82, 0.12, 1.22), lam(color)); band.position.y = 0.92; g.add(band);
  return g;
}

/** ฉากรองใต้ตัวสัตว์ ตามช่อง prop ใน animals.json */
export function buildProp(type: string): THREE.Object3D | null {
  const g = new THREE.Group();
  switch (type) {
    case 'leafpile': {
      const R = rng(3);
      for (let i = 0; i < 26; i++) { const l = mesh(new THREE.CircleGeometry(0.22, 5), lam(['#8A6A2A', '#A0782E', '#6E5A22'][i % 3], { side: THREE.DoubleSide }), false); l.rotation.set(-Math.PI / 2 + (R() - 0.5) * 0.6, 0, R() * 6); l.position.set((R() - 0.5) * 1.6, 0.02 + R() * 0.12, (R() - 0.5) * 1.6); g.add(l); }
      return g;
    }
    case 'bigleaf': {
      g.add(mesh(limb(V(0, 0, 0), V(0.1, 0.8, 0), 0.03), MAT.leaf));
      const l = mesh(new THREE.CircleGeometry(0.55, 7), lam('#4E9A3A', { side: THREE.DoubleSide })); l.scale.set(0.7, 1.3, 1); l.rotation.x = -Math.PI / 2 + 0.25; l.position.set(0, 0.82, 0); g.add(l);
      for (let i = 0; i < 4; i++) { const b = mesh(new THREE.CircleGeometry(0.4, 6), lam('#3E8A30', { side: THREE.DoubleSide })); b.scale.set(0.6, 1.2, 1); b.rotation.set(-1.0, i * 1.6, 0); b.position.set(Math.cos(i * 1.6) * 0.4, 0.5, Math.sin(i * 1.6) * 0.4); g.add(b); }
      return g;
    }
    case 'trunk': { const t = mesh(new THREE.CylinderGeometry(0.45, 0.6, 6, 9), MAT.bark); t.position.set(0, 3, -0.5); g.add(t); const c = mesh(new THREE.IcosahedronGeometry(2.6, 1), MAT.leaf); c.position.set(0, 6.5, -0.5); g.add(c); return g; }
    case 'branch': { const t = mesh(new THREE.CylinderGeometry(0.35, 0.5, 5, 8), MAT.bark); t.position.set(0.9, 2.5, 0); g.add(t); g.add(mesh(limb(V(0.9, 1.6, 0), V(-0.8, 1.55, 0), 0.12, 0.08), MAT.bark)); const c = mesh(new THREE.IcosahedronGeometry(2.2, 1), MAT.leaf2); c.position.set(0.9, 5.5, 0); g.add(c); return g; }
    case 'lilypad': { const p = mesh(new THREE.CircleGeometry(0.55, 10, 0.3, Math.PI * 1.85), lam('#4E9A3A', { side: THREE.DoubleSide })); p.rotation.x = -Math.PI / 2; p.position.y = 0.01; g.add(p); return g; }
    case 'lotus': {
      for (let i = 0; i < 3; i++) { const p = mesh(new THREE.CircleGeometry(0.6, 10, 0.3, Math.PI * 1.85), lam('#4E9A3A', { side: THREE.DoubleSide })); p.rotation.x = -Math.PI / 2; p.position.set(Math.cos(i * 2) * 1.1, 0, Math.sin(i * 2) * 1.1); g.add(p); }
      const stem = mesh(limb(V(0.3, -0.6, 0.3), V(0.3, 0.8, 0.3), 0.03), MAT.leaf); g.add(stem);
      for (let i = 0; i < 8; i++) { const pt = mesh(new THREE.SphereGeometry(0.16, 6, 4), lam('#F2A0C0')); pt.scale.set(0.5, 1, 0.3); pt.position.set(0.3 + Math.cos(i * 0.8) * 0.12, 0.9, 0.3 + Math.sin(i * 0.8) * 0.12); pt.rotation.set(Math.sin(i * 0.8) * 0.5, 0, -Math.cos(i * 0.8) * 0.5); g.add(pt); }
      return g;
    }
    case 'stick': { g.add(mesh(limb(V(-1.2, -0.3, 0), V(1.2, 0.15, 0.3), 0.1, 0.06), MAT.bark)); return g; }
    case 'roots': { for (let i = 0; i < 6; i++) g.add(mesh(limb(V(-0.8, 0.9, (i - 3) * 0.25), V(0.6, -0.4, (i - 3) * 0.35 + 0.2), 0.08, 0.03), MAT.bark)); return g; }
    case 'rock': { const r = rock(0.9, 7); r.scale.set(1, 0.9, 1); r.position.y = 0.2; g.add(r); return g; }
    case 'crevice': { for (const s of [-1, 1]) { const r = rock(0.9, 9 + s, MAT.darkRock); r.position.set(s * 0.9, 0.3, -0.3); g.add(r); } return g; }
    case 'coral': { const r = rock(0.8, 4, lam('#C98A6A')); r.scale.set(1, 1.3, 1); r.position.y = 0.4; g.add(r); return g; }
    case 'cave': {
      const shell = new THREE.SphereGeometry(3.6, 14, 10, Math.PI * 0.35, Math.PI * 1.3, 0, Math.PI / 2);
      displace(shell, v => 0.25 * Math.sin(v.x * 2.1) * Math.cos(v.z * 1.7));
      const s = mesh(shell, lam('#4A4A50', { side: THREE.DoubleSide })); s.scale.y = 0.8; g.add(s);
      for (let i = 0; i < 5; i++) { const r = rock(0.9 + i * 0.1, 20 + i, MAT.darkRock); r.position.set(Math.cos(i * 1.2 + 1) * 3.4, 0.2, Math.sin(i * 1.2 + 1) * 3.4); g.add(r); }
      return g;
    }
    case 'figtree': {
      const f = buildFig(); f.position.y = 9.3; g.add(f); return g;
    }
  }
  return null;
}

function buildFig() {
  const g = new THREE.Group();
  {
      const t = mesh(new THREE.CylinderGeometry(1.6, 2.4, 14, 12), MAT.bark); t.position.set(0, 7, -4); g.add(t);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.add(mesh(limb(V(Math.cos(a) * 1.4, 5, -4 + Math.sin(a) * 1.4), V(Math.cos(a) * 3.2, 0, -4 + Math.sin(a) * 3.2), 0.25, 0.15, 5), MAT.bark)); }
      [[0, 15, -4, 5], [3.5, 13.5, -2, 3.5], [-3.5, 13.5, -5, 3.8], [0, 13, 0.5, 3]].forEach(([x, y, z, r]) => { const c = mesh(new THREE.IcosahedronGeometry(r, 1), MAT.leaf); c.position.set(x, y, z); g.add(c); });
      const plat = mesh(new THREE.BoxGeometry(6.4, 0.25, 6.4), MAT.plank); plat.position.set(0, -0.42, 0); g.add(plat);
      for (const [x, z] of [[-3, 3], [3, 3]]) g.add(mesh(limb(V(x, -9.3, z), V(x, -0.3, z), 0.12), MAT.wood));
      const rail = mesh(new THREE.BoxGeometry(6.4, 0.08, 0.08), MAT.wood); rail.position.set(0, 0.6, -3.1); g.add(rail);
      const lad: THREE.BufferGeometry[] = [limb(V(-0.4, -9.3, 3.5), V(-0.4, 0, 3.25), 0.06), limb(V(0.4, -9.3, 3.5), V(0.4, 0, 3.25), 0.06)];
      for (let i = 0; i < 18; i++) lad.push(limb(V(-0.4, -9 + i * 0.5, 3.48 - i * 0.013), V(0.4, -9 + i * 0.5, 3.48 - i * 0.013), 0.035));
      g.add(mesh(merge(lad.map(l => tint(l, '#8A5A2A'))), lam(0xffffff, { vertexColors: true })));
  }
  return g;
}
