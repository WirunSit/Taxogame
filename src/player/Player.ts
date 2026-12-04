import * as THREE from 'three';
import type { Input } from '../core/input';
import { groundAt, heightAt, isDeepWater, walkable, waterLevelAt, platforms } from '../world/Terrain';
import type { Collider } from '../world/World';
import { Avatar } from './Avatar';
import { config } from '../core/data';
import { sfx } from '../core/audio';

const SURF = -1.15;      // ระดับตัวเมื่อลอยที่ผิวน้ำ
const GRAV = -22;

/** การเดิน วิ่ง ย่อตัว ลุยน้ำ และดำน้ำ 3 แกน */
export class Player {
  pos = new THREE.Vector3(0, 0, 14);
  vy = 0; face = Math.PI; grounded = true;
  swimming = false; wading = false; crouch = false;
  speed = 0; air: number; airMax: number; forcedUp = false;
  avatar: Avatar; camYaw = 0; camPitch = 0.35; camDist = 7;
  underwater = false; frozen = false;
  private near: Collider[] = []; private nearT = 0;
  onSurface?: () => void; onAirOut?: () => void;
  t = 0;

  constructor(look: number, private colliders: Collider[]) {
    this.avatar = new Avatar(look);
    this.airMax = this.air = config.airSeconds;
  }

  teleport(x: number, z: number, face?: number, y?: number) {
    this.pos.set(x, y ?? groundAt(x, z, 50), z); this.vy = 0; this.swimming = false;
    if (face !== undefined) { this.face = face; this.camYaw = face + Math.PI; }
    if (isDeepWater(x, z) && this.pos.y < SURF) { this.swimming = true; this.pos.y = SURF; }
  }

  update(dt: number, input: Input, ventNear: boolean) {
    this.t += dt;
    // กล้อง
    this.camYaw -= input.lookDX * 0.006; this.camPitch = THREE.MathUtils.clamp(this.camPitch + input.lookDY * 0.004, -0.35, 1.25);
    if (input.down('KeyQ') && false) this.camYaw += dt;
    this.camDist = THREE.MathUtils.clamp(this.camDist + input.wheel * 0.6, 3, 12);
    const ax = this.frozen ? { x: 0, y: 0, slow: false, run: false } : input.axis();
    this.crouch = ax.slow && !this.swimming;
    const fx = -Math.sin(this.camYaw), fz = -Math.cos(this.camYaw);
    const rx = Math.cos(this.camYaw), rz = -Math.sin(this.camYaw);
    let mx = fx * ax.y + rx * ax.x, mz = fz * ax.y + rz * ax.x;
    const ml = Math.hypot(mx, mz);
    const wl = waterLevelAt(this.pos.x, this.pos.z);
    this.wading = !this.swimming && wl !== null && heightAt(this.pos.x, this.pos.z) < wl - 0.25;
    let sp: number;
    if (this.swimming) sp = ax.slow ? 1.8 : 4.2;
    else sp = this.crouch ? 2.1 : ax.run ? 8 : 5;
    if (this.wading) sp *= 0.65;
    if (ml > 0.01) { this.face = Math.atan2(mx, mz); mx *= sp; mz *= sp; } else { mx = mz = 0; }
    this.speed = Math.hypot(mx, mz);

    // ชนสิ่งของ + ขอบแมพ
    this.nearT -= dt;
    if (this.nearT <= 0) { this.nearT = 0.4; this.near = this.colliders.filter(c => Math.abs(c.x - this.pos.x) < 20 && Math.abs(c.z - this.pos.z) < 20); }
    let nx = this.pos.x + mx * dt, nz = this.pos.z + mz * dt;
    for (const c of this.near) {
      const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), r = c.r + 0.35;
      if (d < r && d > 0.0001 && this.pos.y < groundAt(c.x, c.z, 0) + 6) { nx = c.x + dx / d * r; nz = c.z + dz / d * r; }
    }
    if (!walkable(nx, nz)) { if (walkable(nx, this.pos.z)) nz = this.pos.z; else if (walkable(this.pos.x, nz)) nx = this.pos.x; else { nx = this.pos.x; nz = this.pos.z; } }
    this.pos.x = nx; this.pos.z = nz;

