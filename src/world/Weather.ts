import * as THREE from 'three';

/** ฝนตกในโซน A (อนุภาคเส้นตกรอบตัวผู้เล่น) */
export class Rain {
  lines: THREE.LineSegments; private pos: Float32Array; private n = 1600; intensity = 0;
  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(this.n * 6);
    for (let i = 0; i < this.n; i++) this.reset(i, true);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#cfe4f0', transparent: true, opacity: 0.55 }));
    this.lines.frustumCulled = false; this.lines.visible = false; scene.add(this.lines);
  }
  private reset(i: number, rand: boolean) {
    const x = (Math.random() - 0.5) * 50, z = (Math.random() - 0.5) * 50, y = rand ? Math.random() * 22 : 22;
    this.pos.set([x, y, z, x + 0.05, y - 0.7, z], i * 6);
  }
  update(dt: number, center: THREE.Vector3, active: boolean) {
    this.intensity += ((active ? 1 : 0) - this.intensity) * Math.min(1, dt * 0.8);
    this.lines.visible = this.intensity > 0.02;
    if (!this.lines.visible) return;
    this.lines.position.set(center.x, center.y - 4, center.z);
    (this.lines.material as THREE.LineBasicMaterial).opacity = 0.55 * this.intensity;
    for (let i = 0; i < this.n; i++) { const k = i * 6 + 1; this.pos[k] -= dt * 24; this.pos[k + 3] -= dt * 24; if (this.pos[k] < 0) this.reset(i, false); }
    (this.lines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}
