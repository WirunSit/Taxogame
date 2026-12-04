import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const DEFAULT_OBC = THREE.Material.prototype.onBeforeCompile;
const CELL = 60; // แบ่งเป็นช่อง 60 ม. เพื่อให้ frustum culling ยังทำงาน

/** วัสดุที่หน้าตาเหมือนกันถือเป็นวัสดุเดียวกัน (ของหลายชิ้นสร้างวัสดุใหม่ทุกครั้ง) */
function matKey(m: THREE.Material) {
  const a = m as THREE.MeshStandardMaterial & THREE.MeshPhongMaterial;
  return [m.type, a.color?.getHexString(), a.emissive?.getHexString(), m.opacity, m.transparent, m.side, m.vertexColors, a.flatShading, a.roughness, a.metalness, a.shininess, m.depthWrite, m.alphaTest].join('/');
}

/**
 * รวม mesh ฉากที่ไม่ขยับ (หิน ไม้กระดาน เสา ใบบัว เต็นท์ ป้าย ฯลฯ) เป็น mesh เดียวต่อวัสดุต่อช่อง
 * ลด draw call จากหลายร้อยเหลือไม่กี่สิบ — ข้ามของที่ขยับ/เปลี่ยนวัสดุได้ผ่าน `skip`
 */
export function bakeStatic(scene: THREE.Scene, skip: Set<THREE.Object3D>) {
  scene.updateMatrixWorld(true);
  const buckets = new Map<string, { mat: THREE.Material; meshes: THREE.Mesh[] }>();
  const visit = (o: THREE.Object3D) => {
    if (skip.has(o) || o.userData.dynamic || !o.visible) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(m.material)) {
      const mat = m.material as THREE.MeshStandardMaterial;
      if (!mat.map && mat.onBeforeCompile === DEFAULT_OBC && m.geometry.attributes.normal) {
        const p = new THREE.Vector3().setFromMatrixPosition(m.matrixWorld);
        const g = m.geometry; const attrs = Object.keys(g.attributes).filter(k => k !== 'uv' && k !== 'uv1').sort().join(',');
        const key = `${matKey(mat)}|${attrs}|${m.renderOrder}|${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`;
        let b = buckets.get(key); if (!b) buckets.set(key, b = { mat, meshes: [] });
        b.meshes.push(m);
      }
    }
    for (const c of o.children) visit(c);
  };
  for (const c of scene.children) visit(c);
  let removed = 0, added = 0;
  for (const { mat, meshes } of buckets.values()) {
    if (meshes.length < 2) continue;
    const geos = meshes.map(m => {
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const k of ['uv', 'uv1']) if (g.attributes[k]) g.deleteAttribute(k);
      g.morphAttributes = {};
      g.applyMatrix4(m.matrixWorld); return g;
    });
    const merged = mergeGeometries(geos, false); geos.forEach(g => g.dispose());
    if (!merged) continue;
    const out = new THREE.Mesh(merged, mat); out.renderOrder = meshes[0].renderOrder; out.matrixAutoUpdate = false;
    scene.add(out); added++;
    for (const m of meshes) { m.removeFromParent(); removed++; }
  }
  return { removed, added };
}

/** รวม mesh ภายในกลุ่มเดียว (พิกัดของกลุ่มเอง) — ใช้กับของที่ขยับทั้งก้อน เช่น NPC ที่แค่ลอยขึ้นลง */
export function bakeGroup(group: THREE.Object3D) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map<string, { mat: THREE.Material; meshes: THREE.Mesh[] }>();
  group.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material) || (m.material as THREE.MeshStandardMaterial).map || m.material.onBeforeCompile !== DEFAULT_OBC) return;
    const key = matKey(m.material) + '|' + Object.keys(m.geometry.attributes).filter(k => k !== 'uv' && k !== 'uv1').sort().join(',');
    let b = buckets.get(key); if (!b) buckets.set(key, b = { mat: m.material, meshes: [] }); b.meshes.push(m);
  });
  for (const { mat, meshes } of buckets.values()) {
    if (meshes.length < 2) continue;
    const geos = meshes.map(m => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const k of ['uv', 'uv1']) if (g.attributes[k]) g.deleteAttribute(k);
      g.morphAttributes = {}; g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)); return g;
    });
    const merged = mergeGeometries(geos, false); geos.forEach(g => g.dispose()); if (!merged) continue;
    meshes.forEach(m => m.removeFromParent());
    group.add(new THREE.Mesh(merged, mat));
  }
}