    const g = groundAt(this.pos.x, this.pos.z, this.pos.y);
    const deep = isDeepWater(this.pos.x, this.pos.z) && !platforms.some(p => this.pos.x >= p.x0 && this.pos.x <= p.x1 && this.pos.z >= p.z0 && this.pos.z <= p.z1 && this.pos.y >= p.y - 0.3);
    if (this.swimming) {
      if (!deep) { this.swimming = false; this.pos.y = Math.max(this.pos.y, g); }
      else {
        let vy = 0;
        const vs = input.down('KeyC') ? 1.4 : 3.2; // กด C = ลอย/ดำช้าๆ ไม่ให้สัตว์ตกใจ
        if (!this.frozen && (input.down('Space'))) vy = vs;
        if (!this.frozen && (input.down('ShiftLeft') || input.down('ShiftRight'))) vy = -vs;
        if (this.forcedUp) vy = 4;
        if (vy === 0 && this.pos.y > SURF - 0.6) vy = 1.2; // ลอยตัวกลับผิวน้ำช้าๆ เมื่อใกล้ผิว
        this.pos.y = THREE.MathUtils.clamp(this.pos.y + vy * dt, g + 0.25, SURF);
        this.speed = Math.hypot(this.speed, Math.abs(vy));
      }
    }
    if (!this.swimming) {
      if (this.grounded && !this.frozen && input.hit('Space')) { this.vy = 7.5; this.grounded = false; }
      this.vy += GRAV * dt; this.pos.y += this.vy * dt;
      if (deep && this.pos.y < SURF + 0.3) { this.swimming = true; this.pos.y = Math.min(this.pos.y, SURF); this.vy = 0; sfx.splash(); }
      else if (this.pos.y <= g) { this.pos.y = g; this.vy = 0; this.grounded = true; }
      else if (this.pos.y - g > 0.25) this.grounded = false;
    }
    // อากาศ
    this.underwater = this.swimming && this.pos.y < SURF - 0.45;
    if (this.underwater) {
      this.air -= dt * (ventNear ? -12 : 1);
      if (this.air <= 0 && !this.forcedUp) { this.air = 0; this.forcedUp = true; this.onAirOut?.(); }
    } else {
      if (this.swimming && this.air < this.airMax - 1 && this.forcedUp === false && this.air < this.airMax) { /* หายใจที่ผิวน้ำ */ }
      if (this.air < this.airMax && this.swimming && !this.underwater) this.onSurface?.();
      this.air = Math.min(this.airMax, this.air + dt * 25);
      if (this.forcedUp && this.air > this.airMax * 0.3) this.forcedUp = false;
      if (!this.swimming) this.forcedUp = false;
    }
    if (this.air > this.airMax) this.air = this.airMax;

    // ตัวละคร
    this.avatar.group.position.copy(this.pos);
    const cur = this.avatar.group.rotation.y; let d = this.face - cur; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.avatar.group.rotation.y = cur + d * Math.min(1, dt * 10);
    this.avatar.animate(this.t, this.speed, this.swimming, this.crouch);
  }

  updateCamera(cam: THREE.PerspectiveCamera, dt: number) {
    const target = this.pos.clone().add(new THREE.Vector3(0, this.swimming ? 0.9 : this.crouch ? 1.1 : 1.6, 0));
    const d = this.camDist;
    const want = new THREE.Vector3(
      target.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * d,
      target.y + Math.sin(this.camPitch) * d,
      target.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * d);
    const gy = groundAt(want.x, want.z, want.y) + 0.4; if (want.y < gy) want.y = gy;
    const wl = waterLevelAt(want.x, want.z);
    if (wl !== null) {
      if (this.underwater) want.y = Math.min(want.y, wl - 0.35);
      else if (want.y < wl + 0.35) want.y = wl + 0.35;
    }
    cam.position.lerp(want, Math.min(1, dt * 10));
    cam.lookAt(target);
  }
}
