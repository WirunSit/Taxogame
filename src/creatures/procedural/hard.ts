import * as THREE from 'three';
import { CModel, lam, std, glassy, mesh, merge, lathe, colorize, tint, displace, wiggle, setInst, limb, V } from './kit';

/** หอยทาก: เปลือกขด + เท้าคืบ (ไม่เป็นปล้อง) */
export function snail(o: { shell: string; body: string; size?: number; tall?: boolean }): CModel {
  const S = o.size ?? 0.5; const g = new THREE.Group();
  const foot = lathe(s => S * 0.16 * Math.pow(Math.sin(Math.PI * (0.03 + 0.94 * s)), 0.5), S * 1.3, 20, 10); foot.scale(1, 0.45, 1);
  const fm = lam(o.body); wiggle(fm, { amp: S * 0.015, freq: 10 / S, speed: 3, axis: 'y' });
  const f = mesh(foot, fm); f.position.y = S * 0.07; g.add(f);
  const head = new THREE.Group(); head.position.set(0, S * 0.1, S * 0.6); g.add(head);
  for (const s of [-1, 1]) { head.add(mesh(limb(V(0, 0, 0), V(s * S * 0.08, S * 0.28, S * 0.12), S * 0.02, S * 0.012), fm)); const e = mesh(new THREE.SphereGeometry(S * 0.025, 6, 4), lam('#222')); e.position.set(s * S * 0.08, S * 0.28, S * 0.12); head.add(e); }
  const parts: THREE.BufferGeometry[] = []; const c1 = new THREE.Color(o.shell), c2 = c1.clone().lerp(new THREE.Color('#F2E2C0'), 0.45);
  const N = 30;
  for (let i = 0; i < N; i++) {
    const k = i / N; const r = S * (0.04 + 0.3 * Math.pow(k, 1.3)); const a = k * Math.PI * (o.tall ? 7 : 5);
    const sp = new THREE.SphereGeometry(r, 9, 7);
    const rad = (o.tall ? 0.6 : 1) * S * 0.33 * Math.pow(k, 1.1);
    const y = o.tall ? S * 0.95 * (1 - k) : S * 0.06 * (1 - k);
    sp.translate(Math.cos(a) * rad * 0.2, y + Math.sin(a) * rad, Math.cos(a) * rad);
    parts.push(tint(sp, i % 3 === 0 ? c2 : c1));
  }
  const shell = mesh(merge(parts), std(0xffffff, 0.4, 0.05, { vertexColors: true }));
  shell.position.set(0, S * 0.32, -S * 0.12); if (o.tall) { shell.rotation.x = -0.9; shell.position.y = S * 0.22; }
  g.add(shell);
  return { group: g, size: S * 1.2, update: t => { head.rotation.x = 0.1 * Math.sin(t * 1.3); } };
}

/** หอยสองฝา: เปลือกหยัก + แมนเทิล */
export function clam(o: { color: string; mantle: string; size?: number; rough?: boolean }): CModel {
  const S = o.size ?? 1; const g = new THREE.Group();
  const mk = (sgn: number) => {
    const geo = new THREE.SphereGeometry(0.5 * S, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2); geo.scale(1, 0.35, 0.65);
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(z, x); const w = (o.rough ? 0.04 : 0.05) * S * Math.sin(a * (o.rough ? 13 : 6)) * (1 - y / (0.18 * S)); p.setY(i, y + w + (o.rough ? 0.02 * S * Math.sin(x * 40) : 0)); }
    geo.computeVertexNormals();
    const m = mesh(geo, lam(o.color, { side: THREE.DoubleSide })); m.scale.y = sgn; return m;
  };
  const top = mk(1), bot = mk(-1); const hinge = new THREE.Group(); hinge.position.set(0, 0.2 * S, -0.3 * S); top.position.set(0, 0, 0.3 * S); hinge.add(top);
  bot.position.y = 0.2 * S; g.add(bot, hinge);
  const mant = new THREE.SphereGeometry(0.44 * S, 20, 6); mant.scale(1, 0.12, 0.58);
  displace(mant, v => 0.02 * S * Math.sin(Math.atan2(v.z, v.x) * 12));
  const mm = mesh(mant, std(o.mantle, 0.3, 0.2)); mm.position.y = 0.21 * S; g.add(mm);
  return { group: g, size: 0.6 * S, update: t => { hinge.rotation.x = -0.25 - 0.08 * Math.sin(t * 0.7); } };
}

