import * as THREE from 'three';

/** ป้ายข้อความ 3 มิติ (canvas texture) — ใช้ฟอนต์ไทยเดียวกับ UI */
export function textSprite(text: string, o: { size?: number; color?: string; bg?: string; font?: string; pad?: number } = {}) {
  const fs = 56, pad = o.pad ?? 18;
  const c = document.createElement('canvas'); const ctx = c.getContext('2d')!;
  const font = `600 ${fs}px ${o.font ?? 'Kanit, sans-serif'}`; ctx.font = font;
  const lines = text.split('\n'); const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + pad * 2; const h = lines.length * fs * 1.25 + pad * 2;
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  ctx.font = font;
  if (o.bg) { ctx.fillStyle = o.bg; const r = 22; ctx.beginPath(); ctx.roundRect(0, 0, c.width, c.height, r); ctx.fill(); }
  ctx.fillStyle = o.color ?? '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, c.width / 2, pad + fs * 1.25 * (i + 0.5)));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  const k = (o.size ?? 0.6) / fs; s.scale.set(c.width * k, c.height * k, 1);
  return s;
}
