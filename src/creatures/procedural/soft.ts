import * as THREE from 'three';
import { CModel, lam, std, glassy, mesh, merge, lathe, colorize, tint, displace, wiggle, setInst, limb, V, rng } from './kit';

/** ไส้เดือน/แม่เพรียง: วงปล้องชัดเจน (ใช้กุญแจข้อ 8) */
export function worm(o: { color: string; length?: number; radius?: number; segments?: number; clitellum?: string; parapodia?: boolean }): CModel {
  const L = o.length ?? 1, R = o.radius ?? 0.07, n = o.segments ?? 30;
  const body = lathe(s => R * Math.pow(Math.sin(Math.PI * Math.min(0.999, Math.max(0.001, s))), 0.35) * (0.78 + 0.22 * Math.abs(Math.sin(Math.PI * s * n))), L, n * 4, 9);
  const base = new THREE.Color(o.color), cl = new THREE.Color(o.clitellum ?? o.color), dark = base.clone().multiplyScalar(0.75);
  colorize(body, (x, y, z) => { const s = z / L + 0.5; if (o.clitellum && s > 0.62 && s < 0.72) return cl; return y > 0 ? dark : base; });
  const parts: THREE.BufferGeometry[] = [body];
  if (o.parapodia) {
    for (let i = 1; i < n - 1; i++) {
      const z = (i / n - 0.5) * L;
      for (const side of [-1, 1]) {
        const g = new THREE.ConeGeometry(R * 0.35, R * 1.4, 4); g.rotateZ(-side * Math.PI / 2); g.translate(side * R * 1.3, 0, z);
        parts.push(tint(g, '#E08A6A'));
      }
    }
  }
  const m = lam(0xffffff, { vertexColors: true });
  wiggle(m, { amp: L * 0.06, freq: (Math.PI * 2 * 1.3) / L, speed: 2.5 });
  const g = new THREE.Group(); const b = mesh(merge(parts), m); b.position.y = R; g.add(b);
  return { group: g, size: L * 0.6 };
}

/** ทาก/ปลิง: ปล้องถี่ ตัวแบน แว่นดูดหัว-ท้าย */
export function leech(o: { color: string; stripe?: string; length?: number }): CModel {
  const L = o.length ?? 0.6, R = L * 0.11;
  const body = lathe(s => R * (0.45 + 0.55 * Math.sin(Math.PI * (0.1 + 0.85 * s))) * (0.9 + 0.1 * Math.abs(Math.sin(Math.PI * s * 40))), L, 120, 10);
  body.scale(1, 0.55, 1);
  const base = new THREE.Color(o.color), st = new THREE.Color(o.stripe ?? o.color);
  colorize(body, (x, y) => (y > 0 && Math.abs(x) < R * 0.25) || (y > 0 && Math.abs(Math.abs(x) - R * 0.6) < R * 0.12) ? st : base);
  const sucker = new THREE.CylinderGeometry(R * 0.85, R * 0.85, R * 0.3, 10); sucker.rotateX(Math.PI / 2); sucker.translate(0, -R * 0.15, -L / 2 + R * 0.1);
  const m = lam(0xffffff, { vertexColors: true });
  wiggle(m, { amp: L * 0.04, freq: Math.PI * 2 / L, speed: 2 });
  const b = mesh(merge([body, tint(sucker, base.clone().multiplyScalar(0.7))]), m); b.position.y = R * 0.6;
  const g = new THREE.Group(); g.add(b);
  return { group: g, size: L * 0.6, update: (t) => { const k = 1 + 0.22 * Math.sin(t * 2.2); b.scale.set(1 / Math.sqrt(k), 1, k); } };
}

/** ไส้เดือนฝอย: กลมยาว ผิวเรียบ ไม่เป็นปล้อง หัวท้ายแหลม */
export function nematode(o: { color: string; length?: number }): CModel {
  const L = o.length ?? 1, R = L * 0.045;
  const body = lathe(s => R * Math.pow(Math.sin(Math.PI * s), 0.75), L, 60, 10);
  const m = glassy(o.color, 0.78);
  wiggle(m, { amp: L * 0.12, freq: Math.PI * 2 * 1.1 / L, speed: 3.5 });
  const gut = lathe(s => R * 0.32 * Math.pow(Math.sin(Math.PI * s), 0.6), L * 0.86, 40, 6);
  const gm = lam('#B59A6A'); wiggle(gm, { amp: L * 0.12, freq: Math.PI * 2 * 1.1 / L, speed: 3.5 });
  const g = new THREE.Group(); const b = mesh(body, m, false); const gu = mesh(gut, gm, false);
  b.position.y = gu.position.y = R; g.add(gu, b);
  return { group: g, size: L * 0.6 };
}