/** หมึกยักษ์: หัว (แมนเทิล) + หนวด 8 เส้นไม่มีข้อ */
export function octopus(o: { color: string }): CModel {
  const g = new THREE.Group(); const c = new THREE.Color(o.color);
  const head = new THREE.SphereGeometry(0.32, 14, 12); head.scale(1, 1.3, 1.1); displace(head, v => 0.015 * Math.sin(v.x * 30) * Math.cos(v.y * 25));
  const h = mesh(head, lam(o.color)); h.position.set(0, 0.55, -0.12); h.rotation.x = -0.4; g.add(h);
  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.07, 8, 6), lam('#F2E6A0')); e.position.set(s * 0.2, 0.38, 0.12); g.add(e); const p = mesh(new THREE.BoxGeometry(0.07, 0.025, 0.02), lam('#111')); p.position.set(s * 0.22, 0.38, 0.18); g.add(p); }
  const N = 8, K = 12; const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), lam(c.clone().multiplyScalar(0.92)), N * K); im.castShadow = true;
  const suck = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 5, 3), lam('#F0D0C0'), N * K);
  g.add(im, suck);
  const upd = (t: number) => {
    for (let a = 0; a < N; a++) {
      const ang = (a / N) * Math.PI * 2 + 0.2;
      for (let k = 0; k < K; k++) {
        const u = k / K; const r = 0.15 + u * 0.75; const curl = 0.5 * Math.sin(t * 1.2 + a * 0.9 + u * 3) * u;
        const x = Math.cos(ang + curl) * r, z = Math.sin(ang + curl) * r, y = 0.2 * (1 - u) + 0.04 + Math.max(0, Math.sin(t + a) * 0.15 * u * u);
        const rad = 0.075 * (1 - u * 0.8);
        setInst(im, a * K + k, V(x, y, z), null, V(rad, rad * 0.85, rad));
        setInst(suck, a * K + k, V(x, y - rad * 0.6, z), null, rad * 0.4);
      }
    }
    im.instanceMatrix.needsUpdate = true; suck.instanceMatrix.needsUpdate = true;
  };
  upd(0);
  return { group: g, size: 0.9, update: upd };
}

function legs(pairs: { root: THREE.Vector3; knee: THREE.Vector3; foot: THREE.Vector3 }[], r: number, color: string) {
  const gs: THREE.BufferGeometry[] = [];
  for (const p of pairs) for (const s of [-1, 1]) {
    const m = (v: THREE.Vector3) => V(v.x * s, v.y, v.z);
    gs.push(limb(m(p.root), m(p.knee), r, r * 0.8), limb(m(p.knee), m(p.foot), r * 0.8, r * 0.4));
    const j = new THREE.SphereGeometry(r * 1.1, 5, 4); j.translate(m(p.knee).x, p.knee.y, p.knee.z); gs.push(j);
  }
  return mesh(merge(gs.map(x => tint(x, color))), lam(0xffffff, { vertexColors: true }));
}

