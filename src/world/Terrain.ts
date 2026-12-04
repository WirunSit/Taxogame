import * as THREE from 'three';

/** ภูมิประเทศแบบฟังก์ชัน: คำนวณความสูงได้ทุกจุด ไม่ต้อง raycast */
export type ZoneId = 'base' | 'A' | 'B' | 'C' | 'path';
interface Rect { x0: number; x1: number; z0: number; z1: number }
export const RECTS: Record<string, Rect> = {
  base: { x0: -24, x1: 24, z0: -24, z1: 24 },
  A: { x0: -55, x1: 55, z0: -148, z1: -44 },
  B: { x0: -145, x1: -58, z0: -36, z1: 36 },
  C: { x0: 56, x1: 205, z0: -75, z1: 75 },
  pathA: { x0: -5, x1: 5, z0: -46, z1: -22 },
  pathB: { x0: -60, x1: -22, z0: -5, z1: 5 },
  pathC: { x0: 22, x1: 58, z0: -5, z1: 5 },
};
const inR = (r: Rect, x: number, z: number, m = 0) => x >= r.x0 - m && x <= r.x1 + m && z >= r.z0 - m && z <= r.z1 + m;
export function walkable(x: number, z: number) { for (const k in RECTS) if (inR(RECTS[k], x, z)) return true; return false; }
export function zoneAt(x: number, z: number): ZoneId {
  if (inR(RECTS.base, x, z)) return 'base';
  if (inR(RECTS.A, x, z)) return 'A';
  if (inR(RECTS.B, x, z)) return 'B';
  if (inR(RECTS.C, x, z)) return 'C';
  return 'path';
}
export const ZONE_CENTER: Record<string, [number, number]> = { base: [0, 4], A: [0, -60], B: [-68, 0], C: [62, 0] };
export const ZONE_NAME: Record<string, string> = { base: 'ฐานสถานี', A: 'ป่าดิบชื้นไทรงาม', B: 'ลำธารและบึง', C: 'แนวปะการัง', path: 'ทางเดินไม้' };

const smooth = (a: number, b: number, t: number) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
export const streamX = (z: number) => -82 + 5 * Math.sin(z * 0.08);
export const POND = { x: -106, z: 10, r: 13 };
export const BASE_POND = { x: -7, z: -13, r: 3.6 };
export const WATER_B = -0.12;
export const WATER_BASE = -0.08;
export const SEA = 0;

export function seaFloor(x: number, z: number) {
  let f: number;
  if (x < 66) f = 0.25 + (-0.6 - 0.25) * (x - 56) / 10;
  else if (x < 100) f = -0.6 - (x - 66) * 0.12;
  else if (x < 150) f = -4.68 - (x - 100) * 0.14;
  else f = -11.68 - (x - 150) * 0.05;
  if (x > 70) f += 0.55 * Math.sin(x * 0.31) * Math.cos(z * 0.23) + 0.3 * Math.sin(z * 0.11 + x * 0.05);
  return f;
}

export function heightAt(x: number, z: number): number {
  let h = 0.3 * Math.sin(x * 0.11) * Math.cos(z * 0.13) + 0.18 * Math.sin(x * 0.27 + z * 0.21);
  // ป่า: เนินเตี้ยๆ
  if (z < -50) h += 0.6 * Math.sin(x * 0.05 + 1) * Math.sin(z * 0.06) * smooth(-50, -70, z);
  // ฐาน + ทางเดิน แบนราบ
  const bd = Math.hypot(x, z);
  h *= smooth(16, 26, bd);
  if (Math.abs(x) < 4 && z < -15 && z > -50) h *= 0.3;
  if (Math.abs(z) < 4 && Math.abs(x) > 15 && Math.abs(x) < 60) h *= 0.3;
  // บ่อเล็กหน้าฐาน
  const pd = Math.hypot(x - BASE_POND.x, z - BASE_POND.z);
  if (pd < BASE_POND.r) h = Math.min(h, -0.5 * (1 - (pd / BASE_POND.r) ** 2));
  // ลำธาร
  if (x < -58 && z > -40 && z < 40) {
    h = Math.max(h, 0.08); // พื้นนอกลำธารต้องอยู่เหนือน้ำ ไม่ให้เกิดแอ่งน้ำแปลกๆ
    const dx = Math.abs(x - streamX(z));
    if (dx < 5) h = Math.min(h, -0.85 * (1 - (dx / 5) ** 2) + 0.05);
    const d = Math.hypot(x - POND.x, z - POND.z);
    if (d < POND.r) h = Math.min(h, -1.05 * (1 - (d / POND.r) ** 2) + 0.05);
  }
  // ทะเล
  if (x > 50) {
    const t = smooth(50, 58, x);
    h = h * (1 - t) + seaFloor(Math.max(x, 56), z) * t;
  }
  return h;
}