/** หนอนตัวแบน: แผ่นบาง ไม่มีปล้อง */
export function flatworm(o: { shape: 'hammer' | 'arrow' | 'ruffled' | 'leaf'; color: string; color2?: string; length?: number }): CModel {
  const L = o.length ?? 0.8; const sh = new THREE.Shape(); const W = L * 0.12;
  if (o.shape === 'hammer') {
    sh.moveTo(0, -L / 2); sh.quadraticCurveTo(W * 0.6, -L * 0.1, W * 0.45, L * 0.36);
    sh.quadraticCurveTo(W * 2.6, L * 0.4, W * 2.8, L * 0.47); sh.quadraticCurveTo(0, L * 0.56, -W * 2.8, L * 0.47);
    sh.quadraticCurveTo(-W * 2.6, L * 0.4, -W * 0.45, L * 0.36); sh.quadraticCurveTo(-W * 0.6, -L * 0.1, 0, -L / 2);
  } else if (o.shape === 'arrow') {
    const w = L * 0.17;
    sh.moveTo(0, -L / 2); sh.quadraticCurveTo(w, -L * 0.2, w, L * 0.2); sh.lineTo(w * 1.5, L * 0.3); sh.lineTo(w * 0.6, L * 0.34);
    sh.lineTo(0, L / 2); sh.lineTo(-w * 0.6, L * 0.34); sh.lineTo(-w * 1.5, L * 0.3); sh.lineTo(-w, L * 0.2); sh.quadraticCurveTo(-w, -L * 0.2, 0, -L / 2);
  } else if (o.shape === 'leaf') {
    const w = L * 0.28;
    sh.moveTo(0, -L / 2); sh.bezierCurveTo(w * 1.3, -L * 0.3, w * 1.1, L * 0.3, w * 0.25, L * 0.42); sh.lineTo(0, L / 2);
    sh.lineTo(-w * 0.25, L * 0.42); sh.bezierCurveTo(-w * 1.1, L * 0.3, -w * 1.3, -L * 0.3, 0, -L / 2);
  } else {
    const w = L * 0.35, N = 64;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2; const r = 1 + 0.06 * Math.sin(a * 14);
      const x = Math.sin(a) * w * r, y = Math.cos(a) * L / 2 * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y);
    }
  }
  const geo = new THREE.ExtrudeGeometry(sh, { depth: L * 0.02, bevelEnabled: true, bevelThickness: L * 0.012, bevelSize: L * 0.015, bevelSegments: 2, curveSegments: 18 });
  geo.rotateX(-Math.PI / 2);
  const c1 = new THREE.Color(o.color), c2 = new THREE.Color(o.color2 ?? o.color);
  geo.computeBoundingBox(); const bw = geo.boundingBox!.max.x;
  colorize(geo, (x, y, z) => {
    if (o.shape === 'ruffled') return Math.abs(x) > bw * 0.78 || Math.abs(z) > L * 0.42 ? c2 : c1;
    if (o.shape === 'hammer') return Math.abs(x) < bw * 0.08 ? c2 : c1;
    if (o.shape === 'leaf') return Math.abs(x) < bw * 0.18 && z < L * 0.2 ? c2 : c1;
    return c1;
  });
  const m = lam(0xffffff, { vertexColors: true, side: THREE.DoubleSide });
  wiggle(m, { amp: L * 0.035, freq: Math.PI * 2 * 1.5 / L, speed: 2.5, axis: 'y', mode: 'edge', width: bw });
  const g = new THREE.Group(); const b = mesh(geo, m); b.position.y = 0.02; g.add(b);
  if (o.shape === 'arrow') {
    for (const s of [-1, 1]) {
      const e = mesh(new THREE.SphereGeometry(L * 0.028, 6, 4), lam('#ffffff'), false); e.position.set(s * L * 0.06, L * 0.05, -L * 0.28); g.add(e);
      const p = mesh(new THREE.SphereGeometry(L * 0.017, 6, 4), lam('#111111'), false); p.position.set(s * L * 0.06, L * 0.065, -L * 0.29); g.add(p);
    }
  }
  return { group: g, size: L * 0.6 };
}