/** ด้วงกว่าง: ขา 6 ขาเป็นข้อ เปลือกแข็ง */
export function beetle(o: { color: string; sheen?: string; size?: number }): CModel {
  const S = o.size ?? 0.5; const g = new THREE.Group(); const sh = std(o.color, 0.25, 0.5);
  const ely = mesh(new THREE.SphereGeometry(S * 0.32, 14, 10), std(o.sheen ?? o.color, 0.2, 0.6)); ely.scale.set(1, 0.6, 1.35); ely.position.set(0, S * 0.25, -S * 0.15); g.add(ely);
  const seam = mesh(new THREE.BoxGeometry(S * 0.01, S * 0.01, S * 0.8), lam('#000')); seam.position.set(0, S * 0.445, -S * 0.15); g.add(seam);
  const pro = mesh(new THREE.SphereGeometry(S * 0.22, 12, 8), sh); pro.scale.set(1.15, 0.7, 0.9); pro.position.set(0, S * 0.27, S * 0.32); g.add(pro);
  const head = mesh(new THREE.SphereGeometry(S * 0.1, 10, 8), sh); head.position.set(0, S * 0.2, S * 0.52); g.add(head);
  for (const s of [-1, 1]) g.add(mesh(limb(V(s * S * 0.12, S * 0.35, S * 0.35), V(s * S * 0.18, S * 0.42, S * 0.95), S * 0.03, S * 0.008), sh));
  g.add(mesh(limb(V(0, S * 0.24, S * 0.58), V(0, S * 0.6, S * 0.85), S * 0.035, S * 0.01), sh));
  g.add(legs([
    { root: V(S * 0.15, S * 0.18, S * 0.3), knee: V(S * 0.38, S * 0.3, S * 0.5), foot: V(S * 0.5, 0, S * 0.65) },
    { root: V(S * 0.18, S * 0.18, S * 0.05), knee: V(S * 0.45, S * 0.3, S * 0.05), foot: V(S * 0.6, 0, S * 0.0) },
    { root: V(S * 0.16, S * 0.18, -S * 0.2), knee: V(S * 0.42, S * 0.3, -S * 0.4), foot: V(S * 0.55, 0, -S * 0.65) },
  ], S * 0.022, '#1A1A18'));
  return { group: g, size: S * 1.1, update: t => { head.rotation.y = 0.15 * Math.sin(t * 0.9); } };
}

/** ตะขาบ: ปล้องแบน ขาข้อ 1 คู่ต่อปล้อง */
export function centipede(o: { color: string; legColor?: string; segments?: number }): CModel {
  const n = o.segments ?? 16, seg = 0.075; const g = new THREE.Group();
  const bodies = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 5), std(o.color, 0.35, 0.2), n); bodies.castShadow = true;
  const lg = merge([limb(V(0, 0, 0), V(0.09, 0.03, 0), 0.008, 0.007), limb(V(0.09, 0.03, 0), V(0.14, -0.04, 0.01), 0.007, 0.003)].map(x => tint(x, o.legColor ?? '#E0A040')));
  const legsM = new THREE.InstancedMesh(lg, lam(0xffffff, { vertexColors: true }), n * 2);
  const head = mesh(new THREE.SphereGeometry(0.045, 8, 6), std('#4A1A0A', 0.3, 0.2)); g.add(head);
  const ant = mesh(merge([limb(V(0.01, 0, 0), V(0.08, 0.03, 0.14), 0.005, 0.002), limb(V(-0.01, 0, 0), V(-0.08, 0.03, 0.14), 0.005, 0.002)]), lam(o.legColor ?? '#E0A040')); head.add(ant);
  g.add(bodies, legsM);
  const pos: THREE.Vector3[] = [];
  const upd = (t: number) => {
    for (let i = 0; i < n; i++) {
      const z = (n / 2 - i) * seg, x = 0.05 * Math.sin(t * 5 + i * 0.5); pos[i] = V(x, 0.035, z);
      setInst(bodies, i, pos[i], null, V(0.055, 0.025, 0.045));
      for (const s of [-1, 1]) setInst(legsM, i * 2 + (s > 0 ? 1 : 0), V(x + s * 0.04, 0.035, z), new THREE.Euler(0, s > 0 ? 0.3 * Math.sin(t * 14 + i) : Math.PI + 0.3 * Math.sin(t * 14 + i + 1), 0), 1);
    }
    head.position.set(pos[0].x, 0.04, pos[0].z + 0.06);
    bodies.instanceMatrix.needsUpdate = true; legsM.instanceMatrix.needsUpdate = true;
  };
  upd(0);
  return { group: g, size: 0.7, update: upd };
}

