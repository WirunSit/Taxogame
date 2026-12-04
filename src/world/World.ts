import * as THREE from 'three';
import { allPhyla, phyla } from '../core/data';
import { lam, mesh, limb, V, rng, merge, tint } from '../creatures/procedural/kit';
import { buildTerrain, heightAt, walkable, initPlatforms, RECTS, streamX, POND, BASE_POND, WATER_B, WATER_BASE, FIG, zoneAt } from './Terrain';
import { waterPlane } from './Water';
import { TreeOfLife } from './TreeOfLife';
import { textSprite } from './labels';
import { MAT, rock, tent, cabinet, person, microscope } from './props';
import { settings } from '../core/settings';

export interface Interactable { id: string; kind: 'tent' | 'station' | 'npc' | 'ladder' | 'board' | 'cabinet' | 'vent'; pos: THREE.Vector3; label: string; data?: any; radius?: number }
export interface Collider { x: number; z: number; r: number }

export const TENTS = {
  base: { pos: V(14, 0, 9), name: 'แล็บใหญ่' },
  A: { pos: V(10, 0, -50), name: 'เต็นท์แล็บสนาม #1' },
  B: { pos: V(-64, 0, 16), name: 'เต็นท์แล็บสนาม #2' },
};
export const STATIONS: Record<string, { pos: THREE.Vector3; name: string }> = {
  soil: { pos: V(5, 0, -105), name: 'จุดเก็บตัวอย่างดิน' },
  roots: { pos: V(-28, 0, -85), name: 'แปลงพืชรากปม' },
  pond: { pos: V(-92, 0, 12), name: 'กล้องจุลทรรศน์ริมบึง' },
};
export const VENTS = [V(130, 0, 0), V(155, 0, 12), V(104, 0, -30), V(148, 0, 26)];

export class World {
  scene: THREE.Scene;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  tree = new TreeOfLife();
  interactables: Interactable[] = [];
  colliders: Collider[] = [];
  cabinets: Record<string, THREE.Group> = {};
  terrainU: { uTime: { value: number } };
  bubbles!: THREE.InstancedMesh;
  private bubbleData: { base: THREE.Vector3; t: number; s: number }[] = [];
  npcs: { obj: THREE.Object3D; id: string }[] = [];
  boardTex!: { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture };
  sky!: THREE.Mesh;