/** ฟองน้ำ: รูพรุนทั่วตัว ไม่มีปาก */
export function sponge(o: { form: 'barrel' | 'tube' | 'blob' | 'vase'; color: string }): CModel {
  const g = new THREE.Group(); const R = rng(o.color.length * 77 + o.form.length);
  const pores: { p: THREE.Vector3; n: THREE.Vector3 }[] = [];
  const c = new THREE.Color(o.color);
  const addLathe = (prof: (s: number) => number, H: number, x: number, z: number, wall = true) => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) { const s = i / 14; pts.push(new THREE.Vector2(prof(s), s * H)); }
    if (wall) for (let i = 14; i >= 2; i--) { const s = i / 14; pts.push(new THREE.Vector2(prof(s) * 0.78, s * H)); }
    const geo = new THREE.LatheGeometry(pts, 14); geo.translate(x, 0, z);
    for (let k = 0; k < 26; k++) {
      const s = 0.12 + R() * 0.8, a = R() * Math.PI * 2, r = prof(s);
      pores.push({ p: V(x + Math.cos(a) * r, s * H, z + Math.sin(a) * r), n: V(Math.cos(a), 0, Math.sin(a)) });
    }
    return geo;
  };
  const parts: THREE.BufferGeometry[] = [];
  if (o.form === 'barrel') parts.push(addLathe(s => 0.55 + 0.35 * Math.sin(Math.PI * s * 0.9) + (R() - 0.5) * 0.04, 1.5, 0, 0));
  else if (o.form === 'tube') {
    [[0, 0, 1.4], [0.35, 0.15, 1.0], [-0.28, 0.25, 1.2], [0.05, -0.35, 0.8]].forEach(([x, z, h]) => parts.push(addLathe(s => 0.16 + 0.03 * Math.sin(s * 9), h, x, z)));
  } else if (o.form === 'vase') {
    parts.push(addLathe(s => 0.18 + 0.32 * Math.pow(s, 0.8), 1.4, 0, 0));
  } else {
    const b = new THREE.IcosahedronGeometry(0.4, 2); displace(b, v => 0.08 * Math.sin(v.x * 9) * Math.cos(v.z * 7) + 0.05 * Math.sin(v.y * 13));
    b.scale(1.3, 0.75, 1); b.translate(0, 0.25, 0); parts.push(b);
    const p = b.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < 40; k++) { const i = Math.floor(R() * p.count); const v = V(p.getX(i), p.getY(i), p.getZ(i)); if (v.y > 0.12) pores.push({ p: v, n: v.clone().sub(V(0, 0.25, 0)).normalize() }); }
  }
  const geo = merge(parts.map(x => colorize(x, (_x, y) => c.clone().multiplyScalar(0.8 + 0.25 * Math.sin(y * 13)))));
  const mat = o.form === 'vase' ? glassy(o.color, 0.6) : lam(0xffffff, { vertexColors: true, side: THREE.DoubleSide });
  g.add(mesh(geo, mat));
  if (o.form === 'vase') { const w = new THREE.LineSegments(new THREE.WireframeGeometry(geo), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5 })); g.add(w); }
  const im = new THREE.InstancedMesh(new THREE.CircleGeometry(0.045, 6), new THREE.MeshBasicMaterial({ color: '#2a1a10', side: THREE.DoubleSide }), pores.length);
  const q = new THREE.Quaternion(), d = new THREE.Object3D();
  pores.forEach((pp, i) => { d.position.copy(pp.p).addScaledVector(pp.n, 0.012); q.setFromUnitVectors(V(0, 0, 1), pp.n); d.quaternion.copy(q); d.scale.setScalar(0.6 + R() * 0.8); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
  g.add(im);
  return { group: g, size: o.form === 'blob' ? 0.6 : 1 };
}

/** ไฮดรา: ก้านนิ่ม + หนวด 6 เส้น */
export function hydra(o: { color: string }): CModel {
  const g = new THREE.Group(); const m = lam(o.color);
  const stalk = lathe(s => 0.06 + 0.03 * Math.sin(Math.PI * s), 0.9, 12, 8); stalk.rotateX(-Math.PI / 2); stalk.translate(0, 0.45, 0);
  g.add(mesh(stalk, m));
  const tents: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const t = new THREE.Group(); t.position.y = 0.9; t.rotation.y = (i / 6) * Math.PI * 2;
    const gg = limb(V(0, 0, 0), V(0.35, 0.25, 0), 0.018, 0.006); t.add(mesh(gg, m)); g.add(t); tents.push(t);
  }
  const bud = mesh(new THREE.SphereGeometry(0.06, 8, 6), m); bud.position.set(0.08, 0.4, 0); bud.scale.set(1.4, 0.8, 0.8); g.add(bud);
  return { group: g, size: 0.6, update: (t) => tents.forEach((x, i) => { x.rotation.z = 0.25 * Math.sin(t * 1.5 + i); }) };
}