/** กุ้งฝอย: ลำตัวโค้งเป็นปล้อง ขาเป็นข้อ หนวดยาว */
export function shrimp(o: { color: string }): CModel {
  const g = new THREE.Group(); const m = glassy(o.color, 0.8);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) { const k = i / 7, a = k * 1.4; const r = 0.09 * (1 - k * 0.55); const sp = new THREE.SphereGeometry(r, 8, 6); sp.scale(1, 0.9, 0.8); sp.translate(0, 0.18 + Math.sin(a) * 0.12 - k * 0.05, 0.2 - Math.cos(a * 0.6) * k * 0.42); parts.push(sp); }
  const tail = new THREE.ConeGeometry(0.07, 0.1, 4); tail.scale(1.6, 1, 0.3); tail.rotateX(-1.8); tail.translate(0, 0.08, -0.32); parts.push(tail);
  const rost = limb(V(0, 0.2, 0.28), V(0, 0.24, 0.42), 0.012, 0.003); parts.push(rost);
  g.add(mesh(merge(parts.map(p => tint(p, o.color))), m));
  const an = merge([limb(V(0.03, 0.2, 0.28), V(0.2, 0.32, 0.9), 0.004, 0.002, 3), limb(V(-0.03, 0.2, 0.28), V(-0.2, 0.32, 0.9), 0.004, 0.002, 3)]);
  const antM = mesh(an, lam('#C8B890'), false); g.add(antM);
  const lp: { root: THREE.Vector3; knee: THREE.Vector3; foot: THREE.Vector3 }[] = [];
  for (let i = 0; i < 5; i++) lp.push({ root: V(0.04, 0.13, 0.2 - i * 0.05), knee: V(0.1, 0.12, 0.2 - i * 0.05), foot: V(0.12, 0, 0.22 - i * 0.05) });
  g.add(legs(lp, 0.006, '#E8DEC8'));
  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.018, 6, 4), lam('#111')); e.position.set(s * 0.04, 0.24, 0.27); g.add(e); }
  return { group: g, size: 0.5, update: t => { antM.rotation.x = 0.06 * Math.sin(t * 3); } };
}

/** ปู: กระดองแข็ง ก้าม ขาเป็นข้อ */
export function crab(o: { color: string; claw?: string }): CModel {
  const g = new THREE.Group(); const m = std(o.color, 0.4, 0.15);
  const shell = new THREE.SphereGeometry(0.3, 16, 8); shell.scale(1.5, 0.45, 0.85);
  const p = shell.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const x = p.getX(i); if (Math.abs(x) > 0.38) p.setX(i, x * 1.18); }
  shell.computeVertexNormals();
  const sh = mesh(shell, m); sh.position.y = 0.2; g.add(sh);
  for (const s of [-1, 1]) {
    const e = mesh(limb(V(s * 0.06, 0.25, 0.22), V(s * 0.08, 0.34, 0.26), 0.015, 0.012), m); g.add(e);
    const ball = mesh(new THREE.SphereGeometry(0.025, 6, 4), lam('#111')); ball.position.set(s * 0.08, 0.35, 0.26); g.add(ball);
  }
  const lp = [0, 1, 2].map(i => ({ root: V(0.3, 0.17, 0.1 - i * 0.12), knee: V(0.52, 0.28, 0.12 - i * 0.16), foot: V(0.66, 0, 0.12 - i * 0.2) }));
  const lgs = legs(lp, 0.022, o.color); g.add(lgs);
  const pad = legs([{ root: V(0.28, 0.17, -0.25), knee: V(0.45, 0.22, -0.4), foot: V(0.55, 0.18, -0.5) }], 0.02, o.claw ?? o.color); g.add(pad);
  const claws: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const c = new THREE.Group(); c.position.set(s * 0.28, 0.2, 0.25); g.add(c); claws.push(c);
    c.add(mesh(merge([limb(V(0, 0, 0), V(s * 0.12, 0.05, 0.18), 0.03, 0.028), limb(V(s * 0.12, 0.05, 0.18), V(s * 0.05, 0.08, 0.32), 0.028, 0.035)]), m));
    const pal = mesh(new THREE.BoxGeometry(0.09, 0.07, 0.16), std(o.claw ?? o.color, 0.35, 0.2)); pal.position.set(s * 0.04, 0.09, 0.4); c.add(pal);
    const fin = mesh(new THREE.ConeGeometry(0.02, 0.14, 4), m); fin.rotation.x = Math.PI / 2; fin.position.set(s * 0.02, 0.09, 0.53); c.add(fin);
  }
  return { group: g, size: 0.8, update: t => { claws.forEach((c, i) => { c.rotation.y = 0.15 * Math.sin(t * 2 + i * 2); }); lgs.position.y = 0.01 * Math.sin(t * 9); } };
}