/** พื้นผิวยืนได้ (ท่าเรือ, แท่นบนต้นไทร) */
export interface Platform { x0: number; x1: number; z0: number; z1: number; y: number }
export const FIG = { x: 0, z: -132 };
export const platforms: Platform[] = [
  { x0: 56, x1: 80, z0: -1.6, z1: 1.6, y: 0.55 },          // ท่าเรือ
];
export function initPlatforms() {
  platforms.push({ x0: FIG.x - 3.2, x1: FIG.x + 3.2, z0: FIG.z - 3.2, z1: FIG.z + 3.2, y: heightAt(FIG.x, FIG.z) + 9.0 }); // แท่นบนต้นไทรยักษ์
}
export function groundAt(x: number, z: number, y: number): number {
  let g = heightAt(x, z);
  for (const p of platforms) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && p.y <= y + 0.7 && p.y > g) g = p.y;
  return g;
}
export function waterLevelAt(x: number, z: number): number | null {
  if (x > 54) return SEA;
  if (x < -58 && z > -40 && z < 40) return WATER_B;
  if (Math.hypot(x - BASE_POND.x, z - BASE_POND.z) < BASE_POND.r) return WATER_BASE;
  return null;
}
export function isDeepWater(x: number, z: number) { return x > 60 && heightAt(x, z) < -1.4; }

export function buildTerrain(): { mesh: THREE.Mesh; uniforms: { uTime: { value: number } } } {
  const W = 400, D = 280, cx = 30, cz = -35, seg = 2.5;
  const g = new THREE.PlaneGeometry(W, D, Math.round(W / seg), Math.round(D / seg));
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const grass = new THREE.Color('#7fb24a'), forest = new THREE.Color('#4f8a35'), sand = new THREE.Color('#e3cf98'),
    deep = new THREE.Color('#c7b27a'), mud = new THREE.Color('#7a6a48'), plaza = new THREE.Color('#c9b98a');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + cx, z = pos.getZ(i) + cz;
    const h = heightAt(x, z); pos.setY(i, h); pos.setX(i, x); pos.setZ(i, z);
    const n = 0.06 * Math.sin(x * 1.7 + z * 1.3);
    if (x > 52) c.copy(sand).lerp(deep, Math.min(1, Math.max(0, -h / 12)));
    else if (h < -0.15) c.copy(mud);
    else if (z < -45) c.copy(forest);
    else c.copy(grass);
    const bd = Math.hypot(x, z);
    if (bd < 14 || (Math.abs(x) < 2.2 && z < -10 && z > -48) || (Math.abs(z) < 2.2 && Math.abs(x) > 10 && Math.abs(x) < 58)) c.lerp(plaza, 0.75);
    col[i * 3] = c.r + n; col[i * 3 + 1] = c.g + n; col[i * 3 + 2] = c.b + n;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const uniforms = { uTime: { value: 0 } };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWPos; uniform float uTime;
float caust(vec2 p){ float c=0.; vec2 q=p*0.35; for(int i=0;i<3;i++){ float t=uTime*(0.6+float(i)*0.2); q+=vec2(sin(q.y*1.7+t),cos(q.x*1.3-t)); c+=0.5/length(vec2(sin(q.x),cos(q.y))*3.0+0.6);} return pow(c*0.5,3.0);}`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
if (vWPos.y < -0.3 && vWPos.x > 58.0) { float k = clamp(-vWPos.y/3.0,0.,1.); gl_FragColor.rgb += caust(vWPos.xz)*0.35*k*vec3(0.55,0.9,1.0); }`);
  };
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  return { mesh, uniforms };
}