/** โรติเฟอร์: ตัวใส + วงขนหมุนคล้ายล้อ */
export function rotifer(o: { color: string }): CModel {
  const g = new THREE.Group();
  const body = lathe(s => 0.16 * Math.pow(Math.sin(Math.PI * (0.15 + 0.85 * s)), 0.7) + 0.02, 0.8, 24, 10); body.rotateX(-Math.PI / 2); body.translate(0, 0.45, 0);
  g.add(mesh(body, glassy(o.color, 0.6), false));
  const gut = mesh(new THREE.SphereGeometry(0.07, 8, 6), lam('#C9A84A')); gut.position.y = 0.5; g.add(gut);
  const toe = limb(V(0, 0.08, 0), V(0.05, -0.12, 0), 0.025, 0.008); g.add(mesh(merge([toe, limb(V(0, 0.08, 0), V(-0.05, -0.12, 0), 0.025, 0.008)]), glassy(o.color, 0.8), false));
  const wheels: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(s * 0.09, 0.88, 0);
    const im = new THREE.InstancedMesh(new THREE.ConeGeometry(0.008, 0.07, 3), lam('#ffffff'), 18);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; setInst(im, i, V(Math.cos(a) * 0.08, 0.02, Math.sin(a) * 0.08), new THREE.Euler(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6), 1); }
    w.add(im); w.add(mesh(new THREE.TorusGeometry(0.08, 0.012, 4, 16).rotateX(Math.PI / 2), glassy('#ffffff', 0.8), false));
    g.add(w); wheels.push(w);
  }
  return { group: g, size: 0.6, update: (t) => { wheels[0].rotation.y = t * 6; wheels[1].rotation.y = -t * 6; } };
}

/** แมงกะพรุน: ร่มโปร่ง วง 4 วง หนวดรอบขอบ */
export function jelly(o: { color: string }): CModel {
  const g = new THREE.Group(); const bell = new THREE.Group(); g.add(bell);
  const dome = new THREE.SphereGeometry(0.6, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.1); dome.scale(1, 0.55, 1);
  bell.add(mesh(dome, glassy(o.color, 0.45), false));
  for (let i = 0; i < 4; i++) {
    const r = mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 14, Math.PI * 1.6), lam('#B07AD8'), false);
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4; r.position.set(Math.cos(a) * 0.17, 0.2, Math.sin(a) * 0.17); r.rotation.x = Math.PI / 2; r.rotation.z = a; bell.add(r);
  }
  const tg: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; tg.push(limb(V(Math.cos(a) * 0.58, 0.02, Math.sin(a) * 0.58), V(Math.cos(a) * 0.62, -0.55, Math.sin(a) * 0.62), 0.006, 0.003, 3)); }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; const p = new THREE.PlaneGeometry(0.09, 0.7); p.translate(0, -0.35, 0); p.rotateY(a); p.translate(Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05); tg.push(p); }
  const tm = glassy('#E8DDF8', 0.6); wiggle(tm, { amp: 0.04, freq: 3, speed: 2, axis: 'x' });
  const tents = mesh(merge(tg), tm, false); bell.add(tents);
  return { group: g, size: 0.8, update: (t) => { const p = Math.sin(t * 2.2); bell.scale.set(1 + 0.08 * p, 1 - 0.1 * p, 1 + 0.08 * p); } };
}

