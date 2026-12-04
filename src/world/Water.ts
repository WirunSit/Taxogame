import * as THREE from 'three';
import { TIME } from '../creatures/procedural/kit';

/** ผิวน้ำเป็นคลื่นด้วย shader มองเห็นทั้งจากบนและใต้น้ำ */
export function waterPlane(w: number, d: number, color: string, opacity: number, seg = 60, amp = 1, round = false) {
  const g = round ? new THREE.CircleGeometry(w / 2, 24) : new THREE.PlaneGeometry(w, d, seg, Math.max(2, Math.round(seg * d / w)));
  g.rotateX(-Math.PI / 2);
  const m = new THREE.MeshPhongMaterial({ color, transparent: true, opacity, shininess: 120, specular: 0xffffff, side: THREE.DoubleSide, depthWrite: false, flatShading: true });
  m.customProgramCacheKey = () => 'water' + amp; m.onBeforeCompile = sh => {
    sh.uniforms.uT = TIME; sh.uniforms.uAmp = { value: amp };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;\nuniform float uAmp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vec4 wp = modelMatrix * vec4(transformed,1.0);
transformed.y += uAmp*(0.08*sin(wp.x*0.35+uT*1.3) + 0.06*cos(wp.z*0.42+uT*1.1) + 0.03*sin((wp.x+wp.z)*1.1+uT*2.0));`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.renderOrder = 2;
  return mesh;
}