/** แมงป่อง: ก้าม + ขา 4 คู่ + หางเป็นปล้อง */
export function scorpion(o: { color: string }): CModel {
  const g = new THREE.Group(); const m = std(o.color, 0.35, 0.3);
  const body = mesh(new THREE.SphereGeometry(0.2, 12, 8), m); body.scale.set(1, 0.4, 1.5); body.position.y = 0.12; g.add(body);
  const tail = new THREE.Group(); tail.position.set(0, 0.14, -0.28); g.add(tail);
  let parent: THREE.Object3D = tail;
  for (let i = 0; i < 6; i++) { const s = new THREE.Group(); s.position.z = i ? -0.09 : 0; s.rotation.x = -0.45; const b = mesh(new THREE.SphereGeometry(0.055 - i * 0.004, 8, 6), m); b.scale.z = 1.5; s.add(b); parent.add(s); parent = s; }
  const sting = mesh(new THREE.ConeGeometry(0.03, 0.12, 6), lam('#8A2A1A')); sting.rotation.x = Math.PI * 0.85; sting.position.z = -0.08; parent.add(sting);
  g.add(legs([0, 1, 2, 3].map(i => ({ root: V(0.15, 0.12, 0.12 - i * 0.09), knee: V(0.3, 0.22, 0.12 - i * 0.12), foot: V(0.4, 0, 0.1 - i * 0.15) })), 0.014, o.color));
  for (const s of [-1, 1]) {
    g.add(mesh(merge([limb(V(s * 0.1, 0.12, 0.26), V(s * 0.25, 0.14, 0.42), 0.025), limb(V(s * 0.25, 0.14, 0.42), V(s * 0.17, 0.14, 0.6), 0.03, 0.045)]), m));
    const pal = mesh(new THREE.SphereGeometry(0.06, 8, 6), m); pal.scale.set(0.8, 0.6, 1.6); pal.position.set(s * 0.17, 0.14, 0.66); g.add(pal);
  }
  return { group: g, size: 0.7, update: t => { tail.rotation.x = 0.1 * Math.sin(t * 1.5); } };
}