/** ดอกไม้ทะเล: ฐานทรงกระบอก + หนวดนิ่มจำนวนมาก */
export function anemone(o: { color: string; tip?: string; tentacles?: number }): CModel {
  const g = new THREE.Group(); const n = o.tentacles ?? 64;
  const col = mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.45, 14), lam('#B86A4A')); col.position.y = 0.22; g.add(col);
  const disc = mesh(new THREE.CylinderGeometry(0.5, 0.45, 0.06, 14), lam(o.color)); disc.position.y = 0.46; g.add(disc);
  const mouth = mesh(new THREE.CircleGeometry(0.08, 10).rotateX(-Math.PI / 2), lam('#6A2A1A'), false); mouth.position.y = 0.495; g.add(mouth);
  const tg = new THREE.CapsuleGeometry(0.03, 0.32, 3, 6); tg.translate(0, 0.19, 0);
  const c1 = new THREE.Color(o.color), c2 = new THREE.Color(o.tip ?? o.color);
  colorize(tg, (x, y) => (y > 0.3 ? c2 : c1));
  const im = new THREE.InstancedMesh(tg, lam(0xffffff, { vertexColors: true }), n); im.castShadow = true;
  const base: { p: THREE.Vector3; a: number; r: number }[] = [];
  for (let i = 0; i < n; i++) { const ring = i % 3; const a = (i / n) * Math.PI * 2 * 3 + ring; const r = 0.18 + ring * 0.11; base.push({ p: V(Math.cos(a) * r, 0.47, Math.sin(a) * r), a, r }); }
  g.add(im);
  let ret = 1;
  const upd = (t: number) => {
    base.forEach((b, i) => setInst(im, i, b.p, new THREE.Euler(Math.sin(b.a) * (0.5 + b.r) + 0.2 * Math.sin(t * 1.6 + i), 0, -Math.cos(b.a) * (0.5 + b.r) + 0.2 * Math.cos(t * 1.3 + i), 'XYZ'), ret));
    im.instanceMatrix.needsUpdate = true;
  };
  upd(0);
  return { group: g, size: 0.7, update: upd, retract: k => { ret = Math.max(0.15, k); } };
}

/** ปะการังสมอง */
export function braincoral(o: { color: string }): CModel {
  const geo = new THREE.SphereGeometry(0.6, 36, 20, 0, Math.PI * 2, 0, Math.PI / 1.8);
  displace(geo, v => 0.035 * Math.sin(v.x * 22 + Math.sin(v.z * 9) * 2.5));
  const c = new THREE.Color(o.color);
  colorize(geo, (x, y, z) => c.clone().multiplyScalar(0.75 + 0.3 * (Math.sin(x * 22 + Math.sin(z * 9) * 2.5) * 0.5 + 0.5)));
  geo.scale(1, 0.7, 1);
  const g = new THREE.Group(); g.add(mesh(geo, lam(0xffffff, { vertexColors: true })));
  const im = new THREE.InstancedMesh(new THREE.ConeGeometry(0.012, 0.06, 3), lam('#F0E0A0'), 60);
  const R = rng(5);
  for (let i = 0; i < 60; i++) { const a = R() * Math.PI * 2, b = R() * 1.2; const n = V(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)); const p = n.clone().multiply(V(0.62, 0.43, 0.62)); const d = new THREE.Object3D(); d.position.copy(p); d.quaternion.setFromUnitVectors(V(0, 1, 0), n); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }
  g.add(im);
  return { group: g, size: 0.7 };
}

