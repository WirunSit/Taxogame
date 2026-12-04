import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const TIME = { value: 0 };
export interface CModel { group: THREE.Group; update?: (t: number, dt: number) => void; size: number; retract?: (k: number) => void }

export const lam = (color: THREE.ColorRepresentation, o: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
export const std = (color: THREE.ColorRepresentation, rough = 0.5, metal = 0.1, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, flatShading: true, ...o });
export const glassy = (color: THREE.ColorRepresentation, opacity = 0.55) =>
  new THREE.MeshPhongMaterial({ color, transparent: true, opacity, shininess: 80, side: THREE.DoubleSide, depthWrite: false, flatShading: true });

export function mesh(g: THREE.BufferGeometry, m: THREE.Material, shadow = true) {
  const x = new THREE.Mesh(g, m); x.castShadow = shadow; return x;
}
export function merge(gs: THREE.BufferGeometry[]) {
  const norm = gs.map(g => { const n = g.index ? g.toNonIndexed() : g; if (!n.attributes.color) colorize(n, () => new THREE.Color(1, 1, 1)); n.deleteAttribute('uv'); return n; });
  return mergeGeometries(norm)!;
}
/** ลำตัวทรงหมุนรอบแกน Z: s=0 หาง, s=1 หัว (+Z) */
export function lathe(profile: (s: number) => number, length: number, nS = 32, nR = 10) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= nS; i++) { const s = i / nS; pts.push(new THREE.Vector2(Math.max(0.0001, profile(s)), (s - 0.5) * length)); }
  const g = new THREE.LatheGeometry(pts, nR);
  g.rotateX(Math.PI / 2);
  return g;
}
export function colorize(g: THREE.BufferGeometry, fn: (x: number, y: number, z: number) => THREE.Color) {
  const p = g.attributes.position; const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = fn(p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
export function tint(g: THREE.BufferGeometry, color: THREE.ColorRepresentation) { const c = new THREE.Color(color); return colorize(g, () => c); }
export function displace(g: THREE.BufferGeometry, fn: (v: THREE.Vector3) => number) {
  const p = g.attributes.position; const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(); v.addScaledVector(n, fn(v)); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}

/** shader บิดตัวเป็นคลื่นตามแกน Z (ใช้กับหนอน ปลา หนอนตัวแบน) */
export function wiggle(m: THREE.Material, o: { amp: number; freq: number; speed: number; axis?: 'x' | 'y'; mode?: 'uniform' | 'tail' | 'edge'; len?: number; width?: number }) {
  const u = { wAmp: { value: o.amp }, wFreq: { value: o.freq }, wSpeed: { value: o.speed }, wLen: { value: o.len ?? 1 }, wWid: { value: o.width ?? 1 } };
  const axis = o.axis ?? 'x', mode = o.mode ?? 'uniform';
  const weight = mode === 'tail' ? 'clamp((wLen*0.25 - transformed.z)/wLen, 0.0, 1.0)' : mode === 'edge' ? 'clamp(abs(transformed.x)/wWid, 0.0, 1.0)' : '1.0';
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = TIME; Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, wAmp, wFreq, wSpeed, wLen, wWid;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat wk = ${weight};\ntransformed.${axis} += wAmp * wk * sin(transformed.z * wFreq - uT * wSpeed);`);
  };
  m.customProgramCacheKey = () => `wig-${axis}-${mode}`;
  return u;
}

const dummy = new THREE.Object3D();
export function setInst(im: THREE.InstancedMesh, i: number, p: THREE.Vector3Like, r: THREE.Euler | null, s: THREE.Vector3Like | number) {
  dummy.position.set(p.x, p.y, p.z);
  if (r) dummy.rotation.copy(r); else dummy.rotation.set(0, 0, 0);
  if (typeof s === 'number') dummy.scale.setScalar(s); else dummy.scale.set(s.x, s.y, s.z);
  dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
}
export function lookInst(im: THREE.InstancedMesh, i: number, p: THREE.Vector3, target: THREE.Vector3, s: THREE.Vector3Like) {
  dummy.position.copy(p); dummy.lookAt(target); dummy.scale.set(s.x, s.y, s.z); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
}
/** ทรงกระบอกจาก a ไป b (ใช้ทำขา หนวด) */
export function limb(a: THREE.Vector3, b: THREE.Vector3, r1: number, r2 = r1, seg = 5) {
  const len = a.distanceTo(b); const g = new THREE.CylinderGeometry(r2, r1, len, seg, 1);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(q); g.translate(a.x, a.y, a.z); return g;
}
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