/** ปลา: ลำตัว ครีบ หางพลิ้ว */
export function fish(o: { form: 'betta' | 'clown' | 'lancelet'; color: string; color2?: string }): CModel {
  const g = new THREE.Group(); const L = o.form === 'lancelet' ? 0.9 : o.form === 'betta' ? 0.45 : 0.5;
  const prof = o.form === 'lancelet' ? (s: number) => 0.06 * Math.pow(Math.sin(Math.PI * s), 0.8) : (s: number) => 0.13 * Math.pow(Math.sin(Math.PI * (0.06 + 0.92 * s)), 0.6) * (s < 0.2 ? 0.6 + 2 * s : 1);
  const body = lathe(prof, L, 24, 10); body.scale(o.form === 'lancelet' ? 0.5 : 0.55, 1.15, 1);
  const c1 = new THREE.Color(o.color), c2 = new THREE.Color(o.color2 ?? o.color), blk = new THREE.Color('#111');
  colorize(body, (x, y, z) => {
    const s = z / L + 0.5;
    if (o.form === 'clown') { for (const b of [0.78, 0.5, 0.2]) { if (Math.abs(s - b) < 0.05) return c2; if (Math.abs(s - b) < 0.065) return blk; } return c1; }
    if (o.form === 'betta') return c1.clone().lerp(c2, Math.max(0, Math.min(1, (y + 0.1) * 3)));
    return c1;
  });
  const parts: THREE.BufferGeometry[] = [body];
  const fin = (pts: number[][], color: THREE.Color) => { const sh = new THREE.Shape(); pts.forEach(([a, b], i) => (i ? sh.lineTo(a, b) : sh.moveTo(a, b))); const fg = new THREE.ShapeGeometry(sh); fg.rotateY(Math.PI / 2); return tint(fg, color); };
  if (o.form === 'betta') {
    parts.push(fin([[-L * 0.45, 0], [-L * 1.3, 0.35], [-L * 1.4, 0], [-L * 1.3, -0.35]], c2));
    parts.push(fin([[-L * 0.1, 0.1], [-L * 0.8, 0.35], [-L * 0.5, 0.08]], c1));
    parts.push(fin([[L * 0.1, -0.1], [-L * 0.4, -0.38], [-L * 0.75, -0.3], [-L * 0.45, -0.08]], c1));
  } else if (o.form === 'clown') {
    parts.push(fin([[-L * 0.45, 0], [-L * 0.75, 0.15], [-L * 0.7, 0], [-L * 0.75, -0.15]], c1));
    parts.push(fin([[L * 0.2, 0.12], [L * 0.05, 0.2], [-L * 0.35, 0.14], [-L * 0.4, 0.06]], c1));
    parts.push(fin([[-L * 0.1, -0.12], [-L * 0.25, -0.2], [-L * 0.4, -0.08]], c1));
  } else {
    parts.push(fin([[-L * 0.4, 0], [-L * 0.55, 0.05], [-L * 0.6, 0], [-L * 0.55, -0.05]], c2));
  }
  const mat = o.form === 'lancelet' ? glassy(0xffffff, 0.7) : lam(0xffffff, { vertexColors: true, side: THREE.DoubleSide });
  if (o.form === 'lancelet') (mat as THREE.MeshPhongMaterial).vertexColors = true;
  wiggle(mat, { amp: L * 0.12, freq: 6 / L, speed: o.form === 'betta' ? 4 : 7, mode: 'tail', len: L });
  const b = mesh(merge(parts), mat); g.add(b);
  if (o.form === 'lancelet') {
    const nm = lam('#E8A040'); wiggle(nm, { amp: L * 0.12, freq: 6 / L, speed: 7, mode: 'tail', len: L });
    const noto = mesh(lathe(() => 0.008, L * 0.92, 10, 5), nm, false); noto.position.y = 0.025; g.add(noto);
    const gill = new THREE.InstancedMesh(new THREE.BoxGeometry(0.005, 0.04, 0.008), lam('#B05050'), 10);
    for (let i = 0; i < 10; i++) setInst(gill, i, V(0.028, -0.005, L * 0.25 - i * 0.02), new THREE.Euler(0.3, 0, 0), 1);
    g.add(gill);
  } else {
    for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.025, 8, 6), lam('#111')); e.position.set(s * 0.055, 0.03, L * 0.36); g.add(e); }
  }
  return { group: g, size: L, update: t => { b.rotation.y = 0.05 * Math.sin(t * 2); } };
}