/** เม่นทะเล: ทรงกลม + หนาม */
export function urchin(o: { color: string }): CModel {
  const g = new THREE.Group(); const body = mesh(new THREE.IcosahedronGeometry(0.28, 2), lam(o.color)); body.scale.y = 0.8; body.position.y = 0.22; g.add(body);
  const n = 140; const im = new THREE.InstancedMesh(new THREE.ConeGeometry(0.012, 0.55, 4).translate(0, 0.27, 0), lam('#1A0E24'), n); im.castShadow = true;
  const d = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 1.6, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.399963;
    const nn = V(Math.cos(a) * r, y, Math.sin(a) * r).normalize();
    d.position.set(nn.x * 0.27, 0.22 + nn.y * 0.21, nn.z * 0.27); d.quaternion.setFromUnitVectors(V(0, 1, 0), nn); d.scale.setScalar(0.7 + 0.5 * ((i * 7) % 5) / 5); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
  }
  g.add(im);
  const feet = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 3).translate(0, 0.06, 0), lam('#D88AD8'), 25);
  for (let i = 0; i < 25; i++) { const a = (i % 5) / 5 * Math.PI * 2 + 0.3, yy = 0.1 + Math.floor(i / 5) * 0.07; d.position.set(Math.cos(a) * 0.27, yy, Math.sin(a) * 0.27); d.quaternion.setFromUnitVectors(V(0, 1, 0), V(Math.cos(a), 0.2, Math.sin(a)).normalize()); d.scale.setScalar(1); d.updateMatrix(); feet.setMatrixAt(i, d.matrix); }
  g.add(feet);
  return { group: g, size: 0.6, update: t => { g.rotation.y = Math.sin(t * 0.3) * 0.1; } };
}

/** ดาวทะเล 5 แฉก (หรือดาวขนนก) */
export function seastar(o: { color: string; feathery?: boolean }): CModel {
  const g = new THREE.Group(); const c = new THREE.Color(o.color);
  if (o.feathery) {
    const cup = mesh(new THREE.SphereGeometry(0.12, 10, 8), lam(c.clone().multiplyScalar(0.7))); cup.position.y = 0.12; g.add(cup);
    const arms: THREE.Group[] = [];
    for (let i = 0; i < 10; i++) {
      const arm = new THREE.Group(); arm.position.y = 0.15; arm.rotation.y = (i / 10) * Math.PI * 2 + (i % 2) * 0.12;
      const parts: THREE.BufferGeometry[] = []; let p = V(0, 0, 0);
      for (let k = 0; k < 8; k++) {
        const q = V(0.09 * (k + 1), 0.12 * Math.sin(k * 0.45), 0);
        parts.push(limb(p, q, 0.014, 0.012, 4));
        for (const s of [-1, 1]) parts.push(limb(q, q.clone().add(V(0.02, 0.03, s * 0.07)), 0.005, 0.003, 3));
        p = q;
      }
      arm.add(mesh(merge(parts.map(x => tint(x, o.color))), lam(0xffffff, { vertexColors: true }))); g.add(arm); arms.push(arm);
    }
    return { group: g, size: 0.8, update: t => arms.forEach((a, i) => { a.rotation.z = 0.15 * Math.sin(t * 1.2 + i * 0.6); }) };
  }
  const sh = new THREE.Shape();
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 === 0 ? 0.55 : 0.16; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.06, bevelSegments: 2 }); geo.rotateX(-Math.PI / 2);
  g.add(mesh(geo, lam(o.color)));
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.022, 0), lam('#F7C08A'), 55);
  let k = 0;
  for (let arm = 0; arm < 5; arm++) { const a = (arm / 5) * Math.PI * 2 + Math.PI / 2; for (let j = 0; j < 11; j++) { const r = 0.08 + j * 0.04; const off = ((j % 2) - 0.5) * 0.06 * (1 - j / 12); setInst(im, k++, V(Math.cos(a) * r - Math.sin(a) * off, 0.115, -(Math.sin(a) * r + Math.cos(a) * off)), null, 1 - j * 0.05); } }
  g.add(im);
  return { group: g, size: 0.6 };
}