  constructor(scene: THREE.Scene, reserved: [number, number][]) {
    this.scene = scene;
    initPlatforms();
    // แสง
    this.hemi = new THREE.HemisphereLight('#cfe9ff', '#5a6a3a', 1.4); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff4dc', 2.2);
    this.sun.position.set(40, 80, 30); this.sun.castShadow = !settings.low;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera; sc.left = sc.bottom = -40; sc.right = sc.top = 40; sc.near = 1; sc.far = 200; this.sun.shadow.bias = -0.0008;
    scene.add(this.sun, this.sun.target);
    // ท้องฟ้า
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color('#5aa8e8') }, bot: { value: new THREE.Color('#e6f4f8') } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ gl_FragColor = vec4(mix(bot, top, smoothstep(-0.05,0.5,vP.y)),1.0);}',
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(150, 24, 12), skyMat); this.sky.renderOrder = -1; this.sky.frustumCulled = false; scene.add(this.sky); // วาดก่อนทุกอย่าง จึงเล็กกว่าระยะกล้องได้
    // พื้น + น้ำ
    const t = buildTerrain(); scene.add(t.mesh); this.terrainU = t.uniforms;
    const sea = waterPlane(320, 320, '#2fb3c8', 0.62, 80); sea.position.set(54 + 160, 0, 0); scene.add(sea);
    const stream = waterPlane(90, 84, '#5fb0a8', 0.6, 40, 0.2); stream.position.set(-101, WATER_B, 0); scene.add(stream);
    const pond = waterPlane(BASE_POND.r * 2.1, 0, '#6fbab0', 0.6, 8, 0.15, true); pond.position.set(BASE_POND.x, WATER_BASE, BASE_POND.z); scene.add(pond);

    this.buildBase();
    this.buildForest(reserved);
    this.buildStream(reserved);
    this.buildReef(reserved);
    this.buildBorders();
    this.buildSigns();
  }

  private addCol(x: number, z: number, r: number) { this.colliders.push({ x, z, r }); }

  private buildBase() {
    const s = this.scene;
    s.add(this.tree.group); this.addCol(0, 0, 2.2);
    // ตู้ไฟลัมเรียงเป็นวงรอบต้นไม้
    phyla.forEach((p, i) => {
      const a = (i / phyla.length) * Math.PI * 2 + Math.PI / 2; const x = Math.cos(a) * 10.5, z = Math.sin(a) * 10.5;
      const c = cabinet(p.color); c.position.set(x, 0, z); c.lookAt(0, 0, 0); s.add(c); this.cabinets[p.id] = c;
      const lab = textSprite(`${p.icon} ${p.id}\n${p.th}`, { size: 0.32, bg: 'rgba(0,0,0,0.55)' }); lab.position.set(x, 2.9, z); s.add(lab);
      this.addCol(x, z, 1.1);
      this.interactables.push({ id: 'cab_' + p.id, kind: 'cabinet', pos: V(x, 0, z), label: `ตู้ ${p.th}`, data: p.id, radius: 2.2 });
    });
    // เต็นท์แล็บ
    for (const [k, tt] of Object.entries(TENTS)) {
      const big = k === 'base';
      const te = tent(big ? '#B5483A' : '#2F7D6B', big ? 7 : 5, big ? 6 : 5, big ? 4 : 3.2); te.position.copy(tt.pos); te.position.y = heightAt(tt.pos.x, tt.pos.z);
      te.rotation.y = k === 'A' ? Math.PI * 0.75 : k === 'B' ? Math.PI * 0.5 : -Math.PI * 0.5; s.add(te);
      this.addCol(tt.pos.x, tt.pos.z, big ? 3.6 : 2.8);
      const lab = textSprite('🧪 ' + tt.name, { size: 0.45, bg: 'rgba(20,60,50,0.75)' }); lab.position.set(tt.pos.x, te.position.y + (big ? 5.6 : 4.6), tt.pos.z); s.add(lab);
      this.interactables.push({ id: 'tent_' + k, kind: 'tent', pos: tt.pos.clone(), label: 'เข้าแล็บ', data: k, radius: big ? 5.5 : 4.5 });
    }
    // NPC
    const lin = person({ shirt: '#4A7AB0', hair: '#2A1A10', coat: true, pants: '#333' }); lin.position.set(5, 0, 7); lin.rotation.y = 2.6; s.add(lin);
    this.npcs.push({ obj: lin, id: 'lin' }); this.addCol(5, 7, 0.5);
    this.interactables.push({ id: 'npc_lin', kind: 'npc', pos: V(5, 0, 7), label: 'คุยกับ ดร.ลิน', data: 'lin', radius: 3 });
    const pian = person({ shirt: '#C0603A', hair: '#888', pants: '#2A4A2A', hat: '#D9B66A' }); pian.position.set(-68, heightAt(-68, -8), -8); pian.rotation.y = -1.2; s.add(pian);
    this.npcs.push({ obj: pian, id: 'pian' }); this.addCol(-68, -8, 0.5);
    this.interactables.push({ id: 'npc_pian', kind: 'npc', pos: V(-68, 0, -8), label: 'คุยกับ ป้าเพียร', data: 'pian', radius: 3 });
    const pho = person({ shirt: '#E8C040', hair: '#1A1A1A', pants: '#3A3A5A', hat: '#2A2A2A' }); pho.position.set(55, heightAt(55, 4), 4); pho.rotation.y = 1.6; s.add(pho);
    const cam = mesh(new THREE.BoxGeometry(0.25, 0.18, 0.15), lam('#222')); cam.position.set(0, 1.45, 0.3); pho.add(cam);
    this.npcs.push({ obj: pho, id: 'photo' }); this.addCol(55, 4, 0.5);
    this.interactables.push({ id: 'npc_photo', kind: 'npc', pos: V(55, 0, 4), label: 'คุยกับ พี่ช่างภาพ', data: 'photo', radius: 3 });
    // กระดานคะแนน
    const bc = document.createElement('canvas'); bc.width = 512; bc.height = 384; const tex = new THREE.CanvasTexture(bc); tex.colorSpace = THREE.SRGBColorSpace;
    this.boardTex = { canvas: bc, tex };
    const board = new THREE.Group(); board.position.set(-14, 0, 9); board.rotation.y = 2.2;
    board.add(mesh(new THREE.BoxGeometry(4.2, 3.2, 0.15), MAT.wood).translateY(2.6));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), new THREE.MeshBasicMaterial({ map: tex })); face.position.set(0, 2.6, 0.08); board.add(face);
    for (const x of [-1.8, 1.8]) board.add(mesh(limb(V(x, 0, 0), V(x, 1.1, 0), 0.1), MAT.wood));
    s.add(board); this.addCol(-14, 9, 1.8);
    this.interactables.push({ id: 'board', kind: 'board', pos: V(-14, 0, 9), label: 'ดูตารางอันดับ', radius: 3.5 });
    // รั้ว + โคมไฟ
    const R = rng(42);
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2; if ([0, 0.25, 0.5, 0.75].some(q => Math.abs(((a / (Math.PI * 2)) - q + 1) % 1) < 0.04 || Math.abs(((a / (Math.PI * 2)) - q - 1) % 1) < 0.04)) continue;
      const x = Math.cos(a) * 21, z = Math.sin(a) * 21;
      s.add(mesh(limb(V(x, 0, z), V(x, 1, z), 0.08), MAT.wood));
      const b = Math.cos(a + Math.PI / 13 * 2) * 21, c = Math.sin(a + Math.PI / 13 * 2) * 21;
      if (i % 1 === 0) s.add(mesh(limb(V(x, 0.8, z), V(b, 0.8, c), 0.05), MAT.wood));
    }
    for (let i = 0; i < 10; i++) { const r = rock(0.4 + R() * 0.4, i); const a = R() * 6.28; r.position.set(Math.cos(a) * (15 + R() * 4), 0.1, Math.sin(a) * (15 + R() * 4)); s.add(r); }
    // ท่าเรือ
    const dock = new THREE.Group();
    for (let x = 56; x < 80; x += 0.5) { const p = mesh(new THREE.BoxGeometry(0.45, 0.1, 3.2), MAT.plank); p.position.set(x + 0.25, 0.5, 0); dock.add(p); }
    for (let x = 58; x <= 80; x += 4) for (const z of [-1.5, 1.5]) dock.add(mesh(limb(V(x, heightAt(x, z) - 0.5, z), V(x, 0.9, z), 0.1), MAT.wood));
    s.add(dock);
    const buoy = mesh(new THREE.SphereGeometry(0.4, 10, 8), lam('#E84A3A')); buoy.position.set(110, 0.1, 0); s.add(buoy); buoy.userData.buoy = true;
  }

  private scatter(rect: { x0: number; x1: number; z0: number; z1: number }, n: number, seed: number, ok: (x: number, z: number) => boolean) {
    const R = rng(seed); const out: [number, number][] = [];
    for (let i = 0, tries = 0; i < n && tries < n * 20; tries++) {
      const x = rect.x0 + R() * (rect.x1 - rect.x0), z = rect.z0 + R() * (rect.z1 - rect.z0);
      if (ok(x, z)) { out.push([x, z]); i++; }
    }
    return out;
  }

  /** ต้นไม้แบ่งเป็นช่อง 70 ม. ให้ frustum culling ตัดช่องที่อยู่นอกจอทิ้งได้ (ลดสามเหลี่ยมบนจอ) */
  private trees(points: [number, number][], kind: 'jungle' | 'palm' | 'round', seed: number, collide = true) {
    const cells = new Map<string, [number, number][]>();
    for (const p of points) { const k = `${Math.floor(p[0] / 70)},${Math.floor(p[1] / 70)}`; let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(p); }
    let i = 0; for (const c of cells.values()) this.treeChunk(c, kind, seed + 97 * i++, collide);
  }
  private treeChunk(points: [number, number][], kind: 'jungle' | 'palm' | 'round', seed: number, collide: boolean) {
    if (!points.length) return;
    const R = rng(seed); const n = points.length;
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.45, 1, 7).translate(0, 0.5, 0), MAT.bark, n);
    const crownGeo = kind === 'palm' ? new THREE.ConeGeometry(2.4, 1.2, 7).translate(0, 0, 0) : new THREE.IcosahedronGeometry(1, 1);
    const crown = new THREE.InstancedMesh(crownGeo, lam('#ffffff'), n);
    const crown2 = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), lam('#ffffff'), n);
    const d = new THREE.Object3D(); const col = new THREE.Color();
    points.forEach(([x, z], i) => {
      const h = kind === 'palm' ? 6 + R() * 3 : 5 + R() * 6; const y = heightAt(x, z);
      d.position.set(x, y - 0.2, z); d.rotation.set(0, R() * 6, kind === 'palm' ? (R() - 0.5) * 0.3 : 0); d.scale.set(1 + R() * 0.4, h, 1 + R() * 0.4); d.updateMatrix(); trunk.setMatrixAt(i, d.matrix);
      const cr = kind === 'palm' ? 1 : 2.2 + R() * 1.8;
      d.position.set(x, y + h + (kind === 'palm' ? -0.2 : cr * 0.4), z); d.rotation.set(0, R() * 6, 0); d.scale.set(cr, kind === 'palm' ? 1 : cr * 0.85, cr); d.updateMatrix(); crown.setMatrixAt(i, d.matrix);
      col.setHSL(0.27 + R() * 0.08, 0.5, kind === 'jungle' ? 0.25 + R() * 0.1 : 0.35 + R() * 0.1); crown.setColorAt(i, col);
      d.position.set(x + (R() - 0.5) * 2, y + h * 0.75, z + (R() - 0.5) * 2); d.scale.setScalar(cr * 0.7); d.updateMatrix(); crown2.setMatrixAt(i, d.matrix);
      col.offsetHSL(0.02, 0, 0.05); crown2.setColorAt(i, col);
      if (collide) this.addCol(x, z, 0.6);
    });
    for (const m of [trunk, crown, crown2]) { m.castShadow = !settings.low; m.receiveShadow = false; m.computeBoundingSphere(); this.scene.add(m); }
    if (kind === 'palm') crown2.visible = false;
  }

  private farFrom(reserved: [number, number][], x: number, z: number, d: number) { return reserved.every(([a, b]) => Math.hypot(a - x, b - z) > d); }

  private buildForest(reserved: [number, number][]) {
    const A = RECTS.A;
    const ok = (x: number, z: number) => this.farFrom(reserved, x, z, 4.5) && Math.abs(x) > 4 && Math.hypot(x - TENTS.A.pos.x, z - TENTS.A.pos.z) > 6
      && Math.hypot(x - FIG.x, z - FIG.z) > 8 && !this.onLoop(x, z);
    this.trees(this.scatter(A, settings.low ? 110 : 190, 7, ok), 'jungle', 8);
    this.trees(this.scatter({ x0: -22, x1: 22, z0: -40, z1: -24 }, 14, 9, (x, z) => Math.abs(x) > 5), 'round', 10);
    // พุ่มไม้ เฟิร์น
    const pts = this.scatter(A, settings.low ? 120 : 320, 11, (x, z) => this.farFrom(reserved, x, z, 2.5) && Math.abs(x) > 2.5 && !this.onLoop(x, z));
    const fern = new THREE.InstancedMesh(new THREE.ConeGeometry(0.6, 0.9, 5).translate(0, 0.45, 0), lam('#ffffff'), pts.length);
    const d = new THREE.Object3D(); const c = new THREE.Color(); const R = rng(3);
    pts.forEach(([x, z], i) => { d.position.set(x, heightAt(x, z), z); d.rotation.set(0, R() * 6, 0); d.scale.setScalar(0.6 + R() * 1.2); d.updateMatrix(); fern.setMatrixAt(i, d.matrix); c.setHSL(0.25 + R() * 0.1, 0.55, 0.3 + R() * 0.12); fern.setColorAt(i, c); });
    this.scene.add(fern);
    // ต้นไทรยักษ์ + บันได
    this.addCol(FIG.x, FIG.z - 4, 2.4);
    this.interactables.push({ id: 'ladder', kind: 'ladder', pos: V(FIG.x, 0, FIG.z + 4.2), label: 'ปีนบันไดขึ้นต้นไทร', radius: 2.2 });
    // จุดเก็บตัวอย่าง
    this.buildStation('soil'); this.buildStation('roots');
  }
  /** ทางเดินหลักแบบวงรอบในป่า */
  private onLoop(x: number, z: number) {
    const dx = x / 32, dz = (z + 95) / 38; const r = Math.hypot(dx, dz); return Math.abs(r - 1) < 0.08;
  }

  private buildStation(id: string) {
    const st = STATIONS[id]; const y = heightAt(st.pos.x, st.pos.z); const g = new THREE.Group(); g.position.set(st.pos.x, y, st.pos.z);
    const table = mesh(new THREE.BoxGeometry(1.4, 0.08, 0.8), MAT.wood); table.position.y = 0.85; g.add(table);
    for (const [a, b] of [[-0.6, -0.3], [0.6, -0.3], [-0.6, 0.3], [0.6, 0.3]]) g.add(mesh(limb(V(a, 0, b), V(a, 0.85, b), 0.04), MAT.wood));
    g.add(microscope(V(0.3, 0.89, 0)));
    if (id === 'soil') { const pile = mesh(new THREE.SphereGeometry(0.8, 8, 6), MAT.soil); pile.scale.y = 0.45; pile.position.set(-1.4, 0, 0.6); g.add(pile); const sh = mesh(limb(V(-1.3, 0.2, 0.5), V(-1.0, 1.0, 0.3), 0.03), MAT.metal); g.add(sh); }
    if (id === 'roots') for (let i = 0; i < 6; i++) { const p = new THREE.Group(); p.position.set(-1.6 + (i % 3) * 0.6, 0, 0.8 + Math.floor(i / 3) * 0.6); p.add(mesh(limb(V(0, 0, 0), V(0, 0.6, 0), 0.03), MAT.leaf)); const lf = mesh(new THREE.IcosahedronGeometry(0.25, 0), MAT.leaf2); lf.position.y = 0.6; p.add(lf); const knot = mesh(new THREE.SphereGeometry(0.09, 6, 4), lam('#C8A070')); knot.position.y = 0.04; p.add(knot); g.add(p); }
    if (id === 'pond') { const b = mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.4, 10), lam('#3A7AC0')); b.position.set(-0.4, 1.09, 0.1); g.add(b); }
    this.scene.add(g); this.addCol(st.pos.x, st.pos.z, 1);
    const lab = textSprite('🔬 ' + st.name, { size: 0.36, bg: 'rgba(30,40,70,0.7)' }); lab.position.set(st.pos.x, y + 2.3, st.pos.z); this.scene.add(lab);
    this.interactables.push({ id: 'st_' + id, kind: 'station', pos: st.pos.clone(), label: 'ส่องกล้องจุลทรรศน์', data: id, radius: 2.6 });
  }

  private buildStream(reserved: [number, number][]) {
    const B = RECTS.B;
    this.trees(this.scatter(B, settings.low ? 40 : 70, 21, (x, z) => Math.abs(x - streamX(z)) > 9 && Math.hypot(x - POND.x, z - POND.z) > POND.r + 4 && this.farFrom(reserved, x, z, 5)
      && Math.hypot(x - TENTS.B.pos.x, z - TENTS.B.pos.z) > 6 && Math.abs(z) > 4 && Math.hypot(x + 68, z + 8) > 4 && Math.hypot(x - STATIONS.pond.pos.x, z - STATIONS.pond.pos.z) > 4), 'round', 22);
    const R = rng(23);
    for (let i = 0; i < 40; i++) { const z = B.z0 + R() * (B.z1 - B.z0); const x = streamX(z) + (R() - 0.5) * 9; if (!this.farFrom(reserved, x, z, 2)) continue; const r = rock(0.3 + R() * 0.5, 100 + i); r.position.set(x, heightAt(x, z) + 0.05, z); this.scene.add(r); }
    // กก
    const reedPts = this.scatter(B, 260, 24, (x, z) => { const h = heightAt(x, z); return h > -0.35 && h < 0.1 && this.farFrom(reserved, x, z, 1.5); });
    const reed = new THREE.InstancedMesh(new THREE.ConeGeometry(0.04, 1.4, 3).translate(0, 0.7, 0), lam('#7A9A3A'), reedPts.length);
    const d = new THREE.Object3D();
    reedPts.forEach(([x, z], i) => { d.position.set(x, heightAt(x, z), z); d.rotation.set((R() - 0.5) * 0.3, 0, (R() - 0.5) * 0.3); d.scale.setScalar(0.6 + R()); d.updateMatrix(); reed.setMatrixAt(i, d.matrix); });
    this.scene.add(reed);
    // ใบบัว
    for (let i = 0; i < 18; i++) { const a = R() * 6.28, r = R() * (POND.r - 2); const p = mesh(new THREE.CircleGeometry(0.4 + R() * 0.4, 9, 0.3, Math.PI * 1.85), lam('#4E9A3A', { side: THREE.DoubleSide }), false); p.rotation.x = -Math.PI / 2; p.rotation.z = R() * 6; p.position.set(POND.x + Math.cos(a) * r, WATER_B + 0.02, POND.z + Math.sin(a) * r); this.scene.add(p); }
    // สะพานไม้ข้ามลำธาร
    for (let x = -88; x < -74; x += 0.5) { const p = mesh(new THREE.BoxGeometry(0.45, 0.1, 2.4), MAT.plank); p.position.set(x, 0.15 + 0.25 * Math.sin((x + 88) / 14 * Math.PI), streamX(0) * 0 + 0); this.scene.add(p); }
    this.buildStation('pond');
  }

  private buildReef(reserved: [number, number][]) {
    const C = { x0: 70, x1: 200, z0: -72, z1: 72 };
    const R = rng(31);
    const ok = (x: number, z: number) => this.farFrom(reserved, x, z, 3) && Math.abs(z) > 3.5;
    const shapes = [new THREE.ConeGeometry(0.25, 1.4, 5).translate(0, 0.7, 0), new THREE.CylinderGeometry(0.9, 0.2, 0.5, 8).translate(0, 0.6, 0), new THREE.IcosahedronGeometry(0.7, 1)];
    const palette = ['#E8735A', '#F2A65A', '#C25A9A', '#5AC2B0', '#E8D05A', '#9A6AD8', '#F28AA0'];
    shapes.forEach((geo, k) => {
      const pts = this.scatter(C, settings.low ? 80 : 170, 40 + k, ok);
      const im = new THREE.InstancedMesh(geo, lam('#ffffff'), pts.length * (k === 0 ? 3 : 1)); const d = new THREE.Object3D(); const c = new THREE.Color(); let n = 0;
      pts.forEach(([x, z]) => {
        const y = heightAt(x, z); const col = palette[Math.floor(R() * palette.length)];
        const reps = k === 0 ? 3 : 1;
        for (let j = 0; j < reps; j++) { d.position.set(x + (R() - 0.5) * 0.8, y, z + (R() - 0.5) * 0.8); d.rotation.set((R() - 0.5) * 0.8, R() * 6, (R() - 0.5) * 0.8); d.scale.setScalar(0.6 + R() * 1.1); if (k === 2) d.scale.y *= 0.6; d.updateMatrix(); im.setMatrixAt(n, d.matrix); c.set(col); im.setColorAt(n++, c); }
      });
      this.scene.add(im);
    });
    const rocks = this.scatter(C, 60, 50, ok);
    rocks.forEach(([x, z], i) => { const r = rock(0.8 + R() * 1.6, 300 + i, i % 2 ? MAT.rock : MAT.darkRock); r.position.set(x, heightAt(x, z), z); this.scene.add(r); });
    const grassPts = this.scatter({ x0: 70, x1: 130, z0: -70, z1: 70 }, settings.low ? 200 : 500, 51, ok);
    const sg = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 1).translate(0, 0.5, 0), lam('#4A9A4A', { side: THREE.DoubleSide }), grassPts.length);
    const d = new THREE.Object3D();
    grassPts.forEach(([x, z], i) => { d.position.set(x, heightAt(x, z), z); d.rotation.set(0, R() * 6, (R() - 0.5) * 0.4); d.scale.set(1, 0.5 + R(), 1); d.updateMatrix(); sg.setMatrixAt(i, d.matrix); });
    this.scene.add(sg);
    // ปะการังตกแต่งชายหาด + ต้นมะพร้าว
    this.trees(this.scatter({ x0: 40, x1: 58, z0: -40, z1: 40 }, 16, 60, (x, z) => Math.abs(z) > 6 && Math.hypot(x - 55, z - 4) > 4), 'palm', 61);
    // ปล่องฟองอากาศ
    VENTS.forEach((v, i) => {
      v.y = heightAt(v.x, v.z); const ring = mesh(new THREE.TorusGeometry(0.5, 0.18, 6, 12), MAT.darkRock); ring.rotation.x = Math.PI / 2; ring.position.copy(v); this.scene.add(ring);
      this.interactables.push({ id: 'vent' + i, kind: 'vent', pos: v.clone(), label: 'ฟองอากาศ', radius: 2.5 });
      for (let k = 0; k < 14; k++) this.bubbleData.push({ base: v, t: R() * 5, s: 0.08 + R() * 0.12 });
    });
    this.bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshPhongMaterial({ color: '#e8fbff', transparent: true, opacity: 0.6, shininess: 120 }), this.bubbleData.length);
    this.scene.add(this.bubbles);
  }

  /** ต้นไม้หนาแน่นรอบขอบพื้นที่เดินได้ (ไม่ให้หลงออกนอกแมพ) */
  private buildBorders() {
    const pts: [number, number][] = [];
    for (let x = -165; x <= 60; x += 5.5) for (let z = -165; z <= 60; z += 5.5) {
      const jx = x + Math.sin(z * 1.3) * 1.8, jz = z + Math.cos(x * 1.7) * 1.8;
      if (walkable(jx, jz)) continue;
      let near = false; for (const [dx, dz] of [[6, 0], [-6, 0], [0, 6], [0, -6], [10, 0], [-10, 0], [0, 10], [0, -10]]) if (walkable(jx + dx, jz + dz)) near = true;
      if (near && heightAt(jx, jz) > -0.2 && jx < 54) pts.push([jx, jz]);
    }
    this.trees(pts, 'jungle', 77, false);
  }

  private buildSigns() {
    const sign = (x: number, z: number, text: string, rot: number) => {
      const g = new THREE.Group(); g.position.set(x, heightAt(x, z), z); g.rotation.y = rot;
      g.add(mesh(limb(V(0, 0, 0), V(0, 2.2, 0), 0.08), MAT.wood));
      const s = textSprite(text, { size: 0.38, bg: 'rgba(90,60,30,0.9)' }); s.position.y = 2.6; g.add(s); this.scene.add(g);
    };
    sign(3.5, -20, '⬆ 🌳 ป่าดิบชื้น', 0); sign(-20, 3.5, '⬅ 🏞️ ลำธาร-บึง', 0); sign(20, 3.5, '➡ 🐠 แนวปะการัง', 0);
    sign(3.5, -46, '🌳 โซน A ป่าดิบชื้นไทรงาม', 0); sign(-60, 4, '🏞️ โซน B ลำธารและบึง', 0); sign(54, -4, '🐠 โซน C แนวปะการัง\nดำน้ำ: Space ขึ้น / Shift ลง', 0);
  }

  drawBoard(rows: { nick: string; xp: number; stars: number }[], title = 'ตารางอันดับห้อง') {
    const { canvas: c, tex } = this.boardTex; const x = c.getContext('2d')!;
    x.fillStyle = '#20402c'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#ffe08a'; x.font = '600 34px Kanit, sans-serif'; x.textAlign = 'center'; x.fillText('🏆 ' + title, 256, 46);
    x.font = '26px Sarabun, sans-serif'; x.textAlign = 'left';
    if (!rows.length) { x.fillStyle = '#cfe'; x.fillText('ยังไม่มีคะแนน — มาเป็นคนแรกกัน!', 40, 120); }
    rows.slice(0, 8).forEach((r, i) => { x.fillStyle = i === 0 ? '#FFD54A' : '#fff'; x.fillText(`${i + 1}. ${r.nick}`, 30, 100 + i * 36); x.textAlign = 'right'; x.fillText(`${'⭐'.repeat(r.stars)} ${r.xp.toLocaleString()}`, 490, 100 + i * 36); x.textAlign = 'left'; });
    tex.needsUpdate = true;
  }

  update(t: number, dt: number, player: THREE.Vector3) {
    this.terrainU.uTime.value = t; this.tree.update(t);
    // เงาตามผู้เล่น
    this.sun.position.set(player.x + 30, player.y + 70, player.z + 25); this.sun.target.position.copy(player);
    this.sky.position.copy(player);
    // ฟองอากาศ (คำนวณเฉพาะเมื่ออยู่ใกล้ทะเล)
    if (player.x > 50) {
      this.bubbleData.forEach((b, i) => {
        b.t += dt; const h = (b.t * 1.2) % Math.max(1, -b.base.y); const y = b.base.y + h;
        const d = new THREE.Object3D(); d.position.set(b.base.x + Math.sin(b.t * 3 + i) * 0.2, y, b.base.z + Math.cos(b.t * 2 + i) * 0.2); d.scale.setScalar(b.s); d.updateMatrix(); this.bubbles.setMatrixAt(i, d.matrix);
      });
      this.bubbles.instanceMatrix.needsUpdate = true;
    }
    this.npcs.forEach((n, i) => { n.obj.position.y = heightAt(n.obj.position.x, n.obj.position.z) + 0.02 * Math.sin(t * 2 + i); });
  }

  /** วางของในตู้ไฟลัมเมื่อจำแนกสำเร็จ */
  addToCabinet(phylumId: string, obj: THREE.Object3D, index: number) {
    const c = this.cabinets[phylumId]; if (!c) return;
    obj.position.set(-0.5 + (index % 3) * 0.5, 1.05, 0); c.add(obj);
  }
}
export { zoneAt, allPhyla };