/** กบ */
export function frog(o: { color: string; belly?: string }): CModel {
  const g = new THREE.Group(); const m = lam(o.color), bm = lam(o.belly ?? '#E8E0B0');
  const body = mesh(new THREE.SphereGeometry(0.2, 14, 10), m); body.scale.set(1, 0.7, 1.25); body.position.set(0, 0.16, 0); body.rotation.x = -0.35; g.add(body);
  const belly = mesh(new THREE.SphereGeometry(0.18, 12, 8), bm); belly.scale.set(0.95, 0.55, 1.15); belly.position.set(0, 0.12, 0.02); belly.rotation.x = -0.35; g.add(belly);
  const head = mesh(new THREE.SphereGeometry(0.15, 12, 8), m); head.scale.set(1.15, 0.65, 1); head.position.set(0, 0.25, 0.2); g.add(head);
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(0.055, 10, 8), lam('#D8C040')); e.position.set(s * 0.09, 0.33, 0.24); g.add(e);
    const p = mesh(new THREE.SphereGeometry(0.03, 8, 6), lam('#111')); p.position.set(s * 0.11, 0.345, 0.275); g.add(p);
    g.add(mesh(merge([limb(V(s * 0.15, 0.12, -0.12), V(s * 0.3, 0.12, 0.02), 0.05, 0.04), limb(V(s * 0.3, 0.12, 0.02), V(s * 0.24, 0.02, -0.2), 0.04, 0.025), limb(V(s * 0.24, 0.02, -0.2), V(s * 0.32, 0.01, -0.02), 0.025, 0.02)]), m));
    g.add(mesh(merge([limb(V(s * 0.1, 0.12, 0.18), V(s * 0.15, 0.01, 0.3), 0.03, 0.02)]), m));
  }
  return { group: g, size: 0.45 };
}

/** นกเงือก */
export function bird(o: { color: string; beak?: string }): CModel {
  const g = new THREE.Group(); const m = lam(o.color), w = lam('#F2F0E8'), bk = lam(o.beak ?? '#F2C230');
  const body = mesh(new THREE.SphereGeometry(0.3, 14, 10), m); body.scale.set(0.9, 1, 1.4); body.position.set(0, 0.55, 0); body.rotation.x = 0.5; g.add(body);
  const belly = mesh(new THREE.SphereGeometry(0.22, 10, 8), w); belly.scale.set(0.85, 0.8, 1); belly.position.set(0, 0.42, -0.1); g.add(belly);
  const tail = mesh(new THREE.BoxGeometry(0.22, 0.04, 0.7), w); tail.position.set(0, 0.4, -0.6); tail.rotation.x = 0.5; g.add(tail);
  const band = mesh(new THREE.BoxGeometry(0.23, 0.05, 0.12), m); band.position.set(0, 0.32, -0.72); band.rotation.x = 0.5; g.add(band);
  const head = new THREE.Group(); head.position.set(0, 0.88, 0.32); g.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.15, 12, 8), m));
  const beak = mesh(new THREE.ConeGeometry(0.08, 0.55, 8), bk); beak.rotation.x = Math.PI / 2 + 0.35; beak.position.set(0, -0.06, 0.3); head.add(beak);
  const casque = mesh(new THREE.BoxGeometry(0.08, 0.1, 0.3), lam('#E8A020')); casque.position.set(0, 0.07, 0.2); casque.rotation.x = 0.2; head.add(casque);
  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.03, 6, 4), lam('#C83020')); e.position.set(s * 0.12, 0.03, 0.06); head.add(e); }
  for (const s of [-1, 1]) { const wing = mesh(new THREE.SphereGeometry(0.25, 10, 6), m); wing.scale.set(0.25, 0.8, 1.6); wing.position.set(s * 0.27, 0.58, -0.1); wing.rotation.x = 0.55; g.add(wing); }
  for (const s of [-1, 1]) g.add(mesh(limb(V(s * 0.1, 0.32, 0), V(s * 0.1, 0, 0.05), 0.025), lam('#444')));
  return { group: g, size: 1.1, update: t => { head.rotation.y = 0.4 * Math.sin(t * 0.7); head.rotation.x = 0.1 * Math.sin(t * 1.3); } };
}
