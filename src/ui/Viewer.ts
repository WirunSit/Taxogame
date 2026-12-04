import * as THREE from 'three';
import type { ModelSpec } from '../core/types';
import { buildModel } from '../creatures/models';
import type { CModel } from '../creatures/procedural/kit';

/** หน้าต่างโมเดล 3 มิติหมุนได้ (ใช้ในแล็บ สมุดสนาม และ Boss) — ใช้ renderer ตัวเดียวย้ายไปมา */
export class Viewer {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
  el: HTMLDivElement; overlay: HTMLDivElement;
  private model: CModel | null = null; private holder = new THREE.Group();
  private yaw = 0.6; private pitch = 0.35; private dist = 3; private baseDist = 3; private zoom = 1; private auto = true;
  private center = new THREE.Vector3(); private top = false; private dragging = false; private lx = 0; private ly = 0;
  private running = false; private t = 0; private last = 0;
  private shadowDisc: THREE.Mesh;

  constructor() {
    this.el = document.createElement('div'); this.el.className = 'viewer';
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio)); this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.el.appendChild(this.renderer.domElement);
    this.overlay = document.createElement('div'); this.overlay.className = 'viewer-overlay'; this.el.appendChild(this.overlay);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#6a7a8a', 2.0));
    const d = new THREE.DirectionalLight('#ffffff', 2.2); d.position.set(2, 4, 3); this.scene.add(d);
    const d2 = new THREE.DirectionalLight('#aaccff', 0.8); d2.position.set(-3, 1, -2); this.scene.add(d2);
    this.shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.15 }));
    this.shadowDisc.rotation.x = -Math.PI / 2; this.scene.add(this.shadowDisc, this.holder);
    const c = this.renderer.domElement;
    c.addEventListener('pointerdown', e => { this.dragging = true; this.auto = false; this.lx = e.clientX; this.ly = e.clientY; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => { if (!this.dragging) return; this.yaw -= (e.clientX - this.lx) * 0.01; this.pitch = THREE.MathUtils.clamp(this.pitch + (e.clientY - this.ly) * 0.01, -0.2, 1.5); this.lx = e.clientX; this.ly = e.clientY; });
    c.addEventListener('pointerup', () => { this.dragging = false; });
    c.addEventListener('wheel', e => { e.preventDefault(); this.zoom = THREE.MathUtils.clamp(this.zoom * (e.deltaY > 0 ? 1.1 : 0.9), 0.3, 1.6); }, { passive: false });
  }

  mount(parent: HTMLElement) { parent.appendChild(this.el); this.resize(); if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame(this.loop); } }
  unmount() { this.el.remove(); this.running = false; }

  show(spec: ModelSpec, opts: { dark?: boolean } = {}) {
    if (this.model) { this.holder.remove(this.model.group); this.model.group.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); }); }
    this.model = buildModel(spec); this.holder.add(this.model.group);
    const box = new THREE.Box3().setFromObject(this.model.group); const size = box.getSize(new THREE.Vector3());
    box.getCenter(this.center);
    const r = Math.max(size.x, size.y, size.z) * 0.6 + 0.05;
    this.baseDist = r / Math.tan(THREE.MathUtils.degToRad(17.5)) * 1.05; this.zoom = 1; this.top = false; this.auto = true; this.pitch = 0.35;
    this.shadowDisc.scale.setScalar(Math.max(size.x, size.z) * 0.6); this.shadowDisc.position.set(this.center.x, box.min.y + 0.001, this.center.z);
    this.overlay.innerHTML = '';
    this.el.classList.toggle('dark', !!opts.dark); this.el.style.opacity = '1';
  }
  /** แว่นขยาย: ซูมเข้า */
  magnify(on: boolean) { this.zoom = on ? 0.45 : 1; }
  /** มุมมองจากด้านบน (ใช้กับเครื่องมือเส้นแบ่งสมมาตร) */
  topView(on: boolean) { this.top = on; if (on) { this.auto = false; this.yaw = 0; } }
  setOverlay(html: string) { this.overlay.innerHTML = html; }

  resize() { const w = this.el.clientWidth || 300, h = this.el.clientHeight || 300; this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }

  private loop = (now: number) => {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.t += dt;
    if (this.el.clientWidth && (this.renderer.domElement.width !== Math.floor(this.el.clientWidth * this.renderer.getPixelRatio()))) this.resize();
    if (this.auto && !this.top) this.yaw += dt * 0.5;
    this.dist += (this.baseDist * this.zoom - this.dist) * Math.min(1, dt * 6);
    const p = this.top ? Math.PI / 2 - 0.001 : this.pitch;
    this.cam.position.set(this.center.x + Math.sin(this.yaw) * Math.cos(p) * this.dist, this.center.y + Math.sin(p) * this.dist, this.center.z + Math.cos(this.yaw) * Math.cos(p) * this.dist);
    if (this.top) this.cam.up.set(0, 0, -1); else this.cam.up.set(0, 1, 0);
    this.cam.lookAt(this.center);
    this.model?.update?.(this.t, dt);
    this.renderer.render(this.scene, this.cam);
    requestAnimationFrame(this.loop);
  };
}
export const viewer = new Viewer();