/** ปลิงทะเล: ตัวยาวมีปุ่ม + ขาท่อ 5 แถว */
export function cucumber(o: { color: string; bump?: string }): CModel {
  const g = new THREE.Group(); const L = 1.1;
  const body = lathe(s => 0.17 * Math.pow(Math.sin(Math.PI * (0.05 + 0.9 * s)), 0.5), L, 24, 12); body.scale(1, 0.8, 1);
  const m = lam(o.color); wiggle(m, { amp: 0.03, freq: 4, speed: 0.8 });
  const b = mesh(body, m); b.position.y = 0.14; g.add(b);
  const R = rng(11); const bumps = new THREE.InstancedMesh(new THREE.ConeGeometry(0.03, 0.06, 5), lam(o.bump ?? '#C9A26A'), 50);
  for (let i = 0; i < 50; i++) { const z = (R() - 0.5) * L * 0.85, a = R() * Math.PI; const n = V(Math.cos(a), Math.sin(a), 0); setInst(bumps, i, V(n.x * 0.16, 0.14 + n.y * 0.13, z), new THREE.Euler(0, 0, a - Math.PI / 2), 1); }
  g.add(bumps);
  const feet = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 4), lam('#E8D0B0'), 5 * 14);
  let k = 0;
  for (let r = 0; r < 5; r++) for (let j = 0; j < 14; j++) { const a = Math.PI + 0.3 + r * (Math.PI - 0.6) / 4; setInst(feet, k++, V(Math.cos(a) * 0.15, 0.14 + Math.sin(a) * 0.11 - 0.02, (j / 13 - 0.5) * L * 0.8), null, 1); }
  g.add(feet);
  const tent = new THREE.InstancedMesh(new THREE.ConeGeometry(0.02, 0.12, 4).rotateX(Math.PI / 2), lam('#E8D8B8'), 10);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; setInst(tent, i, V(Math.cos(a) * 0.06, 0.14 + Math.sin(a) * 0.06, L / 2 + 0.02), new THREE.Euler(Math.sin(a) * -0.6, Math.cos(a) * 0.6, 0), 1); }
  g.add(tent);
  return { group: g, size: 0.7 };
}

/** หนอนพัด: พู่เกลียวคู่ หดได้ */
export function xmasworm(o: { color: string; color2?: string }): CModel {
  const g = new THREE.Group(); const crowns = new THREE.Group(); g.add(crowns);
  const tube = mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.2, 8), lam('#8A7A6A')); tube.position.y = 0.05; g.add(tube);
  for (const s of [-1, 1]) {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 46; i++) { const k = i / 46, a = i * 0.9, r = 0.17 * (1 - k) + 0.02; const p = new THREE.ConeGeometry(0.035, 0.09, 3); p.rotateZ(Math.PI / 2); p.rotateY(-a); p.translate(Math.cos(a) * r, 0.12 + k * 0.55, Math.sin(a) * r); parts.push(p); }
    const m = mesh(merge(parts.map(p => tint(p, s < 0 ? o.color : (o.color2 ?? o.color)))), lam(0xffffff, { vertexColors: true }));
    m.position.x = s * 0.12; crowns.add(m);
  }
  let k = 1;
  return { group: g, size: 0.6, retract: v => { k = v; }, update: (t) => { crowns.scale.set(1, Math.max(0.03, k), 1); crowns.rotation.y = 0.2 * Math.sin(t * 0.8); crowns.visible = k > 0.05; } };
}

/** เพรียงหัวหอม: ถุงนิ่ม + ท่อ 2 ท่อ */
export function squirt(o: { color: string }): CModel {
  const g = new THREE.Group(); const m = glassy(o.color, 0.82);
  const sac = new THREE.SphereGeometry(0.3, 14, 12); sac.scale(1, 1.4, 0.9); sac.translate(0, 0.4, 0);
  g.add(mesh(sac, m));
  for (const [x, y, rz] of [[0.05, 0.8, 0.1], [-0.17, 0.62, 0.9]]) {
    const s = mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 10, 1, true), m); s.position.set(x, y, 0); s.rotation.z = rz; g.add(s);
    const rim = mesh(new THREE.TorusGeometry(0.08, 0.02, 5, 12), lam('#E8C04A')); rim.position.set(x - Math.sin(rz) * 0.11, y + Math.cos(rz) * 0.11, 0); rim.rotation.x = Math.PI / 2; rim.rotation.y = rz; g.add(rim);
  }
  return { group: g, size: 0.6, update: t => { const p = 1 + 0.05 * Math.sin(t * 1.7); g.scale.set(p, 2 - p, p); } };
}
